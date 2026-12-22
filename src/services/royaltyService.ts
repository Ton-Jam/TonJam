import { Track, NFTItem, Transaction, RoyaltySplit } from '../types';
import { db, handleFirestoreError, OperationType, auth } from '../lib/firebase';
import { doc, collection, serverTimestamp, increment, writeBatch } from 'firebase/firestore';
import {
  PLATFORM_FEE_PERCENTAGE,
  DEFAULT_CREATOR_ROYALTY_BPS,
  parseTonToNanotons,
  calculateSecondarySaleBreakdown,
  nanotonsToTonNumber,
} from '../lib/fees';
import { getActiveTonNetwork, getTonConfig } from '../lib/tonConfig';

/**
 * Royalty Service
 *
 * Handles calculation and ledger distribution of primary and secondary royalties
 * using TonJam's standardized 5% (500 bps) platform fee.
 */

export { PLATFORM_FEE_PERCENTAGE };

export function calculatePlatformFee(amount: number): number {
  return Number((amount * PLATFORM_FEE_PERCENTAGE).toFixed(9));
}

export function calculateArtistRoyalty(amount: number, royaltyBps: number): number {
  return Number(((amount * royaltyBps) / 10000).toFixed(9));
}

export interface DistributionResult {
  platformFee: number;
  artistShare: number;
  collaboratorShares: { address: string; amount: number; label?: string; userId?: string }[];
  totalDistributed: number;
}

/**
 * Calculates royalty distribution for a given transaction amount and royalty splits.
 */
export function calculateRoyaltyDistribution(
  amount: number,
  royaltySplits: RoyaltySplit[] = []
): DistributionResult {
  const platformFee = amount * PLATFORM_FEE_PERCENTAGE;
  const distributableAmount = amount - platformFee;

  if (!royaltySplits || royaltySplits.length === 0) {
    return {
      platformFee,
      artistShare: distributableAmount,
      collaboratorShares: [],
      totalDistributed: amount,
    };
  }

  const collaboratorShares = royaltySplits.map((split) => ({
    address: split.address,
    amount: distributableAmount * split.percentage,
    label: split.label,
  }));

  const totalCollaboratorShare = collaboratorShares.reduce((sum, split) => sum + split.amount, 0);
  const artistShare = Math.max(0, distributableAmount - totalCollaboratorShare);

  return {
    platformFee,
    artistShare,
    collaboratorShares,
    totalDistributed: amount,
  };
}

/**
 * Distributes royalties for a transaction using a writeBatch for atomicity.
 */
export async function distributeRoyalties(
  amount: number,
  artistId: string,
  royaltySplits: RoyaltySplit[],
  type: Transaction['type'],
  metadata: Partial<Transaction> = {}
): Promise<void> {
  const distribution = calculateRoyaltyDistribution(amount, royaltySplits);

  try {
    const batch = writeBatch(db);

    const royaltyRef = doc(db, 'royalties', artistId);
    batch.set(
      royaltyRef,
      {
        artistId,
        totalEarned: increment(distribution.artistShare),
        pendingWithdrawal: increment(distribution.artistShare),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    distribution.collaboratorShares.forEach((share) => {
      const collabId = share.userId || share.address;
      if (collabId && share.amount > 0) {
        const collabRef = doc(db, 'royalties', collabId);
        batch.set(
          collabRef,
          {
            artistId: collabId,
            totalEarned: increment(share.amount),
            pendingWithdrawal: increment(share.amount),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    });

    const txRef = doc(collection(db, 'transactions'));
    const participants = [artistId, auth.currentUser?.uid].filter(Boolean) as string[];
    const activeNetwork = getActiveTonNetwork();
    const activeChainId = getTonConfig(activeNetwork).chainId;
    const txData = {
      type,
      amount,
      userId: auth.currentUser?.uid || 'system',
      platformFee: distribution.platformFee,
      artistShare: distribution.artistShare,
      timestamp: new Date().toISOString(),
      serverTimestamp: serverTimestamp(),
      status: 'confirmed',
      network: activeNetwork,
      chainId: activeChainId,
      participants,
      ...metadata,
    };
    batch.set(txRef, txData);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'royalties');
  }
}

/**
 * Distributes NFT resale royalties using exact nanoton integer math.
 * Platform Fee: 5% (500 bps)
 * Creator Royalty: configurable 0-15% (default 5%)
 * Seller Proceeds: remaining balance
 */
export async function distributeNFTRoyaltiesWithSeller(
  amount: number,
  artistId: string,
  sellerId: string,
  royaltySplits: RoyaltySplit[],
  metadata: Partial<Transaction> = {},
  royaltyBps: number = DEFAULT_CREATOR_ROYALTY_BPS
): Promise<void> {
  const grossNanotons = parseTonToNanotons(amount);
  const breakdown = calculateSecondarySaleBreakdown(grossNanotons, royaltyBps);
  const platformFee = nanotonsToTonNumber(breakdown.platformFeeNanotons);
  const totalRoyaltyCommission = nanotonsToTonNumber(breakdown.creatorRoyaltyNanotons);
  const sellerProceeds = nanotonsToTonNumber(breakdown.sellerProceedsNanotons);

  try {
    const batch = writeBatch(db);

    if (!royaltySplits || royaltySplits.length === 0) {
      if (artistId && totalRoyaltyCommission > 0) {
        const artistRef = doc(db, 'royalties', artistId);
        batch.set(
          artistRef,
          {
            artistId,
            totalEarned: increment(totalRoyaltyCommission),
            pendingWithdrawal: increment(totalRoyaltyCommission),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } else {
      const collaboratorShares = royaltySplits.map((split) => ({
        address: split.address,
        amount: totalRoyaltyCommission * split.percentage,
        label: split.label,
      }));

      const totalCollabShare = collaboratorShares.reduce((sum, split) => sum + split.amount, 0);
      const artistShare = Math.max(0, totalRoyaltyCommission - totalCollabShare);

      if (artistId && artistShare > 0) {
        const artistRef = doc(db, 'royalties', artistId);
        batch.set(
          artistRef,
          {
            artistId,
            totalEarned: increment(artistShare),
            pendingWithdrawal: increment(artistShare),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }

      collaboratorShares.forEach((share) => {
        const collabId = share.address;
        if (collabId && share.amount > 0) {
          const collabRef = doc(db, 'royalties', collabId);
          batch.set(
            collabRef,
            {
              artistId: collabId,
              totalEarned: increment(share.amount),
              pendingWithdrawal: increment(share.amount),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      });
    }

    if (sellerId && sellerProceeds > 0) {
      const sellerRef = doc(db, 'royalties', sellerId);
      batch.set(
        sellerRef,
        {
          artistId: sellerId,
          totalEarned: increment(sellerProceeds),
          pendingWithdrawal: increment(sellerProceeds),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    const txRef = doc(collection(db, 'transactions'));
    const participants = [artistId, sellerId, auth.currentUser?.uid].filter(Boolean) as string[];
    const activeNetwork = getActiveTonNetwork();
    const activeChainId = getTonConfig(activeNetwork).chainId;
    const txData = {
      type: 'nft_sale',
      amount,
      userId: auth.currentUser?.uid || 'system',
      platformFee,
      artistShare: totalRoyaltyCommission,
      sellerProceeds,
      timestamp: new Date().toISOString(),
      serverTimestamp: serverTimestamp(),
      status: 'confirmed',
      network: activeNetwork,
      chainId: activeChainId,
      participants,
      ...metadata,
    };
    batch.set(txRef, txData);

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'royalties');
  }
}

/**
 * Process a stream royalty (micro-payment)
 */
export async function processStreamRoyalty(track: Track) {
  const STREAM_PAYMENT = 0.001; // 0.001 GRAM per stream
  await distributeRoyalties(
    STREAM_PAYMENT,
    track.artistId,
    track.royaltySplits || [],
    'stream',
    { trackId: track.id, trackTitle: track.title }
  );
}

/**
 * Process an NFT sale royalty
 */
export async function processNFTSaleRoyalty(
  nft: NFTItem,
  salePrice: number,
  sellerId?: string,
  txMetadata: Partial<Transaction> = {}
) {
  const actualSellerId = sellerId || nft.ownerId || nft.owner || nft.creator || 'system_seller';
  const royaltyBps = Math.round(Number(nft.royalty ?? 5) * 100);
  await distributeNFTRoyaltiesWithSeller(
    salePrice,
    nft.artistId || nft.creator,
    actualSellerId,
    nft.royaltySplits || [],
    { nftId: nft.id, trackId: nft.trackId, ...txMetadata },
    royaltyBps
  );
}
