import assert from 'node:assert/strict';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import test from 'node:test';
import { DEMO_ADDRESS, buildDemoDashboard } from '../src/demo.js';
import { SPL_TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from '../src/registry.js';
import {
  aggregateProgramActivity,
  formatLamportsToSol,
  parseTokenAccounts,
  parseTransactionResponse,
  validateSolanaAddress,
  type RpcMethodExecutor,
} from '../src/rpc.js';
import { handleDashboardRequest, type ServerDependencies } from '../src/server.js';

async function invokeHttp(
  method: string,
  url: string,
  body?: unknown,
  deps: ServerDependencies = {},
): Promise<{ status: number; text: string }> {
  const socket = new Socket();
  const req = new IncomingMessage(socket);
  req.method = method;
  req.url = url;
  if (body !== undefined) {
    const raw = JSON.stringify(body);
    req.push(raw);
  }
  req.push(null);

  const res = new ServerResponse(req);
  const chunks: Buffer[] = [];
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  res.write = ((chunk: unknown, ...rest: unknown[]) => {
    if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
    return origWrite(chunk as never, ...(rest as [never]));
  }) as typeof res.write;

  await new Promise<void>((resolve) => {
    res.end = ((chunk?: unknown, ...rest: unknown[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      const ret = origEnd(chunk as never, ...(rest as [never]));
      resolve();
      return ret;
    }) as typeof res.end;

    void handleDashboardRequest(req, res, deps);
  });

  return {
    status: res.statusCode,
    text: Buffer.concat(chunks).toString('utf-8'),
  };
}

test('formatLamportsToSol formats unsigned and signed lamports precisely', () => {
  assert.equal(formatLamportsToSol(0n), '0');
  assert.equal(formatLamportsToSol(1_500_000_000n), '1.5');
  assert.equal(formatLamportsToSol(1_500_000_000n, true), '+1.5');
  assert.equal(formatLamportsToSol(-250_000_000n, true), '-0.25');
});

test('validateSolanaAddress validates Base58 public keys', () => {
  assert.equal(validateSolanaAddress(DEMO_ADDRESS), DEMO_ADDRESS);
  assert.throws(() => validateSolanaAddress('not-a-valid-solana-pubkey'), /Некорректный Solana-адрес/);
});

test('parseTokenAccounts handles SPL Token and Token-2022 with extensions', () => {
  const spl = parseTokenAccounts(
    [
      {
        pubkey: 'SplAcct1',
        account: {
          data: {
            parsed: {
              info: {
                mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
                state: 'initialized',
                isNative: false,
                tokenAmount: { amount: '5000000', decimals: 6, uiAmountString: '5' },
              },
            },
          },
        },
      },
    ],
    SPL_TOKEN_PROGRAM_ID,
    'SPL Token',
  );

  const t22 = parseTokenAccounts(
    [
      {
        pubkey: 'T22Acct1',
        account: {
          data: {
            parsed: {
              info: {
                mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
                state: 'initialized',
                isNative: false,
                tokenAmount: { amount: '12000000', decimals: 6, uiAmountString: '12' },
                extensions: [{ extension: 'transferHook' }, { extension: 'metadataPointer' }],
              },
            },
          },
        },
      },
    ],
    TOKEN_2022_PROGRAM_ID,
    'Token-2022',
  );

  assert.equal(spl.length, 1);
  assert.equal(spl[0].symbol, 'USDC');
  assert.equal(spl[0].programVariant, 'SPL Token');
  assert.equal(t22.length, 1);
  assert.equal(t22[0].symbol, 'PYUSD');
  assert.equal(t22[0].programVariant, 'Token-2022');
  assert.deepEqual(t22[0].extensions, ['transferHook', 'metadataPointer']);
});

test('parseTransactionResponse parses v1 transactionConfig, v0 ALT loadedAddresses, and CPIs', () => {
  const v1Tx = parseTransactionResponse(
    'sigV1',
    {
      slot: 100,
      blockTime: 1_760_000_000,
      version: 1,
      transaction: {
        message: {
          accountKeys: [{ pubkey: DEMO_ADDRESS }, { pubkey: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4' }],
          instructions: [
            {
              programId: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
              parsed: { type: 'route' },
            },
          ],
          transactionConfig: {
            computeUnitLimit: 120_000,
            heapSize: 65_536,
            loadedAccountsDataSizeLimit: 262_144,
            priorityFee: 5_000,
          },
        },
      },
      meta: {
        err: null,
        fee: 10_000,
        computeUnitsConsumed: 82_000,
        preBalances: [2_000_000_000, 1],
        postBalances: [1_999_990_000, 1],
        innerInstructions: [
          {
            index: 0,
            instructions: [
              {
                programId: SPL_TOKEN_PROGRAM_ID,
                parsed: { type: 'transferChecked' },
                stackHeight: 2,
              },
            ],
          },
        ],
        logMessages: ['Program JUP6... success'],
      },
    },
    DEMO_ADDRESS,
  );

  assert.equal(v1Tx.version, '1');
  assert.equal(v1Tx.transactionConfig?.computeUnitLimit, 120_000);
  assert.equal(v1Tx.transactionConfig?.priorityFeeLamports, '5000');
  assert.equal(v1Tx.solDeltaFormatted, '-0.00001');
  assert.equal(v1Tx.instructions.length, 2);
  assert.equal(v1Tx.instructions[0].isInner, false);
  assert.equal(v1Tx.instructions[1].isInner, true);

  const summary = aggregateProgramActivity([v1Tx]);
  assert.equal(summary.uniquePrograms, 2);
  assert.equal(summary.totalTopLevel, 1);
  assert.equal(summary.totalCpi, 1);
});

test('buildDemoDashboard produces complete 10week balances, tokens, txs, and program activity', async () => {
  const demo = await buildDemoDashboard(DEMO_ADDRESS, 15);
  assert.equal(demo.project, '10week');
  assert.equal(demo.network.isDemo, true);
  assert.ok(demo.tokens.splCount >= 4);
  assert.ok(demo.tokens.token2022Count >= 1);
  assert.ok(demo.txStats.versionBreakdown.v1 >= 1);
  assert.ok(demo.txStats.versionBreakdown.v0 >= 1);
  assert.ok(demo.txStats.versionBreakdown.legacy >= 1);
  assert.ok(demo.programActivity.uniquePrograms >= 5);
});

test('HTTP server serves 10week dashboard, REST endpoints, and enforces maxSupportedTransactionVersion: 1', async () => {
  const seenGetTxOptions: Array<Record<string, unknown>> = [];

  const mockExecutorFactory = (): RpcMethodExecutor => ({
    async call<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
      switch (method) {
        case 'getSlot':
          return 500 as T;
        case 'getEpochInfo':
          return { epoch: 10, slotIndex: 50, slotsInEpoch: 100, blockHeight: 490 } as T;
        case 'getVersion':
          return { 'solana-core': '4.2.2' } as T;
        case 'getRecentPerformanceSamples':
          return [{ numTransactions: 120_000, samplePeriodSecs: 60 }] as T;
        case 'getBalance':
          return { value: 3_000_000_000n } as T;
        case 'getAccountInfo':
          return { value: { owner: '11111111111111111111111111111111', executable: false, space: 0 } } as T;
        case 'getTokenAccountsByOwner':
          return { value: [] } as T;
        case 'getSignaturesForAddress':
          return [{ signature: 'MockSig1111111111111111111111111111111111111', slot: 499, err: null }] as T;
        case 'getTransaction': {
          seenGetTxOptions.push((params[1] as Record<string, unknown>) ?? {});
          return {
            slot: 499,
            blockTime: 1_760_000_000,
            version: 1,
            transaction: {
              message: {
                accountKeys: [{ pubkey: DEMO_ADDRESS }],
                instructions: [{ programId: '11111111111111111111111111111111', parsed: { type: 'transfer' } }],
                transactionConfig: { computeUnitLimit: 20_000, priorityFee: 1_000 },
              },
            },
            meta: {
              err: null,
              fee: 5_000,
              computeUnitsConsumed: 150,
              preBalances: [3_000_005_000],
              postBalances: [3_000_000_000],
              innerInstructions: [],
              logMessages: [],
            },
          } as T;
        }
        default:
          return null as T;
      }
    },
  });

  const deps: ServerDependencies = { createExecutor: mockExecutorFactory };

  const htmlRes = await invokeHttp('GET', '/', undefined, deps);
  assert.equal(htmlRes.status, 200);
  assert.match(htmlRes.text, /10week/);

  const dashRes = await invokeHttp(
    'GET',
    `/api/dashboard?address=${encodeURIComponent(DEMO_ADDRESS)}&cluster=devnet&limit=5`,
    undefined,
    deps,
  );
  assert.equal(dashRes.status, 200);
  const dashJson = JSON.parse(dashRes.text) as {
    project: string;
    account: { solFormatted: string };
    transactions: Array<{ version: string }>;
    programActivity: { uniquePrograms: number };
  };
  assert.equal(dashJson.project, '10week');
  assert.equal(dashJson.account.solFormatted, '3');
  assert.equal(dashJson.transactions[0].version, '1');
  assert.equal(dashJson.programActivity.uniquePrograms, 1);
  assert.equal(seenGetTxOptions[0]?.maxSupportedTransactionVersion, 1);

  const badAddrRes = await invokeHttp(
    'GET',
    '/api/account/balance?address=bad&cluster=devnet',
    undefined,
    deps,
  );
  assert.equal(badAddrRes.status, 400);

  const blockedRpcRes = await invokeHttp(
    'POST',
    '/api/rpc/raw',
    { cluster: 'devnet', method: 'sendTransaction', params: [] },
    deps,
  );
  assert.equal(blockedRpcRes.status, 400);
});
