import { Address } from '@ton/core';

export type TonNetwork = 'mainnet' | 'testnet';

export const TON_TESTNET_CHAIN_ID = '-3';
export const TON_MAINNET_CHAIN_ID = '-239';

export const PARTNERSHIP_TREASURY_MAINNET = 'UQD_VZD-zU7IQ4nLBDPssEzApiFbWpV6lSmkmybWxgzLFkEr';
export const PARTNERSHIP_TREASURY_TESTNET = 'kQD_VZD-zU7IQ4nLBDPssEzApiFbWpV6lSmkmybWxgzLFqdk';

function readEnv(key: string): string {
  const procVal = typeof process !== 'undefined' && process.env ? process.env[key] : undefined;
  let metaVal: any = undefined;
  try {
    // @ts-ignore
    if (typeof import.meta !== 'undefined' && import.meta && (import.meta as any).env) {
      // @ts-ignore
      metaVal = (import.meta as any).env[key];
    }
  } catch {}
  return String(procVal || metaVal || '').trim();
}

let hasWarnedInvalidTonNetwork = false;

/**
 * Resolves the active TON network from environment configuration.
 * Production defaults to TON Mainnet (-239); set VITE_TON_NETWORK=testnet or TON_NETWORK=testnet for staging.
 */
export function getActiveTonNetwork(): TonNetwork {
  const configured = (readEnv('VITE_TON_NETWORK') || readEnv('TON_NETWORK')).toLowerCase();
  if (!configured || configured === 'mainnet' || configured === TON_MAINNET_CHAIN_ID || configured === 'ton-mainnet') {
    return 'mainnet';
  }
  if (configured === 'testnet' || configured === TON_TESTNET_CHAIN_ID || configured === 'ton-testnet') {
    return 'testnet';
  }
  if (!hasWarnedInvalidTonNetwork) {
    hasWarnedInvalidTonNetwork = true;
    console.warn(
      `[TON Config] Ignoring unrecognized network env value; defaulting to "mainnet" (-239).`
    );
  }
  return 'mainnet';
}

export const TON_NETWORK_MODE: TonNetwork = getActiveTonNetwork();

export const MAINNET_ENDPOINT =
  readEnv('TON_MAINNET_ENDPOINT') ||
  readEnv('VITE_TON_MAINNET_ENDPOINT') ||
  'https://toncenter.com/api/v2/jsonRPC';

export const TESTNET_ENDPOINT =
  readEnv('TON_TESTNET_ENDPOINT') ||
  readEnv('VITE_TON_TESTNET_ENDPOINT') ||
  'https://testnet.toncenter.com/api/v2/jsonRPC';

export const MAINNET_COLLECTION_ADDRESS =
  readEnv('VITE_TON_MAINNET_COLLECTION_ADDRESS') ||
  readEnv('VITE_TON_MAINNET_COLLECTION') ||
  '';

export const MAINNET_MARKETPLACE_ADDRESS =
  readEnv('VITE_TON_MAINNET_MARKETPLACE_ADDRESS') ||
  readEnv('VITE_TON_MAINNET_MARKETPLACE') ||
  '';

export const MAINNET_TREASURY_ADDRESS =
  readEnv('VITE_TON_MAINNET_TREASURY') || PARTNERSHIP_TREASURY_MAINNET;

export const TESTNET_COLLECTION_ADDRESS =
  readEnv('VITE_TON_TESTNET_COLLECTION_ADDRESS') ||
  readEnv('VITE_TON_TESTNET_COLLECTION') ||
  'kQB3ncyBUTjZUA5EnFKR5_EnOMI9V1tTEAAPaiU71gc4Tp6n';

export const TESTNET_MARKETPLACE_ADDRESS =
  readEnv('VITE_TON_TESTNET_MARKETPLACE_ADDRESS') ||
  readEnv('VITE_TON_TESTNET_MARKETPLACE') ||
  '';

export const TESTNET_TREASURY_ADDRESS =
  readEnv('VITE_TON_TESTNET_TREASURY') || PARTNERSHIP_TREASURY_TESTNET;

export const TON_MAINNET_CONFIG = {
  network: 'TON Mainnet',
  networkId: 'mainnet' as TonNetwork,
  chainId: -239,
  chainIdStr: TON_MAINNET_CHAIN_ID,
  endpoint: MAINNET_ENDPOINT,
  treasuryAddress: MAINNET_TREASURY_ADDRESS,
  collectionAddress: MAINNET_COLLECTION_ADDRESS,
  marketplaceAddress: MAINNET_MARKETPLACE_ADDRESS,
  explorerUrl: 'https://tonviewer.com',
  scanUrl: 'https://tonscan.org',
} as const;

export const TON_TESTNET_CONFIG = {
  network: 'TON Testnet',
  networkId: 'testnet' as TonNetwork,
  chainId: -3,
  chainIdStr: TON_TESTNET_CHAIN_ID,
  endpoint: TESTNET_ENDPOINT,
  treasuryAddress: TESTNET_TREASURY_ADDRESS,
  collectionAddress: TESTNET_COLLECTION_ADDRESS,
  marketplaceAddress: TESTNET_MARKETPLACE_ADDRESS,
  faucetBotUrl: 'https://t.me/testgiver_ton_bot',
  faucetWebUrl: 'https://ton.org/faucet',
  explorerUrl: 'https://testnet.tonviewer.com',
  scanUrl: 'https://testnet.tonscan.org',
} as const;

export const ACTIVE_TON_CONFIG =
  TON_NETWORK_MODE === 'mainnet' ? TON_MAINNET_CONFIG : TON_TESTNET_CONFIG;

export function resolveTonNetwork(requestedNetwork?: string | number | null): TonNetwork {
  if (requestedNetwork === undefined || requestedNetwork === null || requestedNetwork === '') {
    return getActiveTonNetwork();
  }
  const normalized = String(requestedNetwork).trim().toLowerCase();
  if (normalized === 'mainnet' || normalized === '-239' || normalized === 'ton-mainnet') {
    return 'mainnet';
  }
  if (normalized === 'testnet' || normalized === '-3' || normalized === 'ton-testnet') {
    return 'testnet';
  }
  if (normalized.includes('test') || normalized.includes('-3')) {
    return 'testnet';
  }
  if (normalized.includes('main') || normalized.includes('-239')) {
    return 'mainnet';
  }
  // Graceful fallback for accidental transaction hashes, addresses, or shifted arguments
  return getActiveTonNetwork();
}

export function getTonConfig(network?: string | number | null) {
  const resolved = resolveTonNetwork(network);
  return resolved === 'mainnet' ? TON_MAINNET_CONFIG : TON_TESTNET_CONFIG;
}

export function assertTestnetMode(requestedNetwork?: string | number | null): 'testnet' {
  if (requestedNetwork === undefined || requestedNetwork === null || requestedNetwork === '') {
    return 'testnet';
  }
  const normalized = String(requestedNetwork).trim().toLowerCase();
  if (normalized === 'testnet' || normalized === '-3' || normalized === 'ton-testnet') {
    return 'testnet';
  }
  throw new Error(
    `Mainnet or unsupported TON network "${requestedNetwork}" is blocked in Testnet-only context.`
  );
}

export function isMainnetChainId(chain?: string | number | null): boolean {
  if (chain === undefined || chain === null) return false;
  const s = String(chain).trim().toLowerCase();
  return s === '-239' || s === 'mainnet' || s === 'ton-mainnet';
}

export function isTestnetChainId(chain?: string | number | null): boolean {
  if (chain === undefined || chain === null) return false;
  const s = String(chain).trim().toLowerCase();
  return s === '-3' || s === 'testnet' || s === 'ton-testnet';
}

export function rejectMainnetChain(chain?: string | number | null): void {
  if (isMainnetChainId(chain)) {
    throw new Error(
      'Network mismatch: Connected wallet is configured for TON Mainnet (-239), while this context requires TON Testnet (-3). Please switch your wallet to Testnet.'
    );
  }
}

export function verifyChainMatchesNetwork(
  chain?: string | number | null,
  expectedNetwork: TonNetwork = getActiveTonNetwork()
): void {
  if (chain === undefined || chain === null || chain === '') return;
  if (expectedNetwork === 'mainnet' && !isMainnetChainId(chain)) {
    throw new Error(
      `Network mismatch: Connected wallet chain (${chain}) is not TON Mainnet (-239). Please switch your wallet to TON Mainnet.`
    );
  }
  if (expectedNetwork === 'testnet' && !isTestnetChainId(chain)) {
    throw new Error(
      `Network mismatch: Connected wallet chain (${chain}) is not TON Testnet (-3). Please switch your wallet to TON Testnet.`
    );
  }
}

/**
 * Validates that a TON address is syntactically valid and compatible with the requested network.
 */
export function validateTonAddressForNetwork(
  address: string,
  network: TonNetwork = getActiveTonNetwork()
): boolean {
  if (!address || typeof address !== 'string') return false;
  const trimmed = address.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith('EQAA_MOCK_') || trimmed.startsWith('EQAA_PLATFORM_')) {
    return false;
  }

  if (network === 'testnet' && trimmed === PARTNERSHIP_TREASURY_MAINNET) {
    return false;
  }
  if (network === 'mainnet' && trimmed === PARTNERSHIP_TREASURY_TESTNET) {
    return false;
  }

  try {
    if (/^-?\d+:[0-9a-fA-F]{64}$/.test(trimmed)) {
      Address.parseRaw(trimmed);
      return true;
    }

    if (typeof (Address as any).isFriendly === 'function' && (Address as any).isFriendly(trimmed)) {
      const friendly = Address.parseFriendly(trimmed);
      if (network === 'testnet' && !friendly.isTestOnly) {
        return false;
      }
      if (network === 'mainnet' && friendly.isTestOnly) {
        return false;
      }
      return Boolean(friendly.address);
    }

    const parsed = Address.parse(trimmed);
    if (!parsed) return false;
    if (network === 'testnet' && (trimmed.startsWith('EQ') || trimmed.startsWith('UQ'))) {
      return false;
    }
    if (network === 'mainnet' && (trimmed.startsWith('kQ') || trimmed.startsWith('0Q'))) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function validateMainnetAddress(address: string): boolean {
  return validateTonAddressForNetwork(address, 'mainnet');
}

export function validateTestnetAddress(address: string): boolean {
  return validateTonAddressForNetwork(address, 'testnet');
}
