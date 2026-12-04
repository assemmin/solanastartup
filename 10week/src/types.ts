export type ClusterId =
  | 'mainnet-beta'
  | 'devnet'
  | 'testnet'
  | 'localnet'
  | 'custom'
  | 'demo';

export type TransactionVersionLabel = 'legacy' | '0' | '1';

export type TokenProgramVariant = 'SPL Token' | 'Token-2022';

export interface ClusterConfig {
  id: ClusterId;
  label: string;
  rpcUrl: string;
  explorerCluster: string;
}

export interface NetworkPulse {
  cluster: ClusterId;
  clusterLabel: string;
  rpcUrl: string;
  slot: number | null;
  epoch: number | null;
  epochProgressPct: number | null;
  blockHeight: number | null;
  tps: number | null;
  solanaCoreVersion: string | null;
  latencyMs: number;
  healthy: boolean;
  isDemo: boolean;
  error?: string;
}

export interface AccountOverview {
  address: string;
  exists: boolean;
  lamports: string;
  solFormatted: string;
  ownerProgramId: string | null;
  ownerProgramName: string | null;
  executable: boolean;
  accountType: 'Wallet / System' | 'Program' | 'Program Data / PDA' | 'Uninitialized';
  dataSizeBytes: number;
  rentEpoch: string | null;
}

export interface TokenHolding {
  tokenAccount: string;
  mint: string;
  symbol: string;
  name: string;
  programId: string;
  programVariant: TokenProgramVariant;
  amountRaw: string;
  decimals: number;
  uiAmountString: string;
  uiAmount: number;
  state: string;
  isNative: boolean;
  delegate: string | null;
  extensions: string[];
}

export interface TokenSummary {
  totalAccounts: number;
  nonZeroAccounts: number;
  splCount: number;
  token2022Count: number;
  holdings: TokenHolding[];
}

export interface InstructionCall {
  programId: string;
  programName: string;
  category: ProgramCategory;
  instructionType: string;
  isInner: boolean;
  depth: number;
}

export interface TokenDelta {
  mint: string;
  symbol: string;
  deltaUi: number;
  deltaFormatted: string;
}

export interface TransactionConfigInfo {
  computeUnitLimit: number | null;
  heapSize: number | null;
  loadedAccountsDataSizeLimit: number | null;
  priorityFeeLamports: string | null;
}

export interface ParsedTransactionItem {
  signature: string;
  slot: number;
  blockTime: number | null;
  blockTimeIso: string | null;
  version: TransactionVersionLabel;
  status: 'success' | 'failed';
  errorText: string | null;
  feeLamports: string;
  feeSol: string;
  computeUnitsConsumed: number | null;
  solDeltaLamports: string;
  solDeltaFormatted: string;
  tokenDeltas: TokenDelta[];
  transactionConfig: TransactionConfigInfo | null;
  programs: string[];
  programNames: string[];
  instructions: InstructionCall[];
  logCount: number;
  logsPreview: string[];
  memo: string | null;
}

export type ProgramCategory =
  | 'Core'
  | 'Token'
  | 'DeFi'
  | 'Staking'
  | 'NFT / Meta'
  | 'Custom';

export interface ProgramActivityItem {
  programId: string;
  name: string;
  category: ProgramCategory;
  totalCalls: number;
  topLevelCalls: number;
  cpiCalls: number;
  txCount: number;
  successCount: number;
  failedCount: number;
  successRatePct: number;
  totalComputeUnits: number;
  avgComputeUnits: number;
  sharePct: number;
  lastActiveSlot: number;
  lastActiveTimeIso: string | null;
  instructionTypes: Array<{ name: string; count: number }>;
}

export interface ProgramActivitySummary {
  uniquePrograms: number;
  totalInstructions: number;
  totalTopLevel: number;
  totalCpi: number;
  programs: ProgramActivityItem[];
}

export interface TransactionStats {
  totalFetched: number;
  successCount: number;
  failedCount: number;
  successRatePct: number;
  totalFeesLamports: string;
  totalFeesSol: string;
  avgComputeUnits: number;
  versionBreakdown: {
    legacy: number;
    v0: number;
    v1: number;
  };
}

export interface RpcCallRecord {
  id: string;
  method: string;
  summary: string;
  durationMs: number;
  ok: boolean;
  error?: string;
}

export interface DashboardResponse {
  project: '10week';
  fetchedAtIso: string;
  targetAddress: string;
  network: NetworkPulse;
  account: AccountOverview;
  tokens: TokenSummary;
  txStats: TransactionStats;
  transactions: ParsedTransactionItem[];
  programActivity: ProgramActivitySummary;
  rpcTelemetry: RpcCallRecord[];
  warnings: string[];
}
