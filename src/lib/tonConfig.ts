import { Address } from '@ton/core';

export type TonNetwork = 'testnet';

export const TON_TESTNET_CHAIN_ID = '-3';
export const TON_MAINNET_CHAIN_ID = '-239';

export const PARTNERSHIP_TREASURY_MAINNET = 'UQD_VZD-zU7IQ4nLBDPssEzApiFbWpV6lSmkmybWxgzLFkEr';
export const PARTNERSHIP_TREASURY_TESTNET = 'kQD_VZD-zU7IQ4nLBDPssEzApiFbWpV6lSmkmybWxgzLFqdk';

function readEnv(key: string): string {
  const procVal = typeof process !== 'undefined' ? process.env?.[key] : undefined;
  const metaVal =
    typeof import.meta !== 'undefined' ? (import.meta as any).env?.[key] : undefined;
  return String(procVal || metaVal || '').trim();
}

/**
 * Resolves TON network strictly to Testnet (-3).
 * Throws immediately if environment explicitly tries to configure Mainnet (-239 / mainnet).
 */
export function getActiveTonNetwork(): TonNetwork {
  const configured = (readEnv('VITE_TON_NETWORK') || readEnv('TON_NETWORK')).toLowerCase();
  if (configured === 'mainnet' || configured === TON_MAINNET_CHAIN_ID) {
    throw new Error(
      'Mainnet configuration detected, but TonJam is locked to TON Testnet (-3) exclusively.'
    );
  }
  return 'testnet';
}

export const TON_NETWORK_MODE: TonNetwork = 'testnet';

export const TESTNET_ENDPOINT =
  readEnv('TON_TESTNET_ENDPOINT') || 'https://testnet.toncenter.com/api/v2/jsonRPC';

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

export const TON_TESTNET_CONFIG = {
  network: 'TON Testnet',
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

export function assertTestnetMode(requestedNetwork?: string | number | null): 'testnet' {
  if (requestedNetwork === undefined || requestedNetwork === null || requestedNetwork === '') {
    return 'testnet';
  }
  const normalized = String(requestedNetwork).trim().toLowerCase();
  if (normalized === 'testnet' || normalized === '-3' || normalized === 'ton-testnet') {
    return 'testnet';
  }
  throw new Error(
    `Mainnet or unsupported TON network "${requestedNetwork}" is blocked. TonJam operates exclusively on TON Testnet (-3).`
  );
}

export function isMainnetChainId(chain?: string | number | null): boolean {
  if (chain === undefined || chain === null) return false;
  const s = String(chain).trim().toLowerCase();
  return s === '-239' || s === 'mainnet' || s === 'ton-mainnet';
}

export function rejectMainnetChain(chain?: string | number | null): void {
  if (isMainnetChainId(chain)) {
    throw new Error(
      'Network mismatch: Connected wallet is configured for TON Mainnet (-239), but TonJam operates exclusively on TON Testnet (-3). Please switch your wallet to Testnet.'
    );
  }
}

/**
 * Validates that a TON address is syntactically valid and compatible with Testnet (-3).
 * Rejects known Mainnet treasury addresses and user-friendly Mainnet-only (non-testOnly) EQ/UQ strings.
 */
export function validateTestnetAddress(address: string): boolean {
  if (!address || typeof address !== 'string') return false;
  const trimmed = address.trim();
  if (!trimmed) return false;

  // Never allow Mainnet treasury or explicit placeholders
  if (
    trimmed === PARTNERSHIP_TREASURY_MAINNET ||
    trimmed.startsWith('EQAA_MOCK_') ||
    trimmed.startsWith('EQAA_PLATFORM_')
  ) {
    return false;
  }

  try {
    // Raw workchain:hash format (e.g. 0:1111... or -1:abcd...) is network-agnostic valid address
    if (/^-?\d+:[0-9a-fA-F]{64}$/.test(trimmed)) {
      Address.parseRaw(trimmed);
      return true;
    }

    // Friendly format check: prefer parseFriendly when available in @ton/core
    if (typeof (Address as any).isFriendly === 'function' && (Address as any).isFriendly(trimmed)) {
      const friendly = Address.parseFriendly(trimmed);
      // Reject Mainnet-flagged EQ/UQ user-friendly addresses on Testnet
      if (!friendly.isTestOnly) {
        return false;
      }
      return Boolean(friendly.address);
    }

    // Fallback for test mocks where only Address.parse is mocked
    const parsed = Address.parse(trimmed);
    if (!parsed) return false;
    // Reject obvious mainnet EQ/UQ prefixes when kQ/0Q or raw is required
    if (trimmed.startsWith('EQ') || trimmed.startsWith('UQ')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}
