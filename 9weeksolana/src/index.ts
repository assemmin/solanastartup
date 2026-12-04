import { createDefiClient, fetchWalletBalances } from './client.js';
import {
  MINTS,
  buildJupiterSwapTransaction,
  formatRoutePlan,
  formatTokenAmount,
  getJupiterQuote,
} from './jupiter.js';

/**
 * Main 9weeksolana DeFi CLI demo:
 * 1. Connects to an embedded (or external) Surfpool mainnet fork via @solana/kit.
 * 2. Inspects the wallet's SOL balance and USDC token accounts via Solana RPC.
 * 3. Queries Jupiter Aggregator v1 for a live SOL -> USDC swap route.
 * 4. Builds the swap transaction and simulates it safely against the mainnet fork.
 */
async function main() {
  const { client, networkLabel, stop } = await createDefiClient();

  try {
    const wallet = client.payer.address;
    const balances = await fetchWalletBalances(client, wallet);

    console.log('=== 9weeksolana: DeFi на Solana ===');
    console.log('Network mode:', networkLabel);
    console.log('Wallet:      ', balances.wallet);
    console.log('SOL balance: ', balances.solBalance, 'SOL');
    console.log('USDC ATAs:   ', balances.usdcAccountCount);

    // Query live Jupiter route for 0.1 SOL -> USDC
    const swapSolLamports = 100_000_000n;
    console.log('\n[1/3] Querying Jupiter Aggregator for 0.1 SOL -> USDC...');
    const quote = await getJupiterQuote({
      inputMint: MINTS.SOL.address,
      outputMint: MINTS.USDC.address,
      amountAtomic: swapSolLamports,
      slippageBps: 50,
    });

    console.log(
      `Expected out: ${formatTokenAmount(quote.outAmount, MINTS.USDC.decimals)} USDC`,
    );
    console.log(`Price impact: ${quote.priceImpactPct}%`);
    console.log(`Route plan:   ${formatRoutePlan(quote)}`);

    // Build swap transaction via Jupiter
    console.log('\n[2/3] Building Jupiter swap transaction...');
    const swap = await buildJupiterSwapTransaction({
      quoteResponse: quote,
      userPublicKey: wallet,
      wrapAndUnwrapSol: true,
    });
    console.log(`Transaction payload size (base64 chars): ${swap.swapTransaction.length}`);
    console.log(`Last valid block height: ${swap.lastValidBlockHeight}`);

    // Simulate safely on Surfpool (without broadcasting to mainnet)
    console.log('\n[3/3] Simulating DeFi swap transaction on Surfpool...');
    type SimulateTxArg = Parameters<typeof client.rpc.simulateTransaction>[0];
    const simulation = await client.rpc
      .simulateTransaction(swap.swapTransaction as SimulateTxArg, {
        encoding: 'base64',
        replaceRecentBlockhash: true,
        sigVerify: false,
      })
      .send();

    if (simulation.value.err) {
      console.log('Simulation returned error:', JSON.stringify(simulation.value.err));
    } else {
      console.log('Simulation status: SUCCESS');
    }
    console.log('Units consumed:   ', simulation.value.unitsConsumed?.toString() ?? 'N/A');
  } finally {
    stop();
  }
}

main().catch((err) => {
  console.error('Fatal error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
