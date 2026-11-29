/**
 * Jupiter Swap API v1 client helpers for quoting and building Solana DeFi swap transactions.
 */

export const MINTS = {
  SOL: {
    address: 'So11111111111111111111111111111111111111112',
    symbol: 'SOL',
    decimals: 9,
  },
  USDC: {
    address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    symbol: 'USDC',
    decimals: 6,
  },
} as const;

const JUPITER_LITE_API_BASE = 'https://lite-api.jup.ag/swap/v1';

export interface RoutePlanStep {
  swapInfo: {
    ammKey: string;
    label?: string;
    inputMint: string;
    outputMint: string;
    inAmount: string;
    outAmount: string;
    feeAmount?: string;
    feeMint?: string;
  };
  percent: number;
}

export interface JupiterQuoteResponse {
  inputMint: string;
  inAmount: string;
  outputMint: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  priceImpactPct: string;
  routePlan: RoutePlanStep[];
}

export interface JupiterSwapResponse {
  swapTransaction: string;
  lastValidBlockHeight: number;
  prioritizationFeeLamports?: number;
}

export interface QuoteParams {
  inputMint: string;
  outputMint: string;
  amountAtomic: bigint;
  slippageBps?: number;
}

/**
 * Fetches the best DeFi swap route and quote from Jupiter Aggregator.
 */
export async function getJupiterQuote({
  inputMint,
  outputMint,
  amountAtomic,
  slippageBps = 50,
}: QuoteParams): Promise<JupiterQuoteResponse> {
  if (amountAtomic <= 0n) {
    throw new Error('Swap amount must be positive.');
  }

  const url = new URL(`${JUPITER_LITE_API_BASE}/quote`);
  url.searchParams.set('inputMint', inputMint);
  url.searchParams.set('outputMint', outputMint);
  url.searchParams.set('amount', amountAtomic.toString());
  url.searchParams.set('slippageBps', String(slippageBps));

  const response = await fetch(url);
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Jupiter quote failed (${response.status}): ${body}`);
  }

  return (await response.json()) as JupiterQuoteResponse;
}

/**
 * Requests a serialized base64 swap transaction from Jupiter for the given user public key.
 */
export async function buildJupiterSwapTransaction(params: {
  quoteResponse: JupiterQuoteResponse;
  userPublicKey: string;
  wrapAndUnwrapSol?: boolean;
}): Promise<JupiterSwapResponse> {
  const response = await fetch(`${JUPITER_LITE_API_BASE}/swap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quoteResponse: params.quoteResponse,
      userPublicKey: params.userPublicKey,
      wrapAndUnwrapSol: params.wrapAndUnwrapSol ?? true,
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Jupiter swap build failed (${response.status}): ${body}`);
  }

  return (await response.json()) as JupiterSwapResponse;
}

/**
 * Formats atomic token units into a human-readable decimal string without float drift for integers.
 */
export function formatTokenAmount(atomicAmount: string | bigint, decimals: number): string {
  const raw = typeof atomicAmount === 'string' ? BigInt(atomicAmount) : atomicAmount;
  const factor = 10n ** BigInt(decimals);
  const whole = raw / factor;
  const frac = (raw % factor).toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac.length > 0 ? `${whole}.${frac}` : whole.toString();
}

/**
 * Formats Jupiter's routePlan into a readable list of DEX hops and split percentages.
 */
export function formatRoutePlan(quote: JupiterQuoteResponse): string {
  if (!quote.routePlan || quote.routePlan.length === 0) {
    return 'Direct / unknown route';
  }
  return quote.routePlan
    .map((step) => `${step.swapInfo.label ?? 'Unknown DEX'} (${step.percent}%)`)
    .join(' -> ');
}
