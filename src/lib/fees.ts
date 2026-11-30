export const PLATFORM_FEE_BPS = 500; // 5% standardized platform fee
export const PLATFORM_FEE_PERCENTAGE = 0.05;
export const DEFAULT_CREATOR_ROYALTY_BPS = 500; // 5% default creator resale royalty
export const MAX_CREATOR_ROYALTY_BPS = 1500; // 15% cap
export const BPS_DENOMINATOR = 10000n;
export const NANOTONS_PER_TON = 1_000_000_000n;

export interface NanotonSaleBreakdown {
  grossNanotons: bigint;
  platformFeeNanotons: bigint;
  creatorRoyaltyNanotons: bigint;
  sellerProceedsNanotons: bigint;
  royaltyBps: number;
  platformFeeBps: number;
}

export interface TonSaleBreakdown {
  priceTon: number;
  platformFeeTon: number;
  creatorRoyaltyTon: number;
  sellerProceedsTon: number;
  royaltyBps: number;
  platformFeeBps: number;
}

export function clampRoyaltyBps(royaltyBps?: number | null): number {
  if (typeof royaltyBps !== 'number' || !Number.isFinite(royaltyBps)) {
    return DEFAULT_CREATOR_ROYALTY_BPS;
  }
  return Math.max(0, Math.min(MAX_CREATOR_ROYALTY_BPS, Math.round(royaltyBps)));
}

/**
 * Converts a TON numeric value or string (e.g., "1.25", "2.5 TON") into exact nanotons BigInt.
 */
export function parseTonToNanotons(value: string | number | bigint): bigint {
  if (typeof value === 'bigint') {
    if (value < 0n) throw new Error('TON amount cannot be negative');
    return value;
  }

  const cleaned = String(value ?? '')
    .replace(/[^\d.]/g, '')
    .trim();

  if (!cleaned) {
    throw new Error('Invalid TON amount');
  }

  const parts = cleaned.split('.');
  if (parts.length > 2) {
    throw new Error('Invalid TON decimal format');
  }

  const wholePart = parts[0] || '0';
  const fracPart = (parts[1] || '').padEnd(9, '0').slice(0, 9);

  if (!/^\d+$/.test(wholePart) || !/^\d{9}$/.test(fracPart)) {
    throw new Error('Invalid TON numeric format');
  }

  return BigInt(wholePart) * NANOTONS_PER_TON + BigInt(fracPart);
}

export function nanotonsToTonNumber(nanotons: bigint): number {
  return Number(nanotons) / 1e9;
}

/**
 * Primary sale breakdown:
 * Buyer pays grossNanotons = 100%
 * Platform fee = 5% (500 bps)
 * Artist / Royalty splits pool = remaining 95%
 */
export function calculatePrimarySaleBreakdown(grossNanotons: bigint): NanotonSaleBreakdown {
  if (grossNanotons <= 0n) {
    throw new Error('Sale amount must be greater than zero');
  }
  const platformFeeNanotons = (grossNanotons * BigInt(PLATFORM_FEE_BPS)) / BPS_DENOMINATOR;
  const sellerProceedsNanotons = grossNanotons - platformFeeNanotons;
  return {
    grossNanotons,
    platformFeeNanotons,
    creatorRoyaltyNanotons: 0n,
    sellerProceedsNanotons,
    royaltyBps: 0,
    platformFeeBps: PLATFORM_FEE_BPS,
  };
}

/**
 * Secondary marketplace & auction settlement breakdown:
 * Buyer pays grossNanotons = price
 * Platform fee = 5% (500 bps)
 * Creator royalty = 0-15% (clamped royaltyBps)
 * Seller proceeds = grossNanotons - platformFeeNanotons - creatorRoyaltyNanotons
 * Sum invariant: platformFee + creatorRoyalty + sellerProceeds === grossNanotons
 */
export function calculateSecondarySaleBreakdown(
  grossNanotons: bigint,
  royaltyBps?: number | null
): NanotonSaleBreakdown {
  if (grossNanotons <= 0n) {
    throw new Error('Sale amount must be greater than zero');
  }
  const safeRoyaltyBps = clampRoyaltyBps(royaltyBps);
  const platformFeeNanotons = (grossNanotons * BigInt(PLATFORM_FEE_BPS)) / BPS_DENOMINATOR;
  const creatorRoyaltyNanotons = (grossNanotons * BigInt(safeRoyaltyBps)) / BPS_DENOMINATOR;
  const sellerProceedsNanotons =
    grossNanotons - platformFeeNanotons - creatorRoyaltyNanotons;

  return {
    grossNanotons,
    platformFeeNanotons,
    creatorRoyaltyNanotons,
    sellerProceedsNanotons,
    royaltyBps: safeRoyaltyBps,
    platformFeeBps: PLATFORM_FEE_BPS,
  };
}

export function calculateAuctionSettlementBreakdown(
  winningBidNanotons: bigint,
  royaltyBps?: number | null
): NanotonSaleBreakdown {
  return calculateSecondarySaleBreakdown(winningBidNanotons, royaltyBps);
}

export function calculateDisplaySaleBreakdown(
  priceTon: number | string,
  royaltyPercent?: number | null
): TonSaleBreakdown {
  const gross = parseTonToNanotons(priceTon);
  const bps =
    typeof royaltyPercent === 'number' && Number.isFinite(royaltyPercent)
      ? clampRoyaltyBps(royaltyPercent * 100)
      : DEFAULT_CREATOR_ROYALTY_BPS;
  const result = calculateSecondarySaleBreakdown(gross, bps);

  return {
    priceTon: nanotonsToTonNumber(result.grossNanotons),
    platformFeeTon: nanotonsToTonNumber(result.platformFeeNanotons),
    creatorRoyaltyTon: nanotonsToTonNumber(result.creatorRoyaltyNanotons),
    sellerProceedsTon: nanotonsToTonNumber(result.sellerProceedsNanotons),
    royaltyBps: result.royaltyBps,
    platformFeeBps: result.platformFeeBps,
  };
}
