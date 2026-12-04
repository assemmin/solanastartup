import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEMO_ADDRESS, buildDemoDashboard, findDemoTransaction } from './demo.js';
import { CLUSTERS, PRESET_ADDRESSES } from './registry.js';
import {
  SAFE_READONLY_RPC_METHODS,
  aggregateProgramActivity,
  buildDashboardFromExecutor,
  computeTransactionStats,
  createKitRpcExecutor,
  executeSafeRawRpc,
  fetchAccountOverviewFromRpc,
  fetchNetworkPulseFromRpc,
  fetchSingleTransactionDetail,
  fetchTokenSummaryFromRpc,
  fetchTransactionsFromRpc,
  resolveClusterEndpoint,
  validateSolanaAddress,
  type RpcMethodExecutor,
} from './rpc.js';
import type { ClusterId, RpcCallRecord } from './types.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, '..', 'public');

const STATIC_FILES: Record<string, { file: string; contentType: string }> = {
  '/': { file: 'index.html', contentType: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', contentType: 'text/html; charset=utf-8' },
  '/styles.css': { file: 'styles.css', contentType: 'text/css; charset=utf-8' },
  '/app.js': { file: 'app.js', contentType: 'application/javascript; charset=utf-8' },
};

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload, (_key, value) =>
    typeof value === 'bigint' ? value.toString() : value,
  );
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

async function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 1024 * 1024) {
      throw new Error('Request body too large');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  return (raw ? JSON.parse(raw) : {}) as T;
}

function parseClusterParam(raw: string | null): ClusterId {
  const candidate = (raw ?? 'mainnet-beta').trim() as ClusterId;
  return candidate in CLUSTERS ? candidate : 'mainnet-beta';
}

function parseLimitParam(raw: string | null, fallback = 15): number {
  if (!raw) return fallback;
  const num = Number.parseInt(raw, 10);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(num, 35);
}

export interface ServerDependencies {
  createExecutor?: (rpcUrl: string) => RpcMethodExecutor;
}

/**
 * Handles an incoming HTTP request for the 10week RPC, API & Blockchain Data Dashboard.
 */
export async function handleDashboardRequest(
  req: IncomingMessage,
  res: ServerResponse,
  deps: ServerDependencies = {},
): Promise<void> {
  const getExecutor = deps.createExecutor ?? createKitRpcExecutor;
  try {
    const method = req.method ?? 'GET';
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');

    if (method === 'GET' && url.pathname in STATIC_FILES) {
      const entry = STATIC_FILES[url.pathname];
      const content = await readFile(join(PUBLIC_DIR, entry.file));
      res.writeHead(200, { 'Content-Type': entry.contentType });
      res.end(content);
      return;
    }

    if (method === 'GET' && url.pathname === '/api/presets') {
      sendJson(res, 200, {
        project: '10week',
        clusters: Object.values(CLUSTERS),
        presets: PRESET_ADDRESSES,
        safeRpcMethods: [...SAFE_READONLY_RPC_METHODS],
      });
      return;
    }

    if (method === 'GET' && url.pathname === '/api/health') {
      const cluster = parseClusterParam(url.searchParams.get('cluster'));
      const customRpcUrl = url.searchParams.get('rpcUrl') ?? undefined;
      if (cluster === 'demo') {
        const demo = await buildDemoDashboard(DEMO_ADDRESS, 6);
        sendJson(res, 200, { project: '10week', ok: true, network: demo.network });
        return;
      }
      const resolved = resolveClusterEndpoint(cluster, customRpcUrl);
      const telemetry: RpcCallRecord[] = [];
      const network = await fetchNetworkPulseFromRpc(
        getExecutor(resolved.rpcUrl),
        resolved.clusterId,
        resolved.label,
        resolved.rpcUrl,
        telemetry,
      );
      sendJson(res, network.healthy ? 200 : 502, {
        project: '10week',
        ok: network.healthy,
        network,
        rpcTelemetry: telemetry,
      });
      return;
    }

    if (method === 'GET' && url.pathname === '/api/dashboard') {
      const cluster = parseClusterParam(url.searchParams.get('cluster'));
      const customRpcUrl = url.searchParams.get('rpcUrl') ?? undefined;
      const limit = parseLimitParam(url.searchParams.get('limit'), 15);
      const rawAddress = url.searchParams.get('address')?.trim() || DEMO_ADDRESS;

      if (cluster === 'demo') {
        const validAddr = validateSolanaAddress(rawAddress);
        const demo = await buildDemoDashboard(validAddr, limit);
        sendJson(res, 200, demo);
        return;
      }

      const resolved = resolveClusterEndpoint(cluster, customRpcUrl);
      const dashboard = await buildDashboardFromExecutor(getExecutor(resolved.rpcUrl), {
        targetAddress: rawAddress,
        cluster: resolved.clusterId,
        clusterLabel: resolved.label,
        rpcUrl: resolved.rpcUrl,
        limit,
      });
      sendJson(res, 200, dashboard);
      return;
    }

    if (method === 'GET' && url.pathname === '/api/account/balance') {
      const cluster = parseClusterParam(url.searchParams.get('cluster'));
      const customRpcUrl = url.searchParams.get('rpcUrl') ?? undefined;
      const validAddress = validateSolanaAddress(url.searchParams.get('address') ?? '');

      if (cluster === 'demo') {
        const demo = await buildDemoDashboard(validAddress, 6);
        sendJson(res, 200, { project: '10week', account: demo.account, network: demo.network });
        return;
      }

      const resolved = resolveClusterEndpoint(cluster, customRpcUrl);
      const telemetry: RpcCallRecord[] = [];
      const account = await fetchAccountOverviewFromRpc(
        getExecutor(resolved.rpcUrl),
        validAddress,
        telemetry,
      );
      sendJson(res, 200, { project: '10week', cluster: resolved.clusterId, account, rpcTelemetry: telemetry });
      return;
    }

    if (method === 'GET' && url.pathname === '/api/account/tokens') {
      const cluster = parseClusterParam(url.searchParams.get('cluster'));
      const customRpcUrl = url.searchParams.get('rpcUrl') ?? undefined;
      const validAddress = validateSolanaAddress(url.searchParams.get('address') ?? '');

      if (cluster === 'demo') {
        const demo = await buildDemoDashboard(validAddress, 6);
        sendJson(res, 200, { project: '10week', tokens: demo.tokens });
        return;
      }

      const resolved = resolveClusterEndpoint(cluster, customRpcUrl);
      const telemetry: RpcCallRecord[] = [];
      const tokens = await fetchTokenSummaryFromRpc(
        getExecutor(resolved.rpcUrl),
        validAddress,
        telemetry,
      );
      sendJson(res, 200, { project: '10week', cluster: resolved.clusterId, tokens, rpcTelemetry: telemetry });
      return;
    }

    if (
      method === 'GET' &&
      (url.pathname === '/api/account/transactions' || url.pathname === '/api/account/programs')
    ) {
      const cluster = parseClusterParam(url.searchParams.get('cluster'));
      const customRpcUrl = url.searchParams.get('rpcUrl') ?? undefined;
      const limit = parseLimitParam(url.searchParams.get('limit'), 15);
      const validAddress = validateSolanaAddress(url.searchParams.get('address') ?? '');

      if (cluster === 'demo') {
        const demo = await buildDemoDashboard(validAddress, limit);
        if (url.pathname === '/api/account/programs') {
          sendJson(res, 200, {
            project: '10week',
            targetAddress: validAddress,
            programActivity: demo.programActivity,
          });
        } else {
          sendJson(res, 200, {
            project: '10week',
            targetAddress: validAddress,
            txStats: demo.txStats,
            transactions: demo.transactions,
          });
        }
        return;
      }

      const resolved = resolveClusterEndpoint(cluster, customRpcUrl);
      const telemetry: RpcCallRecord[] = [];
      const warnings: string[] = [];
      const transactions = await fetchTransactionsFromRpc(
        getExecutor(resolved.rpcUrl),
        validAddress,
        limit,
        telemetry,
        warnings,
      );

      if (url.pathname === '/api/account/programs') {
        sendJson(res, 200, {
          project: '10week',
          cluster: resolved.clusterId,
          targetAddress: validAddress,
          programActivity: aggregateProgramActivity(transactions),
          rpcTelemetry: telemetry,
          warnings,
        });
      } else {
        sendJson(res, 200, {
          project: '10week',
          cluster: resolved.clusterId,
          targetAddress: validAddress,
          txStats: computeTransactionStats(transactions),
          transactions,
          rpcTelemetry: telemetry,
          warnings,
        });
      }
      return;
    }

    if (method === 'GET' && url.pathname.startsWith('/api/tx/')) {
      const sig = decodeURIComponent(url.pathname.slice('/api/tx/'.length)).trim();
      const cluster = parseClusterParam(url.searchParams.get('cluster'));
      const customRpcUrl = url.searchParams.get('rpcUrl') ?? undefined;
      const targetAddress = url.searchParams.get('address')?.trim();

      if (!sig) {
        sendJson(res, 400, { error: 'Укажите signature транзакции' });
        return;
      }

      if (cluster === 'demo') {
        const tx = await findDemoTransaction(sig, targetAddress || DEMO_ADDRESS);
        sendJson(res, 200, { project: '10week', cluster: 'demo', transaction: tx });
        return;
      }

      const resolved = resolveClusterEndpoint(cluster, customRpcUrl);
      const tx = await fetchSingleTransactionDetail(
        getExecutor(resolved.rpcUrl),
        sig,
        targetAddress,
      );
      sendJson(res, 200, { project: '10week', cluster: resolved.clusterId, transaction: tx });
      return;
    }

    if (method === 'POST' && url.pathname === '/api/rpc/raw') {
      const body = await readJsonBody<{
        cluster?: ClusterId;
        rpcUrl?: string;
        method?: string;
        params?: unknown[];
      }>(req);

      const cluster = parseClusterParam(body.cluster ?? 'mainnet-beta');
      const rpcMethod = String(body.method ?? '').trim();
      const params = Array.isArray(body.params) ? body.params : [];

      if (!SAFE_READONLY_RPC_METHODS.has(rpcMethod)) {
        sendJson(res, 400, {
          error: `Метод "${rpcMethod}" не разрешён в read-only RPC Explorer.`,
          allowedMethods: [...SAFE_READONLY_RPC_METHODS],
        });
        return;
      }

      if (cluster === 'demo') {
        const demoResult = await buildDemoDashboard(DEMO_ADDRESS, 6);
        sendJson(res, 200, {
          project: '10week',
          cluster: 'demo',
          method: rpcMethod,
          durationMs: 1,
          result:
            rpcMethod === 'getSlot'
              ? demoResult.network.slot
              : rpcMethod === 'getBalance'
                ? { value: Number(demoResult.account.lamports) }
                : demoResult,
        });
        return;
      }

      const resolved = resolveClusterEndpoint(cluster, body.rpcUrl);
      const rpcResponse = await executeSafeRawRpc(resolved.rpcUrl, rpcMethod, params);
      sendJson(res, 200, {
        project: '10week',
        cluster: resolved.clusterId,
        rpcUrl: resolved.rpcUrl,
        ...rpcResponse,
      });
      return;
    }

    sendJson(res, 404, { error: 'Not found' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isValidationError =
      message.includes('Некорректный') ||
      message.includes('Укажите') ||
      message.includes('не разрешён') ||
      message.includes('Custom RPC');
    sendJson(res, isValidationError ? 400 : 502, { error: message });
  }
}

/**
 * Builds the Node HTTP server for the 10week RPC, API & Blockchain Data Dashboard.
 */
export function createDashboardServer(deps: ServerDependencies = {}) {
  return createServer((req, res) => {
    void handleDashboardRequest(req, res, deps);
  });
}

const isMainModule =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  const port = Number(process.env.PORT ?? 3010);
  const server = createDashboardServer();
  server.listen(port, '127.0.0.1', () => {
    console.log(`10week Solana RPC & Data Dashboard running at http://127.0.0.1:${port}`);
  });
}
