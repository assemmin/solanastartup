import {
  MAX_SUPPORTED_TRANSACTION_VERSION,
  address,
  createSolanaRpc,
  formatDecimalFixedPoint,
  isAddress,
  lamports,
  lamportsToSol,
  signature as brandSignature,
} from '@solana/kit';
import {
  CLUSTERS,
  SPL_TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  resolveProgramInfo,
  resolveTokenInfo,
} from './registry.js';
import type {
  AccountOverview,
  ClusterId,
  DashboardResponse,
  InstructionCall,
  NetworkPulse,
  ParsedTransactionItem,
  ProgramActivityItem,
  ProgramActivitySummary,
  RpcCallRecord,
  TokenDelta,
  TokenHolding,
  TokenProgramVariant,
  TokenSummary,
  TransactionConfigInfo,
  TransactionStats,
  TransactionVersionLabel,
} from './types.js';

const SOL_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 6,
  useGrouping: false,
});

const SOL_DELTA_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 6,
  useGrouping: false,
});

export const SAFE_READONLY_RPC_METHODS = new Set([
  'getSlot',
  'getHealth',
  'getVersion',
  'getEpochInfo',
  'getBalance',
  'getAccountInfo',
  'getTokenAccountsByOwner',
  'getSignaturesForAddress',
  'getTransaction',
  'getRecentPerformanceSamples',
  'getLatestBlockhash',
  'getMinimumBalanceForRentExemption',
]);

/**
 * Formats an unsigned or signed lamport bigint to a SOL string using @solana/kit fixed-point helpers.
 */
export function formatLamportsToSol(rawLamports: bigint, showPlusSign = false): string {
  if (rawLamports === 0n) return '0';
  const isNegative = rawLamports < 0n;
  const absVal = isNegative ? -rawLamports : rawLamports;
  const formatted = formatDecimalFixedPoint(SOL_FORMATTER, lamportsToSol(lamports(absVal)));
  if (isNegative) return `-${formatted}`;
  return showPlusSign ? `+${formatted}` : formatted;
}

export function resolveClusterEndpoint(
  cluster: ClusterId,
  customRpcUrl?: string,
): { clusterId: ClusterId; label: string; rpcUrl: string } {
  if (cluster === 'custom') {
    const trimmed = customRpcUrl?.trim() ?? '';
    if (!trimmed || (!trimmed.startsWith('http://') && !trimmed.startsWith('https://'))) {
      throw new Error('Для Custom RPC укажите корректный URL (http:// или https://)');
    }
    return { clusterId: 'custom', label: 'Custom RPC', rpcUrl: trimmed };
  }
  const preset = CLUSTERS[cluster] ?? CLUSTERS['mainnet-beta'];
  return { clusterId: preset.id, label: preset.label, rpcUrl: preset.rpcUrl };
}

export function validateSolanaAddress(input: string): string {
  const trimmed = input.trim();
  if (!trimmed || !isAddress(trimmed)) {
    throw new Error('Некорректный Solana-адрес (ожидается валидный Base58 public key)');
  }
  return address(trimmed);
}

/**
 * Normalizes JSON-RPC account keys from either string[] or ParsedMessageAccount[].
 */
function extractAccountKeyStrings(rawKeys: unknown[] | undefined, meta: Record<string, unknown> | null): string[] {
  const keys: string[] = [];
  if (Array.isArray(rawKeys)) {
    for (const entry of rawKeys) {
      if (typeof entry === 'string') {
        keys.push(entry);
      } else if (entry && typeof entry === 'object' && 'pubkey' in entry) {
        keys.push(String((entry as { pubkey: unknown }).pubkey));
      }
    }
  }
  const loaded = meta?.loadedAddresses as { writable?: unknown[]; readonly?: unknown[] } | undefined;
  if (loaded) {
    for (const k of loaded.writable ?? []) keys.push(String(k));
    for (const k of loaded.readonly ?? []) keys.push(String(k));
  }
  return keys;
}

function resolveVersionLabel(rawVersion: unknown, message: Record<string, unknown> | undefined): TransactionVersionLabel {
  if (rawVersion === 1 || rawVersion === '1' || message?.transactionConfig != null) {
    return '1';
  }
  if (rawVersion === 0 || rawVersion === '0') {
    return '0';
  }
  return 'legacy';
}

function extractInstructionProgramAndType(
  ix: Record<string, unknown>,
  accountKeys: string[],
): { programId: string; instructionType: string; memo: string | null } {
  let programId = typeof ix.programId === 'string' ? ix.programId : '';
  if (!programId && typeof ix.programIdIndex === 'number') {
    programId = accountKeys[ix.programIdIndex] ?? 'UnknownProgram';
  }
  if (!programId) {
    programId = 'UnknownProgram';
  }

  let instructionType = 'instruction';
  let memo: string | null = null;

  const parsed = ix.parsed;
  if (typeof parsed === 'string') {
    instructionType = 'memo';
    memo = parsed;
  } else if (parsed && typeof parsed === 'object') {
    const parsedObj = parsed as Record<string, unknown>;
    if (typeof parsedObj.type === 'string') {
      instructionType = parsedObj.type;
    }
    const info = parsedObj.info;
    if (typeof info === 'string') {
      memo = info;
    } else if (info && typeof info === 'object' && typeof (info as Record<string, unknown>).memo === 'string') {
      memo = String((info as Record<string, unknown>).memo);
    }
  } else if (typeof ix.program === 'string' && ix.program.length > 0) {
    instructionType = ix.program;
  }

  return { programId, instructionType, memo };
}

function parseTransactionConfig(message: Record<string, unknown> | undefined): TransactionConfigInfo | null {
  const cfg = message?.transactionConfig as Record<string, unknown> | undefined;
  if (!cfg || typeof cfg !== 'object') return null;
  return {
    computeUnitLimit: typeof cfg.computeUnitLimit === 'number' ? cfg.computeUnitLimit : null,
    heapSize: typeof cfg.heapSize === 'number' ? cfg.heapSize : null,
    loadedAccountsDataSizeLimit:
      typeof cfg.loadedAccountsDataSizeLimit === 'number' ? cfg.loadedAccountsDataSizeLimit : null,
    priorityFeeLamports:
      cfg.priorityFee != null
        ? String(cfg.priorityFee)
        : cfg.priorityFeeLamports != null
          ? String(cfg.priorityFeeLamports)
          : null,
  };
}

/**
 * Parses a raw JSON-RPC `getTransaction` result into a structured `ParsedTransactionItem`.
 */
export function parseTransactionResponse(
  sig: string,
  rawTx: Record<string, unknown> | null,
  targetAddress: string,
  fallbackMeta?: { slot?: number; blockTime?: number | null; err?: unknown },
): ParsedTransactionItem {
  if (!rawTx) {
    const slot = Number(fallbackMeta?.slot ?? 0);
    const blockTime = fallbackMeta?.blockTime != null ? Number(fallbackMeta.blockTime) : null;
    return {
      signature: sig,
      slot,
      blockTime,
      blockTimeIso: blockTime ? new Date(blockTime * 1000).toISOString() : null,
      version: 'legacy',
      status: fallbackMeta?.err ? 'failed' : 'success',
      errorText: fallbackMeta?.err ? JSON.stringify(fallbackMeta.err) : null,
      feeLamports: '0',
      feeSol: '0',
      computeUnitsConsumed: null,
      solDeltaLamports: '0',
      solDeltaFormatted: '0',
      tokenDeltas: [],
      transactionConfig: null,
      programs: [],
      programNames: [],
      instructions: [],
      logCount: 0,
      logsPreview: [],
      memo: null,
    };
  }

  const slot = Number(rawTx.slot ?? fallbackMeta?.slot ?? 0);
  const blockTime =
    rawTx.blockTime != null
      ? Number(rawTx.blockTime)
      : fallbackMeta?.blockTime != null
        ? Number(fallbackMeta.blockTime)
        : null;

  const meta = (rawTx.meta as Record<string, unknown> | null) ?? null;
  const transaction = (rawTx.transaction as Record<string, unknown> | undefined) ?? {};
  const message = (transaction.message as Record<string, unknown> | undefined) ?? {};

  const accountKeys = extractAccountKeyStrings(
    message.accountKeys as unknown[] | undefined,
    meta,
  );
  const version = resolveVersionLabel(rawTx.version, message);
  const transactionConfig = parseTransactionConfig(message);

  const errObj = meta?.err ?? fallbackMeta?.err ?? null;
  const status: 'success' | 'failed' = errObj ? 'failed' : 'success';
  const errorText = errObj ? (typeof errObj === 'string' ? errObj : JSON.stringify(errObj)) : null;

  const feeBig = meta?.fee != null ? BigInt(String(meta.fee)) : 0n;
  const computeUnitsConsumed =
    meta?.computeUnitsConsumed != null ? Number(meta.computeUnitsConsumed) : null;

  // Compute SOL delta for targetAddress
  let solDeltaBig = 0n;
  const preBalances = Array.isArray(meta?.preBalances) ? meta.preBalances : [];
  const postBalances = Array.isArray(meta?.postBalances) ? meta.postBalances : [];
  const targetIdx = accountKeys.indexOf(targetAddress);
  if (targetIdx >= 0 && preBalances[targetIdx] != null && postBalances[targetIdx] != null) {
    solDeltaBig = BigInt(String(postBalances[targetIdx])) - BigInt(String(preBalances[targetIdx]));
  }

  // Compute Token balance deltas for targetAddress
  const tokenDeltas = computeTokenDeltas(
    meta?.preTokenBalances as Array<Record<string, unknown>> | undefined,
    meta?.postTokenBalances as Array<Record<string, unknown>> | undefined,
    targetAddress,
  );

  // Extract top-level & inner CPI instructions
  const instructions: InstructionCall[] = [];
  let memo: string | null = null;

  const topLevelIxs = Array.isArray(message.instructions)
    ? (message.instructions as Array<Record<string, unknown>>)
    : [];
  for (const ix of topLevelIxs) {
    const { programId, instructionType, memo: ixMemo } = extractInstructionProgramAndType(ix, accountKeys);
    if (ixMemo && !memo) memo = ixMemo;
    const info = resolveProgramInfo(programId);
    instructions.push({
      programId,
      programName: info.name,
      category: info.category,
      instructionType,
      isInner: false,
      depth: 1,
    });
  }

  const innerGroups = Array.isArray(meta?.innerInstructions)
    ? (meta.innerInstructions as Array<Record<string, unknown>>)
    : [];
  for (const group of innerGroups) {
    const innerList = Array.isArray(group.instructions)
      ? (group.instructions as Array<Record<string, unknown>>)
      : [];
    for (const innerIx of innerList) {
      const { programId, instructionType, memo: innerMemo } = extractInstructionProgramAndType(
        innerIx,
        accountKeys,
      );
      if (innerMemo && !memo) memo = innerMemo;
      const info = resolveProgramInfo(programId);
      const stackHeight = typeof innerIx.stackHeight === 'number' ? innerIx.stackHeight : 2;
      instructions.push({
        programId,
        programName: info.name,
        category: info.category,
        instructionType,
        isInner: true,
        depth: stackHeight,
      });
    }
  }

  const uniqueProgramIds = [...new Set(instructions.map((ix) => ix.programId))];
  const uniqueProgramNames = uniqueProgramIds.map((pid) => resolveProgramInfo(pid).name);

  const logs = Array.isArray(meta?.logMessages) ? (meta.logMessages as string[]) : [];

  return {
    signature: sig,
    slot,
    blockTime,
    blockTimeIso: blockTime ? new Date(blockTime * 1000).toISOString() : null,
    version,
    status,
    errorText,
    feeLamports: feeBig.toString(),
    feeSol: formatLamportsToSol(feeBig),
    computeUnitsConsumed,
    solDeltaLamports: solDeltaBig.toString(),
    solDeltaFormatted: formatLamportsToSol(solDeltaBig, true),
    tokenDeltas,
    transactionConfig,
    programs: uniqueProgramIds,
    programNames: uniqueProgramNames,
    instructions,
    logCount: logs.length,
    logsPreview: logs.slice(0, 14),
    memo,
  };
}

function computeTokenDeltas(
  pre: Array<Record<string, unknown>> | undefined,
  post: Array<Record<string, unknown>> | undefined,
  targetAddress: string,
): TokenDelta[] {
  const byMint = new Map<string, { pre: number; post: number }>();

  const accumulate = (list: Array<Record<string, unknown>> | undefined, field: 'pre' | 'post') => {
    if (!Array.isArray(list)) return;
    for (const item of list) {
      if (item.owner !== targetAddress) continue;
      const mint = typeof item.mint === 'string' ? item.mint : '';
      if (!mint) continue;
      const uiTokenAmount = item.uiTokenAmount as Record<string, unknown> | undefined;
      const uiVal = Number(uiTokenAmount?.uiAmountString ?? uiTokenAmount?.uiAmount ?? 0);
      const current = byMint.get(mint) ?? { pre: 0, post: 0 };
      current[field] += Number.isFinite(uiVal) ? uiVal : 0;
      byMint.set(mint, current);
    }
  };

  accumulate(pre, 'pre');
  accumulate(post, 'post');

  const deltas: TokenDelta[] = [];
  for (const [mint, { pre: preVal, post: postVal }] of byMint.entries()) {
    const diff = postVal - preVal;
    if (Math.abs(diff) < 1e-12) continue;
    const tokenInfo = resolveTokenInfo(mint);
    const formattedNum = SOL_DELTA_FORMATTER.format(Math.abs(diff));
    deltas.push({
      mint,
      symbol: tokenInfo.symbol,
      deltaUi: diff,
      deltaFormatted: `${diff > 0 ? '+' : '-'}${formattedNum} ${tokenInfo.symbol}`,
    });
  }
  return deltas;
}

/**
 * Parses `getTokenAccountsByOwner` jsonParsed accounts for SPL Token or Token-2022.
 */
export function parseTokenAccounts(
  rawAccounts: Array<Record<string, unknown>>,
  programId: string,
  programVariant: TokenProgramVariant,
): TokenHolding[] {
  const holdings: TokenHolding[] = [];

  for (const entry of rawAccounts) {
    const tokenAccount = String(entry.pubkey ?? '');
    const account = entry.account as Record<string, unknown> | undefined;
    const data = account?.data as Record<string, unknown> | undefined;
    const parsed = data?.parsed as Record<string, unknown> | undefined;
    const info = parsed?.info as Record<string, unknown> | undefined;
    if (!info) continue;

    const mint = String(info.mint ?? '');
    const tokenAmount = (info.tokenAmount as Record<string, unknown> | undefined) ?? {};
    const amountRaw = String(tokenAmount.amount ?? '0');
    const decimals = Number(tokenAmount.decimals ?? 0);
    const uiAmountString = String(tokenAmount.uiAmountString ?? '0');
    const uiAmount = Number(uiAmountString);

    const extensionsRaw = Array.isArray(info.extensions)
      ? (info.extensions as Array<Record<string, unknown>>)
      : [];
    const extensions = extensionsRaw
      .map((ext) => (typeof ext.extension === 'string' ? ext.extension : ''))
      .filter(Boolean);

    const meta = resolveTokenInfo(mint);

    holdings.push({
      tokenAccount,
      mint,
      symbol: meta.symbol,
      name: meta.name,
      programId,
      programVariant,
      amountRaw,
      decimals,
      uiAmountString,
      uiAmount: Number.isFinite(uiAmount) ? uiAmount : 0,
      state: String(info.state ?? 'initialized'),
      isNative: Boolean(info.isNative),
      delegate: typeof info.delegate === 'string' ? info.delegate : null,
      extensions,
    });
  }

  return holdings;
}

/**
 * Aggregates program activity (top-level + inner CPIs, compute units, success rate, instruction types)
 * across a list of parsed transactions.
 */
export function aggregateProgramActivity(transactions: ParsedTransactionItem[]): ProgramActivitySummary {
  interface MutableEntry {
    programId: string;
    totalCalls: number;
    topLevelCalls: number;
    cpiCalls: number;
    txSignatures: Set<string>;
    successTxs: Set<string>;
    failedTxs: Set<string>;
    totalComputeUnits: number;
    lastActiveSlot: number;
    lastActiveTimeIso: string | null;
    instructionTypes: Map<string, number>;
  }

  const map = new Map<string, MutableEntry>();
  let totalInstructions = 0;
  let totalTopLevel = 0;
  let totalCpi = 0;

  for (const tx of transactions) {
    const touchedInTx = new Set<string>();

    for (const ix of tx.instructions) {
      totalInstructions += 1;
      if (ix.isInner) totalCpi += 1;
      else totalTopLevel += 1;

      let entry = map.get(ix.programId);
      if (!entry) {
        entry = {
          programId: ix.programId,
          totalCalls: 0,
          topLevelCalls: 0,
          cpiCalls: 0,
          txSignatures: new Set(),
          successTxs: new Set(),
          failedTxs: new Set(),
          totalComputeUnits: 0,
          lastActiveSlot: tx.slot,
          lastActiveTimeIso: tx.blockTimeIso,
          instructionTypes: new Map(),
        };
        map.set(ix.programId, entry);
      }

      entry.totalCalls += 1;
      if (ix.isInner) entry.cpiCalls += 1;
      else entry.topLevelCalls += 1;

      entry.instructionTypes.set(
        ix.instructionType,
        (entry.instructionTypes.get(ix.instructionType) ?? 0) + 1,
      );

      if (tx.slot > entry.lastActiveSlot) {
        entry.lastActiveSlot = tx.slot;
        entry.lastActiveTimeIso = tx.blockTimeIso;
      }

      if (!touchedInTx.has(ix.programId)) {
        touchedInTx.add(ix.programId);
        entry.txSignatures.add(tx.signature);
        if (tx.status === 'success') entry.successTxs.add(tx.signature);
        else entry.failedTxs.add(tx.signature);
        if (tx.computeUnitsConsumed != null) {
          entry.totalComputeUnits += tx.computeUnitsConsumed;
        }
      }
    }
  }

  const programs: ProgramActivityItem[] = [];
  for (const entry of map.values()) {
    const info = resolveProgramInfo(entry.programId);
    const txCount = entry.txSignatures.size;
    const successCount = entry.successTxs.size;
    const failedCount = entry.failedTxs.size;
    const successRatePct = txCount > 0 ? Math.round((successCount / txCount) * 1000) / 10 : 100;
    const avgComputeUnits = txCount > 0 ? Math.round(entry.totalComputeUnits / txCount) : 0;
    const sharePct =
      totalInstructions > 0 ? Math.round((entry.totalCalls / totalInstructions) * 1000) / 10 : 0;

    const instructionTypes = [...entry.instructionTypes.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({ name, count }));

    programs.push({
      programId: entry.programId,
      name: info.name,
      category: info.category,
      totalCalls: entry.totalCalls,
      topLevelCalls: entry.topLevelCalls,
      cpiCalls: entry.cpiCalls,
      txCount,
      successCount,
      failedCount,
      successRatePct,
      totalComputeUnits: entry.totalComputeUnits,
      avgComputeUnits,
      sharePct,
      lastActiveSlot: entry.lastActiveSlot,
      lastActiveTimeIso: entry.lastActiveTimeIso,
      instructionTypes,
    });
  }

  programs.sort((a, b) => b.totalCalls - a.totalCalls || b.txCount - a.txCount);

  return {
    uniquePrograms: programs.length,
    totalInstructions,
    totalTopLevel,
    totalCpi,
    programs,
  };
}

export function computeTransactionStats(transactions: ParsedTransactionItem[]): TransactionStats {
  const totalFetched = transactions.length;
  let successCount = 0;
  let failedCount = 0;
  let totalFees = 0n;
  let cuSum = 0;
  let cuCount = 0;
  const versionBreakdown = { legacy: 0, v0: 0, v1: 0 };

  for (const tx of transactions) {
    if (tx.status === 'success') successCount += 1;
    else failedCount += 1;

    totalFees += BigInt(tx.feeLamports);
    if (tx.computeUnitsConsumed != null) {
      cuSum += tx.computeUnitsConsumed;
      cuCount += 1;
    }

    if (tx.version === '1') versionBreakdown.v1 += 1;
    else if (tx.version === '0') versionBreakdown.v0 += 1;
    else versionBreakdown.legacy += 1;
  }

  return {
    totalFetched,
    successCount,
    failedCount,
    successRatePct: totalFetched > 0 ? Math.round((successCount / totalFetched) * 1000) / 10 : 0,
    totalFeesLamports: totalFees.toString(),
    totalFeesSol: formatLamportsToSol(totalFees),
    avgComputeUnits: cuCount > 0 ? Math.round(cuSum / cuCount) : 0,
    versionBreakdown,
  };
}

export interface RpcMethodExecutor {
  call<T = unknown>(method: string, params?: unknown[]): Promise<T>;
}

/**
 * Wraps `@solana/kit` `createSolanaRpc` into a uniform executor for standard JSON-RPC calls.
 */
export function createKitRpcExecutor(rpcUrl: string): RpcMethodExecutor {
  const rpc = createSolanaRpc(rpcUrl);

  return {
    async call<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
      switch (method) {
        case 'getSlot':
          return (await rpc.getSlot().send()) as T;
        case 'getEpochInfo':
          return (await rpc.getEpochInfo().send()) as T;
        case 'getVersion':
          return (await rpc.getVersion().send()) as T;
        case 'getRecentPerformanceSamples': {
          const limit = typeof params[0] === 'number' ? params[0] : 4;
          return (await rpc.getRecentPerformanceSamples(limit).send()) as T;
        }
        case 'getBalance': {
          const pubkey = address(String(params[0]));
          return (await rpc.getBalance(pubkey, { commitment: 'confirmed' }).send()) as T;
        }
        case 'getAccountInfo': {
          const pubkey = address(String(params[0]));
          const cfg = (params[1] as Record<string, unknown> | undefined) ?? { encoding: 'base64' };
          return (await rpc.getAccountInfo(pubkey, cfg as never).send()) as T;
        }
        case 'getTokenAccountsByOwner': {
          const owner = address(String(params[0]));
          const filter = params[1] as { programId: string } | { mint: string };
          const cfg = (params[2] as Record<string, unknown> | undefined) ?? { encoding: 'jsonParsed' };
          const typedFilter =
            'programId' in filter
              ? { programId: address(filter.programId) }
              : { mint: address(filter.mint) };
          return (await rpc.getTokenAccountsByOwner(owner, typedFilter, cfg as never).send()) as T;
        }
        case 'getSignaturesForAddress': {
          const pubkey = address(String(params[0]));
          const cfg = (params[1] as { limit?: number } | undefined) ?? { limit: 15 };
          return (await rpc.getSignaturesForAddress(pubkey, cfg).send()) as T;
        }
        case 'getTransaction': {
          const sig = brandSignature(String(params[0]));
          return (await rpc
            .getTransaction(sig, {
              maxSupportedTransactionVersion: MAX_SUPPORTED_TRANSACTION_VERSION,
              encoding: 'jsonParsed',
            })
            .send()) as T;
        }
        default: {
          // Fallback raw JSON-RPC POST for auxiliary explorer queries (e.g. getHealth, getLatestBlockhash)
          const response = await fetch(rpcUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
          });
          const payload = (await response.json()) as { result?: T; error?: { message?: string } };
          if (payload.error) {
            throw new Error(payload.error.message ?? `RPC error calling ${method}`);
          }
          return payload.result as T;
        }
      }
    },
  };
}

async function runWithTelemetry<T>(
  telemetry: RpcCallRecord[],
  method: string,
  summary: string,
  fn: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  try {
    const res = await fn();
    telemetry.push({
      id: `${telemetry.length + 1}`,
      method,
      summary,
      durationMs: Math.round(performance.now() - started),
      ok: true,
    });
    return res;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    telemetry.push({
      id: `${telemetry.length + 1}`,
      method,
      summary,
      durationMs: Math.round(performance.now() - started),
      ok: false,
      error: message,
    });
    throw error;
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const idx = nextIndex;
      nextIndex += 1;
      results[idx] = await mapper(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

export async function fetchNetworkPulseFromRpc(
  executor: RpcMethodExecutor,
  cluster: ClusterId,
  clusterLabel: string,
  rpcUrl: string,
  telemetry: RpcCallRecord[],
): Promise<NetworkPulse> {
  const pulseStart = performance.now();
  try {
    const [slot, epochInfo, versionInfo, perfSamples] = await Promise.all([
      runWithTelemetry(telemetry, 'getSlot', 'Текущий слот сети', () => executor.call<number | bigint>('getSlot')),
      runWithTelemetry(telemetry, 'getEpochInfo', 'Информация об эпохе', () =>
        executor.call<Record<string, unknown>>('getEpochInfo'),
      ),
      runWithTelemetry(telemetry, 'getVersion', 'Версия ноды Solana', () =>
        executor.call<Record<string, unknown>>('getVersion'),
      ).catch(() => null),
      runWithTelemetry(telemetry, 'getRecentPerformanceSamples', 'Производительность TPS', () =>
        executor.call<Array<Record<string, unknown>>>('getRecentPerformanceSamples', [4]),
      ).catch(() => []),
    ]);

    const slotIndex = Number(epochInfo?.slotIndex ?? 0);
    const slotsInEpoch = Number(epochInfo?.slotsInEpoch ?? 0);
    const epochProgressPct =
      slotsInEpoch > 0 ? Math.round((slotIndex / slotsInEpoch) * 1000) / 10 : null;

    let tps: number | null = null;
    if (Array.isArray(perfSamples) && perfSamples.length > 0) {
      let txTotal = 0;
      let secsTotal = 0;
      for (const sample of perfSamples) {
        const numTx = Number(sample.numTransactions ?? 0);
        const period = Number(sample.samplePeriodSecs ?? 0);
        if (numTx > 0 && period > 0) {
          txTotal += numTx;
          secsTotal += period;
        }
      }
      if (secsTotal > 0) {
        tps = Math.round(txTotal / secsTotal);
      }
    }

    return {
      cluster,
      clusterLabel,
      rpcUrl,
      slot: Number(slot),
      epoch: epochInfo?.epoch != null ? Number(epochInfo.epoch) : null,
      epochProgressPct,
      blockHeight: epochInfo?.blockHeight != null ? Number(epochInfo.blockHeight) : null,
      tps,
      solanaCoreVersion: versionInfo?.['solana-core'] ? String(versionInfo['solana-core']) : null,
      latencyMs: Math.round(performance.now() - pulseStart),
      healthy: true,
      isDemo: false,
    };
  } catch (error) {
    return {
      cluster,
      clusterLabel,
      rpcUrl,
      slot: null,
      epoch: null,
      epochProgressPct: null,
      blockHeight: null,
      tps: null,
      solanaCoreVersion: null,
      latencyMs: Math.round(performance.now() - pulseStart),
      healthy: false,
      isDemo: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function fetchAccountOverviewFromRpc(
  executor: RpcMethodExecutor,
  targetAddress: string,
  telemetry: RpcCallRecord[],
): Promise<AccountOverview> {
  const [balanceRes, accountRes] = await Promise.all([
    runWithTelemetry(telemetry, 'getBalance', `SOL баланс ${targetAddress.slice(0, 8)}...`, () =>
      executor.call<{ value: number | bigint }>('getBalance', [targetAddress]),
    ),
    runWithTelemetry(telemetry, 'getAccountInfo', `Метаданные аккаунта ${targetAddress.slice(0, 8)}...`, () =>
      executor.call<{ value: Record<string, unknown> | null }>('getAccountInfo', [
        targetAddress,
        { encoding: 'base64' },
      ]),
    ),
  ]);

  const rawLamports = BigInt(String(balanceRes?.value ?? 0));
  const accVal = accountRes?.value ?? null;
  const ownerProgramId = accVal?.owner ? String(accVal.owner) : null;
  const executable = Boolean(accVal?.executable);
  const space = accVal?.space != null ? Number(accVal.space) : 0;

  let accountType: AccountOverview['accountType'] = 'Uninitialized';
  if (accVal) {
    if (executable) accountType = 'Program';
    else if (ownerProgramId === '11111111111111111111111111111111') accountType = 'Wallet / System';
    else accountType = 'Program Data / PDA';
  }

  return {
    address: targetAddress,
    exists: accVal !== null || rawLamports > 0n,
    lamports: rawLamports.toString(),
    solFormatted: formatLamportsToSol(rawLamports),
    ownerProgramId,
    ownerProgramName: ownerProgramId ? resolveProgramInfo(ownerProgramId).name : null,
    executable,
    accountType,
    dataSizeBytes: space,
    rentEpoch: accVal?.rentEpoch != null ? String(accVal.rentEpoch) : null,
  };
}

export async function fetchTokenSummaryFromRpc(
  executor: RpcMethodExecutor,
  targetAddress: string,
  telemetry: RpcCallRecord[],
): Promise<TokenSummary> {
  const [splRes, t22Res] = await Promise.all([
    runWithTelemetry(telemetry, 'getTokenAccountsByOwner', 'SPL Token аккаунты', () =>
      executor.call<{ value: Array<Record<string, unknown>> }>('getTokenAccountsByOwner', [
        targetAddress,
        { programId: SPL_TOKEN_PROGRAM_ID },
        { encoding: 'jsonParsed' },
      ]),
    ),
    runWithTelemetry(telemetry, 'getTokenAccountsByOwner', 'Token-2022 аккаунты', () =>
      executor.call<{ value: Array<Record<string, unknown>> }>('getTokenAccountsByOwner', [
        targetAddress,
        { programId: TOKEN_2022_PROGRAM_ID },
        { encoding: 'jsonParsed' },
      ]),
    ),
  ]);

  const splHoldings = parseTokenAccounts(splRes?.value ?? [], SPL_TOKEN_PROGRAM_ID, 'SPL Token');
  const t22Holdings = parseTokenAccounts(t22Res?.value ?? [], TOKEN_2022_PROGRAM_ID, 'Token-2022');
  const holdings = [...splHoldings, ...t22Holdings].sort((a, b) => {
    if (a.uiAmount > 0 && b.uiAmount <= 0) return -1;
    if (b.uiAmount > 0 && a.uiAmount <= 0) return 1;
    return b.uiAmount - a.uiAmount;
  });

  return {
    totalAccounts: holdings.length,
    nonZeroAccounts: holdings.filter((h) => h.uiAmount > 0).length,
    splCount: splHoldings.length,
    token2022Count: t22Holdings.length,
    holdings,
  };
}

export async function fetchTransactionsFromRpc(
  executor: RpcMethodExecutor,
  targetAddress: string,
  limit: number,
  telemetry: RpcCallRecord[],
  warnings: string[],
): Promise<ParsedTransactionItem[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 35);
  const sigInfos = await runWithTelemetry(
    telemetry,
    'getSignaturesForAddress',
    `Последние ${safeLimit} подписей для ${targetAddress.slice(0, 8)}...`,
    () =>
      executor.call<Array<Record<string, unknown>>>('getSignaturesForAddress', [
        targetAddress,
        { limit: safeLimit },
      ]),
  );

  if (!Array.isArray(sigInfos) || sigInfos.length === 0) {
    return [];
  }

  let failedTxReads = 0;
  const parsedList = await mapWithConcurrency(sigInfos, 4, async (sigEntry) => {
    const sig = String(sigEntry.signature ?? '');
    const fallbackMeta = {
      slot: sigEntry.slot != null ? Number(sigEntry.slot) : 0,
      blockTime: sigEntry.blockTime != null ? Number(sigEntry.blockTime) : null,
      err: sigEntry.err ?? null,
    };

    try {
      const rawTx = await runWithTelemetry(
        telemetry,
        'getTransaction',
        `Разбор tx ${sig.slice(0, 8)}... (v1-safe)`,
        () =>
          executor.call<Record<string, unknown> | null>('getTransaction', [
            sig,
            { maxSupportedTransactionVersion: MAX_SUPPORTED_TRANSACTION_VERSION, encoding: 'jsonParsed' },
          ]),
      );
      return parseTransactionResponse(sig, rawTx, targetAddress, fallbackMeta);
    } catch {
      failedTxReads += 1;
      return parseTransactionResponse(sig, null, targetAddress, fallbackMeta);
    }
  });

  if (failedTxReads > 0) {
    warnings.push(
      `Часть деталей транзакций (${failedTxReads} из ${sigInfos.length}) не удалось получить (возможен rate limit публичного RPC). Показаны базовые данные из getSignaturesForAddress.`,
    );
  }

  return parsedList;
}

/**
 * Fetches the full aggregated 10week dashboard from a Solana RPC executor.
 */
export async function buildDashboardFromExecutor(
  executor: RpcMethodExecutor,
  options: {
    targetAddress: string;
    cluster: ClusterId;
    clusterLabel: string;
    rpcUrl: string;
    limit?: number;
  },
): Promise<DashboardResponse> {
  const validAddress = validateSolanaAddress(options.targetAddress);
  const limit = Math.min(Math.max(options.limit ?? 15, 1), 35);
  const telemetry: RpcCallRecord[] = [];
  const warnings: string[] = [];

  const network = await fetchNetworkPulseFromRpc(
    executor,
    options.cluster,
    options.clusterLabel,
    options.rpcUrl,
    telemetry,
  );

  if (!network.healthy) {
    throw new Error(`RPC недоступен (${options.rpcUrl}): ${network.error ?? 'Connection failed'}`);
  }

  const [account, tokens, transactions] = await Promise.all([
    fetchAccountOverviewFromRpc(executor, validAddress, telemetry),
    fetchTokenSummaryFromRpc(executor, validAddress, telemetry),
    fetchTransactionsFromRpc(executor, validAddress, limit, telemetry, warnings),
  ]);

  const txStats = computeTransactionStats(transactions);
  const programActivity = aggregateProgramActivity(transactions);

  return {
    project: '10week',
    fetchedAtIso: new Date().toISOString(),
    targetAddress: validAddress,
    network,
    account,
    tokens,
    txStats,
    transactions,
    programActivity,
    rpcTelemetry: telemetry,
    warnings,
  };
}

export async function fetchSingleTransactionDetail(
  executor: RpcMethodExecutor,
  signatureStr: string,
  targetAddress?: string,
): Promise<ParsedTransactionItem> {
  const sig = brandSignature(signatureStr.trim());
  const rawTx = await executor.call<Record<string, unknown> | null>('getTransaction', [
    sig,
    { maxSupportedTransactionVersion: MAX_SUPPORTED_TRANSACTION_VERSION, encoding: 'jsonParsed' },
  ]);
  if (!rawTx) {
    throw new Error('Транзакция не найдена на выбранном RPC кластере');
  }
  return parseTransactionResponse(sig, rawTx, targetAddress ?? '');
}

export async function executeSafeRawRpc(
  rpcUrl: string,
  method: string,
  params: unknown[],
): Promise<{ method: string; durationMs: number; result: unknown }> {
  if (!SAFE_READONLY_RPC_METHODS.has(method)) {
    throw new Error(
      `Метод "${method}" не разрешён в read-only RPC Explorer. Доступны: ${[...SAFE_READONLY_RPC_METHODS].join(', ')}`,
    );
  }
  const started = performance.now();
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const payload = (await response.json()) as { result?: unknown; error?: { code?: number; message?: string } };
  const durationMs = Math.round(performance.now() - started);
  if (payload.error) {
    throw new Error(`RPC ${payload.error.code ?? ''}: ${payload.error.message ?? 'Unknown error'}`);
  }
  return { method, durationMs, result: payload.result };
}
