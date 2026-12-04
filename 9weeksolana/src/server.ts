import { readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { address } from '@solana/kit';
import { createDefiClient, fetchWalletBalances, type DefiClientBundle } from './client.js';
import {
  MINTS,
  buildJupiterSwapTransaction,
  formatRoutePlan,
  formatTokenAmount,
  getJupiterQuote,
} from './jupiter.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = join(__dirname, '..', 'public');

const STATIC_FILES: Record<string, { file: string; contentType: string }> = {
  '/': { file: 'index.html', contentType: 'text/html; charset=utf-8' },
  '/index.html': { file: 'index.html', contentType: 'text/html; charset=utf-8' },
  '/styles.css': { file: 'styles.css', contentType: 'text/css; charset=utf-8' },
  '/app.js': { file: 'app.js', contentType: 'application/javascript; charset=utf-8' },
};

type SwapDirection = 'SOL_TO_USDC' | 'USDC_TO_SOL';

function resolveSwapPair(direction: SwapDirection) {
  return direction === 'USDC_TO_SOL'
    ? { input: MINTS.USDC, output: MINTS.SOL }
    : { input: MINTS.SOL, output: MINTS.USDC };
}

function parseAtomicAmount(amountStr: string, decimals: number): bigint {
  const normalized = amountStr.trim();
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    throw new Error('Введите корректное положительное число');
  }
  const [wholePart, fracPart = ''] = normalized.split('.');
  const paddedFrac = fracPart.slice(0, decimals).padEnd(decimals, '0');
  const atomic = BigInt(wholePart) * 10n ** BigInt(decimals) + BigInt(paddedFrac || '0');
  if (atomic <= 0n) {
    throw new Error('Сумма должна быть больше 0');
  }
  return atomic;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  const body = JSON.stringify(payload, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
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

/**
 * Builds the Node HTTP server for the 9weeksolana DeFi web dashboard.
 */
export function createWebServer(getBundle: () => Promise<DefiClientBundle>) {
  return createServer(async (req, res) => {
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

      if (method === 'GET' && url.pathname === '/api/wallet') {
        const { client, networkLabel } = await getBundle();
        const targetAddress = url.searchParams.get('address')?.trim() || client.payer.address;
        const balances = await fetchWalletBalances(client, targetAddress);
        sendJson(res, 200, {
          ...balances,
          surfpoolWallet: client.payer.address,
          networkLabel,
          canFaucetUsdc: 'cheatcodes' in client,
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/faucet-usdc') {
        const { client } = await getBundle();
        if (!('cheatcodes' in client)) {
          sendJson(res, 400, { error: 'Faucet доступен только в Surfpool.' });
          return;
        }
        const body = await readJsonBody<{ address?: string; usdcAmount?: number }>(req);
        const target = body.address?.trim() || client.payer.address;
        const usdcAmount = Math.min(Math.max(Number(body.usdcAmount ?? 100), 1), 10_000);
        const atomicToAdd = BigInt(Math.round(usdcAmount * 10 ** MINTS.USDC.decimals));

        const before = await fetchWalletBalances(client, target);
        const nextTotalAtomic = BigInt(before.usdcAtomic) + atomicToAdd;
        await client.cheatcodes
          .setTokenAccount(address(target), address(MINTS.USDC.address), {
            amount: nextTotalAtomic,
          })
          .send();

        const updated = await fetchWalletBalances(client, target);
        sendJson(res, 200, {
          addedUsdc: usdcAmount,
          ...updated,
        });
        return;
      }

      if (method === 'GET' && url.pathname === '/api/quote') {
        const direction =
          url.searchParams.get('direction') === 'USDC_TO_SOL' ? 'USDC_TO_SOL' : 'SOL_TO_USDC';
        const amountStr = url.searchParams.get('amount') ?? '0.1';
        const slippageBps = Number(url.searchParams.get('slippageBps') ?? '50');
        const pair = resolveSwapPair(direction);
        const amountAtomic = parseAtomicAmount(amountStr, pair.input.decimals);

        const quote = await getJupiterQuote({
          inputMint: pair.input.address,
          outputMint: pair.output.address,
          amountAtomic,
          slippageBps: Number.isFinite(slippageBps) ? slippageBps : 50,
        });

        sendJson(res, 200, {
          direction,
          inputSymbol: pair.input.symbol,
          outputSymbol: pair.output.symbol,
          inputAmount: amountStr,
          expectedOut: formatTokenAmount(quote.outAmount, pair.output.decimals),
          minReceived: formatTokenAmount(quote.otherAmountThreshold, pair.output.decimals),
          priceImpactPct: quote.priceImpactPct,
          routeLabel: formatRoutePlan(quote),
          routeSteps: quote.routePlan.map((step) => ({
            label: step.swapInfo.label ?? 'Unknown DEX',
            percent: step.percent,
            ammKey: step.swapInfo.ammKey,
          })),
        });
        return;
      }

      if (method === 'POST' && url.pathname === '/api/simulate') {
        const { client } = await getBundle();
        const body = await readJsonBody<{
          direction?: SwapDirection;
          amount?: string;
          slippageBps?: number;
          userPublicKey?: string;
        }>(req);

        const direction: SwapDirection =
          body.direction === 'USDC_TO_SOL' ? 'USDC_TO_SOL' : 'SOL_TO_USDC';
        const amountStr = body.amount ?? '0.1';
        const slippageBps = Number(body.slippageBps ?? 50);
        const userPublicKey = body.userPublicKey?.trim() || client.payer.address;
        const pair = resolveSwapPair(direction);
        const amountAtomic = parseAtomicAmount(amountStr, pair.input.decimals);

        const quote = await getJupiterQuote({
          inputMint: pair.input.address,
          outputMint: pair.output.address,
          amountAtomic,
          slippageBps: Number.isFinite(slippageBps) ? slippageBps : 50,
        });

        const swap = await buildJupiterSwapTransaction({
          quoteResponse: quote,
          userPublicKey,
          wrapAndUnwrapSol: true,
        });

        type SimulateTxArg = Parameters<typeof client.rpc.simulateTransaction>[0];
        const simulation = await client.rpc
          .simulateTransaction(swap.swapTransaction as SimulateTxArg, {
            encoding: 'base64',
            replaceRecentBlockhash: true,
            sigVerify: false,
          })
          .send();

        sendJson(res, 200, {
          ok: simulation.value.err === null,
          err: simulation.value.err,
          unitsConsumed: simulation.value.unitsConsumed?.toString() ?? '0',
          logs: simulation.value.logs ?? [],
          expectedOut: formatTokenAmount(quote.outAmount, pair.output.decimals),
          outputSymbol: pair.output.symbol,
          routeLabel: formatRoutePlan(quote),
          txSizeChars: swap.swapTransaction.length,
          lastValidBlockHeight: swap.lastValidBlockHeight,
          userPublicKey,
        });
        return;
      }

      sendJson(res, 404, { error: 'Not found' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal server error';
      sendJson(res, 500, { error: message });
    }
  });
}

async function startServer() {
  let bundlePromise: Promise<DefiClientBundle> | null = null;
  const getBundle = () => {
    if (!bundlePromise) {
      bundlePromise = createDefiClient();
    }
    return bundlePromise;
  };

  // Pre-warm Surfpool so the first browser load is instant.
  const bundle = await getBundle();
  const port = Number(process.env.PORT ?? 3000);
  const server = createWebServer(getBundle);

  const shutdown = () => {
    server.close(() => {
      bundle.stop();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  server.listen(port, '127.0.0.1', () => {
    console.log(`\n=== 9weeksolana Web dApp ===`);
    console.log(`URL:     http://localhost:${port}`);
    console.log(`Network: ${bundle.networkLabel}`);
    console.log(`Wallet:  ${bundle.client.payer.address}`);
    console.log('Press Ctrl+C to stop.\n');
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
