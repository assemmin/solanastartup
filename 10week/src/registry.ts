import type { ClusterConfig, ClusterId, ProgramCategory } from './types.js';

export const SPL_TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

export interface KnownProgramInfo {
  name: string;
  category: ProgramCategory;
}

export const KNOWN_PROGRAMS: Record<string, KnownProgramInfo> = {
  '11111111111111111111111111111111': { name: 'System Program', category: 'Core' },
  'ComputeBudget111111111111111111111111111111': { name: 'Compute Budget', category: 'Core' },
  'AddressLookupTab1e1111111111111111111111111': { name: 'Address Lookup Table', category: 'Core' },
  'BPFLoaderUpgradeab1e11111111111111111111111': { name: 'BPF Loader Upgradeable', category: 'Core' },
  'Config1111111111111111111111111111111111111': { name: 'Config Program', category: 'Core' },
  'Ed25519SigVerify111111111111111111111111111': { name: 'Ed25519 SigVerify', category: 'Core' },
  'KeccakSecp256k11111111111111111111111111111': { name: 'Secp256k1 SigVerify', category: 'Core' },
  [SPL_TOKEN_PROGRAM_ID]: { name: 'SPL Token', category: 'Token' },
  [TOKEN_2022_PROGRAM_ID]: { name: 'Token-2022', category: 'Token' },
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL': { name: 'Associated Token Account', category: 'Token' },
  'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr': { name: 'SPL Memo v2', category: 'Core' },
  'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo': { name: 'SPL Memo v1', category: 'Core' },
  'Stake11111111111111111111111111111111111111': { name: 'Stake Program', category: 'Staking' },
  'Vote111111111111111111111111111111111111111': { name: 'Vote Program', category: 'Staking' },
  'MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD': { name: 'Marinade Finance', category: 'Staking' },
  'Jito4APyf642JPZPx3hGc6WWJ8zPKtRbRs4P815Awbb': { name: 'Jito Tip Distribution', category: 'Staking' },
  'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4': { name: 'Jupiter v6 Aggregator', category: 'DeFi' },
  'JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB': { name: 'Jupiter v4', category: 'DeFi' },
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8': { name: 'Raydium AMM v4', category: 'DeFi' },
  'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK': { name: 'Raydium CLMM', category: 'DeFi' },
  'CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C': { name: 'Raydium CPMM', category: 'DeFi' },
  'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc': { name: 'Orca Whirlpool', category: 'DeFi' },
  'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo': { name: 'Meteora DLMM', category: 'DeFi' },
  'KLend2g3cP87fffoy8q1mQqGKjrxjC8boSyAYavgmjD': { name: 'Kamino Lending', category: 'DeFi' },
  'MFv2hWf31Z9kbCa1snEPYctwafyhdvnV7FZnsebVacA': { name: 'Marginfi v2', category: 'DeFi' },
  'PhoeNiXZ8ByJGLkxNfZRnkUfjvmuYqLR89jjFHGqdXY': { name: 'Phoenix DEX', category: 'DeFi' },
  'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s': { name: 'Metaplex Metadata', category: 'NFT / Meta' },
  'BGUMAp9Gq7iTEuizy4pqaxsTyUCBK68MDfK752saRPUY': { name: 'Bubblegum cNFT', category: 'NFT / Meta' },
  '7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr': { name: 'Guestbook Program (9week)', category: 'Custom' },
};

export interface KnownTokenInfo {
  symbol: string;
  name: string;
}

export const KNOWN_TOKENS: Record<string, KnownTokenInfo> = {
  'So11111111111111111111111111111111111111112': { symbol: 'wSOL', name: 'Wrapped SOL' },
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v': { symbol: 'USDC', name: 'USD Coin' },
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB': { symbol: 'USDT', name: 'Tether USD' },
  'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN': { symbol: 'JUP', name: 'Jupiter' },
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn': { symbol: 'JitoSOL', name: 'Jito Staked SOL' },
  'mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So': { symbol: 'mSOL', name: 'Marinade Staked SOL' },
  'bSo13r4TkiE4KumL71LsHTPpL2euBYLFx6h9HP3piy1': { symbol: 'bSOL', name: 'BlazeStake Staked SOL' },
  'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263': { symbol: 'BONK', name: 'Bonk' },
  'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm': { symbol: 'WIF', name: 'dogwifhat' },
  'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3': { symbol: 'PYTH', name: 'Pyth Network' },
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': { symbol: 'RAY', name: 'Raydium' },
  'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE': { symbol: 'ORCA', name: 'Orca' },
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo': { symbol: 'PYUSD', name: 'PayPal USD (Token-2022)' },
  '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU': { symbol: 'USDC (Devnet)', name: 'USD Coin Devnet' },
  'Gh9ZwEmdLJ8DscKNTkTqPbNwLNNBjuSzaG9Vp2KGtKJr': { symbol: 'USDC-Dev', name: 'SPL Devnet USDC' },
};

export const CLUSTERS: Record<ClusterId, ClusterConfig> = {
  'mainnet-beta': {
    id: 'mainnet-beta',
    label: 'Mainnet-Beta',
    rpcUrl: process.env.SOLANA_MAINNET_RPC_URL ?? 'https://api.mainnet-beta.solana.com',
    explorerCluster: '',
  },
  devnet: {
    id: 'devnet',
    label: 'Devnet',
    rpcUrl: process.env.SOLANA_DEVNET_RPC_URL ?? 'https://api.devnet.solana.com',
    explorerCluster: '?cluster=devnet',
  },
  testnet: {
    id: 'testnet',
    label: 'Testnet',
    rpcUrl: process.env.SOLANA_TESTNET_RPC_URL ?? 'https://api.testnet.solana.com',
    explorerCluster: '?cluster=testnet',
  },
  localnet: {
    id: 'localnet',
    label: 'Localnet / Surfpool',
    rpcUrl: process.env.SOLANA_LOCAL_RPC_URL ?? 'http://127.0.0.1:8899',
    explorerCluster: '?cluster=custom&customUrl=http%3A%2F%2F127.0.0.1%3A8899',
  },
  custom: {
    id: 'custom',
    label: 'Custom RPC',
    rpcUrl: '',
    explorerCluster: '',
  },
  demo: {
    id: 'demo',
    label: 'Demo Snapshot (Offline)',
    rpcUrl: 'demo://10week-snapshot',
    explorerCluster: '',
  },
};

export interface PresetAddress {
  label: string;
  address: string;
  cluster: ClusterId;
  hint: string;
}

export const PRESET_ADDRESSES: PresetAddress[] = [
  {
    label: 'Demo Snapshot (10week)',
    address: '2uBQvrLFEctvFX5Qrsqnqif7KT1eS8aYB5vAWJdJSPdw',
    cluster: 'demo',
    hint: 'Офлайн-снимок с v1/v0/legacy tx, SPL + Token-2022 и активностью DeFi-программ',
  },
  {
    label: 'Jupiter v6 Program',
    address: 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4',
    cluster: 'mainnet-beta',
    hint: 'Живой Mainnet-адрес программы агрегатора Jupiter v6',
  },
  {
    label: 'Solana Foundation',
    address: 'GK2zqSsXLA2qnV3tzpJ42F4V21d6b83fS7697x5vA5gJ',
    cluster: 'mainnet-beta',
    hint: 'Крупный кошелёк с балансом SOL и токен-аккаунтами (Mainnet)',
  },
  {
    label: 'Guestbook Program (9week)',
    address: '7Z3wMfbRZUWBhvfhGcF25BQfAvNpmEpqqjbCTesVzRCr',
    cluster: 'devnet',
    hint: 'Devnet-программа из предыдущего задания (9week)',
  },
  {
    label: 'Devnet Faucet / Treasury',
    address: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU',
    cluster: 'devnet',
    hint: 'USDC Mint аккаунт в сети Devnet',
  },
];

export function shortenAddress(addr: string, head = 4, tail = 4): string {
  if (!addr || addr.length <= head + tail + 3) return addr;
  return `${addr.slice(0, head)}...${addr.slice(-tail)}`;
}

export function resolveProgramInfo(programId: string): KnownProgramInfo {
  return (
    KNOWN_PROGRAMS[programId] ?? {
      name: `Program ${shortenAddress(programId)}`,
      category: 'Custom',
    }
  );
}

export function resolveTokenInfo(mint: string): KnownTokenInfo {
  return (
    KNOWN_TOKENS[mint] ?? {
      symbol: shortenAddress(mint, 4, 3),
      name: `Token ${shortenAddress(mint, 4, 4)}`,
    }
  );
}
