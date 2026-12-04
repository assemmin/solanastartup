import { buildDashboardFromExecutor, type RpcMethodExecutor } from './rpc.js';
import { SPL_TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID } from './registry.js';
import type { DashboardResponse } from './types.js';

export const DEMO_ADDRESS = '2uBQvrLFEctvFX5Qrsqnqif7KT1eS8aYB5vAWJdJSPdw';

function createDemoRpcExecutor(targetAddress: string): RpcMethodExecutor {
  const nowSec = Math.floor(Date.now() / 1000);

  const mockTransactions: Record<string, Record<string, unknown>> = {
    '5xV1TxDemoJupiterSwap9kLmN2pQ8rT4sW7yB3cF6hJ1aD8eG2mK9nP4qR7tU5vX1': {
      slot: 342_891_420,
      blockTime: nowSec - 140,
      version: 1,
      transaction: {
        message: {
          accountKeys: [
            { pubkey: targetAddress, signer: true, writable: true },
            { pubkey: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4', signer: false, writable: false },
            { pubkey: 'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK', signer: false, writable: false },
            { pubkey: SPL_TOKEN_PROGRAM_ID, signer: false, writable: false },
            { pubkey: TOKEN_2022_PROGRAM_ID, signer: false, writable: false },
          ],
          instructions: [
            {
              programId: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
              program: 'route',
              parsed: { type: 'sharedAccountsRoute' },
            },
          ],
          transactionConfig: {
            computeUnitLimit: 185_000,
            heapSize: 65_536,
            loadedAccountsDataSizeLimit: 262_144,
            priorityFee: 12_500,
          },
        },
      },
      meta: {
        err: null,
        fee: 17_500,
        computeUnitsConsumed: 142_810,
        preBalances: [42_850_000_000, 1_141_440, 1_141_440, 1_141_440, 1_141_440],
        postBalances: [41_349_982_500, 1_141_440, 1_141_440, 1_141_440, 1_141_440],
        preTokenBalances: [
          {
            accountIndex: 1,
            mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '1250.5', decimals: 6 },
          },
          {
            accountIndex: 2,
            mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '420', decimals: 6 },
          },
        ],
        postTokenBalances: [
          {
            accountIndex: 1,
            mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '1498.75', decimals: 6 },
          },
          {
            accountIndex: 2,
            mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '420', decimals: 6 },
          },
        ],
        innerInstructions: [
          {
            index: 0,
            instructions: [
              {
                programId: 'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK',
                parsed: { type: 'swap' },
                stackHeight: 2,
              },
              {
                programId: SPL_TOKEN_PROGRAM_ID,
                parsed: { type: 'transferChecked' },
                stackHeight: 3,
              },
              {
                programId: TOKEN_2022_PROGRAM_ID,
                parsed: { type: 'transferChecked' },
                stackHeight: 3,
              },
            ],
          },
        ],
        logMessages: [
          'Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 invoke [1]',
          'Program log: Instruction: SharedAccountsRoute (Tx v1 SIMD-0385)',
          'Program CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK invoke [2]',
          'Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA invoke [3]',
          'Program TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb invoke [3]',
          'Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 consumed 142810 of 185000 compute units',
          'Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 success',
        ],
      },
    },
    '4mV0TxDemoOrcaWhirlpool3kLmN2pQ8rT4sW7yB3cF6hJ1aD8eG2mK9nP4qR7tU2': {
      slot: 342_890_980,
      blockTime: nowSec - 620,
      version: 0,
      transaction: {
        message: {
          accountKeys: [
            { pubkey: targetAddress, signer: true, writable: true },
            { pubkey: 'ComputeBudget111111111111111111111111111111', signer: false, writable: false },
            { pubkey: 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc', signer: false, writable: false },
          ],
          instructions: [
            {
              programId: 'ComputeBudget111111111111111111111111111111',
              parsed: { type: 'setComputeUnitLimit' },
            },
            {
              programId: 'ComputeBudget111111111111111111111111111111',
              parsed: { type: 'setComputeUnitPrice' },
            },
            {
              programId: 'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc',
              parsed: { type: 'twoHopSwap' },
            },
          ],
        },
      },
      meta: {
        err: null,
        fee: 10_000,
        computeUnitsConsumed: 96_420,
        loadedAddresses: {
          writable: [SPL_TOKEN_PROGRAM_ID],
          readonly: ['JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN'],
        },
        preBalances: [41_350_000_000, 1, 1],
        postBalances: [41_349_990_000, 1, 1],
        preTokenBalances: [
          {
            accountIndex: 3,
            mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '800', decimals: 6 },
          },
        ],
        postTokenBalances: [
          {
            accountIndex: 3,
            mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '945.25', decimals: 6 },
          },
        ],
        innerInstructions: [
          {
            index: 2,
            instructions: [
              {
                programId: SPL_TOKEN_PROGRAM_ID,
                parsed: { type: 'transfer' },
                stackHeight: 2,
              },
              {
                programId: SPL_TOKEN_PROGRAM_ID,
                parsed: { type: 'transfer' },
                stackHeight: 2,
              },
            ],
          },
        ],
        logMessages: [
          'Program ComputeBudget111111111111111111111111111111 invoke [1]',
          'Program ComputeBudget111111111111111111111111111111 success',
          'Program whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc invoke [1]',
          'Program log: Instruction: TwoHopSwap',
          'Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA invoke [2]',
          'Program whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc success',
        ],
      },
    },
    '3kFailedSwapSlippageExceeded9kLmN2pQ8rT4sW7yB3cF6hJ1aD8eG2mK9nP3': {
      slot: 342_889_500,
      blockTime: nowSec - 1_850,
      version: 1,
      transaction: {
        message: {
          accountKeys: [
            { pubkey: targetAddress, signer: true, writable: true },
            { pubkey: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4', signer: false, writable: false },
          ],
          instructions: [
            {
              programId: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
              parsed: { type: 'route' },
            },
          ],
          transactionConfig: {
            computeUnitLimit: 120_000,
            heapSize: null,
            loadedAccountsDataSizeLimit: 196_608,
            priorityFee: 5_000,
          },
        },
      },
      meta: {
        err: { InstructionError: [0, { Custom: 6001 }] },
        fee: 10_000,
        computeUnitsConsumed: 58_110,
        preBalances: [41_350_010_000, 1],
        postBalances: [41_350_000_000, 1],
        innerInstructions: [
          {
            index: 0,
            instructions: [
              {
                programId: '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8',
                parsed: { type: 'swapBaseIn' },
                stackHeight: 2,
              },
            ],
          },
        ],
        logMessages: [
          'Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 invoke [1]',
          'Program 675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8 invoke [2]',
          'Program log: Error: SlippageToleranceExceeded (0x1771)',
          'Program JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4 failed: custom program error: 0x1771',
        ],
      },
    },
    '2pMarinadeLiquidStake9kLmN2pQ8rT4sW7yB3cF6hJ1aD8eG2mK9nP4qR7tU4': {
      slot: 342_886_110,
      blockTime: nowSec - 4_300,
      version: 0,
      transaction: {
        message: {
          accountKeys: [
            { pubkey: targetAddress, signer: true, writable: true },
            { pubkey: 'MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD', signer: false, writable: false },
            { pubkey: '11111111111111111111111111111111', signer: false, writable: false },
            { pubkey: SPL_TOKEN_PROGRAM_ID, signer: false, writable: false },
          ],
          instructions: [
            {
              programId: 'MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD',
              parsed: { type: 'deposit' },
            },
          ],
        },
      },
      meta: {
        err: null,
        fee: 5_000,
        computeUnitsConsumed: 44_300,
        preBalances: [46_350_015_000, 1, 1, 1],
        postBalances: [41_350_010_000, 1, 1, 1],
        preTokenBalances: [
          {
            accountIndex: 3,
            mint: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '3.2', decimals: 9 },
          },
        ],
        postTokenBalances: [
          {
            accountIndex: 3,
            mint: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
            owner: targetAddress,
            uiTokenAmount: { uiAmountString: '7.415', decimals: 9 },
          },
        ],
        innerInstructions: [
          {
            index: 0,
            instructions: [
              {
                programId: '11111111111111111111111111111111',
                parsed: { type: 'transfer' },
                stackHeight: 2,
              },
              {
                programId: SPL_TOKEN_PROGRAM_ID,
                parsed: { type: 'mintTo' },
                stackHeight: 2,
              },
            ],
          },
        ],
        logMessages: [
          'Program MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD invoke [1]',
          'Program 11111111111111111111111111111111 invoke [2]',
          'Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA invoke [2]',
          'Program MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD success',
        ],
      },
    },
    '1sLegacySystemAndMemo9kLmN2pQ8rT4sW7yB3cF6hJ1aD8eG2mK9nP4qR7tU5': {
      slot: 342_880_005,
      blockTime: nowSec - 9_600,
      version: 'legacy',
      transaction: {
        message: {
          accountKeys: [
            { pubkey: targetAddress, signer: true, writable: true },
            { pubkey: '11111111111111111111111111111111', signer: false, writable: false },
            { pubkey: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', signer: false, writable: false },
          ],
          instructions: [
            {
              programId: '11111111111111111111111111111111',
              parsed: { type: 'transfer', info: { lamports: 2_500_000_000 } },
            },
            {
              programId: 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr',
              parsed: '10week: Solana RPC & Data Dashboard check-in',
            },
          ],
        },
      },
      meta: {
        err: null,
        fee: 5_000,
        computeUnitsConsumed: 3_150,
        preBalances: [43_850_015_000, 1, 1],
        postBalances: [46_350_015_000, 1, 1],
        innerInstructions: [],
        logMessages: [
          'Program 11111111111111111111111111111111 invoke [1]',
          'Program 11111111111111111111111111111111 success',
          'Program MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr invoke [1]',
          'Program log: Signed by 10week',
          'Program MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr success',
        ],
      },
    },
    '1aGuestbook9WeekDevnetCpi9kLmN2pQ8rT4sW7yB3cF6hJ1aD8eG2mK9nP6': {
      slot: 342_874_200,
      blockTime: nowSec - 14_200,
      version: 1,
      transaction: {
        message: {
          accountKeys: [
            { pubkey: targetAddress, signer: true, writable: true },
            { pubkey: '7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr', signer: false, writable: false },
            { pubkey: 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL', signer: false, writable: false },
            { pubkey: TOKEN_2022_PROGRAM_ID, signer: false, writable: false },
            { pubkey: '11111111111111111111111111111111', signer: false, writable: false },
          ],
          instructions: [
            {
              programId: 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL',
              parsed: { type: 'createIdempotent' },
            },
            {
              programId: '7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr',
              parsed: { type: 'postMessage' },
            },
          ],
          transactionConfig: {
            computeUnitLimit: 60_000,
            heapSize: null,
            loadedAccountsDataSizeLimit: 131_072,
            priorityFee: 2_000,
          },
        },
      },
      meta: {
        err: null,
        fee: 7_000,
        computeUnitsConsumed: 31_400,
        preBalances: [43_850_022_000, 1, 1, 1, 1],
        postBalances: [43_850_015_000, 1, 1, 1, 1],
        innerInstructions: [
          {
            index: 0,
            instructions: [
              {
                programId: TOKEN_2022_PROGRAM_ID,
                parsed: { type: 'initializeAccount3' },
                stackHeight: 2,
              },
            ],
          },
          {
            index: 1,
            instructions: [
              {
                programId: '11111111111111111111111111111111',
                parsed: { type: 'createAccount' },
                stackHeight: 2,
              },
            ],
          },
        ],
        logMessages: [
          'Program ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL invoke [1]',
          'Program TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb invoke [2]',
          'Program 7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr invoke [1]',
          'Program 11111111111111111111111111111111 invoke [2]',
          'Program 7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr success',
        ],
      },
    },
  };

  const signatureList = Object.entries(mockTransactions).map(([sig, tx]) => ({
    signature: sig,
    slot: tx.slot,
    blockTime: tx.blockTime,
    err: (tx.meta as Record<string, unknown>).err,
  }));

  return {
    async call<T = unknown>(method: string, params: unknown[] = []): Promise<T> {
      switch (method) {
        case 'getSlot':
          return 342_891_512 as T;
        case 'getEpochInfo':
          return {
            epoch: 794,
            slotIndex: 312_480,
            slotsInEpoch: 432_000,
            blockHeight: 321_904_211,
          } as T;
        case 'getVersion':
          return { 'solana-core': '4.2.2' } as T;
        case 'getRecentPerformanceSamples':
          return [
            { numTransactions: 214_500, samplePeriodSecs: 60 },
            { numTransactions: 208_200, samplePeriodSecs: 60 },
          ] as T;
        case 'getBalance':
          return { value: 41_349_982_500n } as T;
        case 'getAccountInfo':
          return {
            value: {
              owner: '11111111111111111111111111111111',
              executable: false,
              space: 0,
              rentEpoch: '18446744073709551615',
            },
          } as T;
        case 'getTokenAccountsByOwner': {
          const filter = params[1] as { programId?: string };
          if (filter?.programId === TOKEN_2022_PROGRAM_ID) {
            return {
              value: [
                {
                  pubkey: 'T22AcctPyusdDemo8V3fXzq9kLmP4rT7sN2yB6cQ5uH8j',
                  account: {
                    data: {
                      parsed: {
                        info: {
                          mint: '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
                          state: 'initialized',
                          isNative: false,
                          tokenAmount: {
                            amount: '420000000',
                            decimals: 6,
                            uiAmountString: '420',
                          },
                          extensions: [
                            { extension: 'transferHook' },
                            { extension: 'permanentDelegate' },
                            { extension: 'metadataPointer' },
                          ],
                        },
                      },
                    },
                  },
                },
              ],
            } as T;
          }
          return {
            value: [
              {
                pubkey: 'SplAcctUsdcDemo8V3fXzq9kLmP4rT7sN2yB6cQ5uH8j',
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
                        state: 'initialized',
                        isNative: false,
                        tokenAmount: {
                          amount: '1498750000',
                          decimals: 6,
                          uiAmountString: '1498.75',
                        },
                      },
                    },
                  },
                },
              },
              {
                pubkey: 'SplAcctJupDemo8V3fXzq9kLmP4rT7sN2yB6cQ5uH8j',
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
                        state: 'initialized',
                        isNative: false,
                        tokenAmount: {
                          amount: '945250000',
                          decimals: 6,
                          uiAmountString: '945.25',
                        },
                      },
                    },
                  },
                },
              },
              {
                pubkey: 'SplAcctMsolDemo8V3fXzq9kLmP4rT7sN2yB6cQ5uH8j',
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: 'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So',
                        state: 'initialized',
                        isNative: false,
                        tokenAmount: {
                          amount: '7415000000',
                          decimals: 9,
                          uiAmountString: '7.415',
                        },
                      },
                    },
                  },
                },
              },
              {
                pubkey: 'SplAcctBonkDemo8V3fXzq9kLmP4rT7sN2yB6cQ5uH8j',
                account: {
                  data: {
                    parsed: {
                      info: {
                        mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
                        state: 'initialized',
                        isNative: false,
                        tokenAmount: {
                          amount: '125000000000',
                          decimals: 5,
                          uiAmountString: '1250000',
                        },
                      },
                    },
                  },
                },
              },
            ],
          } as T;
        }
        case 'getSignaturesForAddress': {
          const cfg = (params[1] as { limit?: number } | undefined) ?? { limit: 15 };
          return signatureList.slice(0, cfg.limit ?? 15) as T;
        }
        case 'getTransaction': {
          const sig = String(params[0]);
          return (mockTransactions[sig] ?? null) as T;
        }
        default:
          return null as T;
      }
    },
  };
}

export async function findDemoTransaction(signatureStr: string, targetAddress = DEMO_ADDRESS) {
  const dashboard = await buildDemoDashboard(targetAddress, 15);
  const found = dashboard.transactions.find((tx) => tx.signature === signatureStr);
  if (!found) {
    throw new Error('Транзакция не найдена в Demo Snapshot');
  }
  return found;
}

export async function buildDemoDashboard(targetAddress = DEMO_ADDRESS, limit = 15): Promise<DashboardResponse> {
  const safeAddr = targetAddress.trim() || DEMO_ADDRESS;
  const executor = createDemoRpcExecutor(safeAddr);
  const dashboard = await buildDashboardFromExecutor(executor, {
    targetAddress: safeAddr,
    cluster: 'demo',
    clusterLabel: 'Demo Snapshot (Offline)',
    rpcUrl: 'demo://10week-snapshot',
    limit,
  });

  return {
    ...dashboard,
    network: {
      ...dashboard.network,
      isDemo: true,
    },
    warnings: [
      ...dashboard.warnings,
      'Активен Demo Snapshot (офлайн-режим 10week). Переключите кластер на Mainnet-Beta, Devnet или Localnet для живых запросов к Solana RPC.',
    ],
  };
}
