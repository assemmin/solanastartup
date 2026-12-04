import {
  MINTS,
  formatRoutePlan,
  formatTokenAmount,
  getJupiterQuote,
} from './jupiter.js';

/**
 * CLI tool to inspect live Jupiter DeFi quotes for SOL -> USDC.
 * Usage: npm run quote -- 0.25
 */
async function main() {
  const solArg = process.argv[2] ?? '0.1';
  const parsedSol = Number(solArg);
  if (!Number.isFinite(parsedSol) || parsedSol <= 0) {
    throw new Error(`Invalid SOL amount "${solArg}". Example: npm run quote -- 0.5`);
  }

  const amountLamports = BigInt(Math.round(parsedSol * 10 ** MINTS.SOL.decimals));

  console.log(`Fetching Jupiter quote for ${solArg} SOL -> USDC...`);
  const quote = await getJupiterQuote({
    inputMint: MINTS.SOL.address,
    outputMint: MINTS.USDC.address,
    amountAtomic: amountLamports,
    slippageBps: 50,
  });

  const outUsdc = formatTokenAmount(quote.outAmount, MINTS.USDC.decimals);
  const minUsdc = formatTokenAmount(quote.otherAmountThreshold, MINTS.USDC.decimals);

  console.log('--- Jupiter DeFi Quote ---');
  console.log(`Input:        ${solArg} SOL (${quote.inAmount} lamports)`);
  console.log(`Output:       ${outUsdc} USDC`);
  console.log(`Min received: ${minUsdc} USDC (slippage 0.50%)`);
  console.log(`Price impact: ${quote.priceImpactPct}%`);
  console.log(`DEX route:    ${formatRoutePlan(quote)}`);
}

main().catch((err) => {
  console.error('Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
