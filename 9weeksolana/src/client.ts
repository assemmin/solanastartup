import { homedir } from 'node:os';
import { join } from 'node:path';
import { address, createClient } from '@solana/kit';
import { signerFromFile } from '@solana/kit-plugin-signer';
import { surfpool } from '@solana/surfpool/kit';
import { MINTS, formatTokenAmount } from './jupiter.js';

export type DefiClientBundle = Awaited<ReturnType<typeof createDefiClient>>;

/**
 * Creates a @solana/kit client backed by either an external Surfpool node (RPC_URL)
 * or an in-process Surfpool mainnet fork.
 */
export async function createDefiClient() {
  const rpcUrl = process.env.RPC_URL;
  if (rpcUrl) {
    const keypairPath = join(homedir(), '.config/solana/id.json');
    const client = await createClient()
      .use(signerFromFile(keypairPath))
      .use(surfpool({ rpcUrl }));
    return {
      client,
      networkLabel: `Surfpool (${rpcUrl})`,
      stop: () => {},
    };
  }

  const remoteRpcUrl =
    process.env.MAINNET_RPC_URL ?? 'https://api.mainnet-beta.solana.com';
  const client = await createClient().use(
    surfpool({
      surfnet: {
        offline: false,
        remoteRpcUrl,
      },
    }),
  );

  return {
    client,
    networkLabel: `Embedded Surfpool (Mainnet Fork via ${remoteRpcUrl})`,
    stop: () => client.surfnet.stop(),
  };
}

/**
 * Reads SOL and USDC balances for the given wallet address.
 */
export async function fetchWalletBalances(
  client: DefiClientBundle['client'],
  walletAddress: string,
) {
  const owner = address(walletAddress);
  const [{ value: solLamports }, { value: usdcAccounts }] = await Promise.all([
    client.rpc.getBalance(owner).send(),
    client.rpc
      .getTokenAccountsByOwner(
        owner,
        { mint: address(MINTS.USDC.address) },
        { encoding: 'jsonParsed' },
      )
      .send(),
  ]);

  let usdcAtomic = 0n;
  for (const acc of usdcAccounts) {
    const data = acc.account.data as unknown as {
      parsed?: { info?: { tokenAmount?: { amount?: string } } };
    };
    const amt = data.parsed?.info?.tokenAmount?.amount;
    if (amt) {
      usdcAtomic += BigInt(amt);
    }
  }

  return {
    wallet: walletAddress,
    solBalance: formatTokenAmount(solLamports, MINTS.SOL.decimals),
    solLamports: solLamports.toString(),
    usdcBalance: formatTokenAmount(usdcAtomic, MINTS.USDC.decimals),
    usdcAtomic: usdcAtomic.toString(),
    usdcAccountCount: usdcAccounts.length,
  };
}
