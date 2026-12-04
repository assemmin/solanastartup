import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, test } from 'node:test';
import { address, createClient, generateKeyPairSigner, lamports } from '@solana/kit';
import { surfpool } from '@solana/surfpool/kit';
import { getTransferSolInstruction } from '@solana-program/system';
import { MINTS, formatRoutePlan, formatTokenAmount, type JupiterQuoteResponse } from '../src/jupiter.js';
import { createWebServer } from '../src/server.js';

const client = await createClient().use(surfpool());

after(() => {
  client.surfnet.stop();
});

test('formats token atomic amounts and Jupiter route plans accurately', () => {
  assert.equal(formatTokenAmount('100000000', 9), '0.1');
  assert.equal(formatTokenAmount('15250000', 6), '15.25');

  const sampleQuote: JupiterQuoteResponse = {
    inputMint: 'So11111111111111111111111111111111111111112',
    inAmount: '100000000',
    outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    outAmount: '15000000',
    otherAmountThreshold: '14925000',
    swapMode: 'ExactIn',
    slippageBps: 50,
    priceImpactPct: '0.01',
    routePlan: [
      {
        percent: 70,
        swapInfo: {
          ammKey: 'amm1',
          label: 'Raydium CLMM',
          inputMint: 'So11111111111111111111111111111111111111112',
          outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          inAmount: '70000000',
          outAmount: '10500000',
        },
      },
      {
        percent: 30,
        swapInfo: {
          ammKey: 'amm2',
          label: 'Orca Whirlpool',
          inputMint: 'So11111111111111111111111111111111111111112',
          outputMint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
          inAmount: '30000000',
          outAmount: '4500000',
        },
      },
    ],
  };

  assert.equal(formatRoutePlan(sampleQuote), 'Raydium CLMM (70%) -> Orca Whirlpool (30%)');
});

test('executes SOL transfer on embedded Surfpool surfnet', async () => {
  const recipient = await generateKeyPairSigner();
  const amount = lamports(5_000_000n);

  await client.sendTransaction(
    getTransferSolInstruction({
      amount,
      destination: recipient.address,
      source: client.payer,
    }),
  );

  const { value: balance } = await client.rpc.getBalance(recipient.address).send();
  assert.equal(balance, amount);
});

test('serves web UI and wallet/faucet API endpoints', async () => {
  // Seed an offline SPL Mint account for USDC (82 bytes: decimals=6, isInitialized=true)
  const mintBytes = new Uint8Array(82);
  mintBytes[44] = 6;
  mintBytes[45] = 1;
  await client.cheatcodes
    .setAccount(address(MINTS.USDC.address), {
      data: Buffer.from(mintBytes).toString('hex'),
      lamports: 1_461_600n,
      owner: address('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
    })
    .send();

  const server = createWebServer(async () => ({
    client,
    networkLabel: 'Test Embedded Surfpool',
    stop: () => {},
  }));

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const port = (server.address() as AddressInfo).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /9weeksolana/);

    const walletRes = await fetch(`${baseUrl}/api/wallet`);
    assert.equal(walletRes.status, 200);
    const walletData = (await walletRes.json()) as { wallet: string; usdcBalance: string };
    assert.equal(walletData.wallet, client.payer.address);
    assert.equal(walletData.usdcBalance, '0');

    const faucetRes = await fetch(`${baseUrl}/api/faucet-usdc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usdcAmount: 100 }),
    });
    assert.equal(faucetRes.status, 200);
    const faucetData = (await faucetRes.json()) as { usdcBalance: string };
    assert.equal(faucetData.usdcBalance, '100');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
