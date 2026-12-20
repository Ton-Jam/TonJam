import {
  collection,
  doc,
  setDoc,
  updateDoc,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { NFTItem, Listing } from '../types';
import {
  listNFTOnMarketplace,
  buyNFT as sendSplitBuyTransaction,
  buyNFTFromMarketplace,
  cancelNFTListing,
  monitorTransaction,
  getActiveTonNetwork,
  getActiveMarketplaceAddress,
  getTonConfig,
  validateTonAddress,
  verifyChainMatchesNetwork,
} from './tonService';
import { parseTonToNanotons } from '../lib/fees';
import { authFetch } from '../lib/apiClient';
import { TonConnectUI } from '@tonconnect/ui-react';

/**
 * Lists an NFT for sale in the marketplace on the active TON network (Mainnet -239 default).
 */
export const listNFT = async (
  tonConnectUI: TonConnectUI,
  nft: NFTItem,
  price: string
): Promise<string> => {
  if (!auth.currentUser) throw new Error('User must be authenticated');
  const activeNetwork = getActiveTonNetwork();
  const netConfig = getTonConfig(activeNetwork);

  if (!nft.contractAddress || !validateTonAddress(nft.contractAddress, activeNetwork)) {
    throw new Error(`Valid ${netConfig.network} (${netConfig.chainId}) NFT contract address is required to list`);
  }
  const priceNanotons = parseTonToNanotons(price);
  if (priceNanotons <= 0n) {
    throw new Error('Listing price must be greater than 0 Gram');
  }

  verifyChainMatchesNetwork(tonConnectUI?.account?.chain, activeNetwork);

  const marketplaceAddress = getActiveMarketplaceAddress(activeNetwork);
  const txHash = await listNFTOnMarketplace(
    tonConnectUI,
    nft.contractAddress,
    price,
    marketplaceAddress,
    activeNetwork
  );
  const sellerWallet = tonConnectUI?.account?.address || nft.owner || '';

  const listingRef = doc(collection(db, 'listings'));
  const listingId = listingRef.id;
  const nowIso = new Date().toISOString();

  const listing: Record<string, any> = {
    id: listingId,
    nftId: nft.id,
    nftAddress: nft.contractAddress,
    sellerId: auth.currentUser.uid,
    sellerWallet,
    price: String(price),
    status: 'active',
    network: activeNetwork,
    chainId: netConfig.chainId,
    txHash,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await setDoc(listingRef, listing);

  const nftRef = doc(db, 'nfts', nft.id);
  await updateDoc(nftRef, {
    listingType: 'fixed',
    price: String(price),
    listingId,
    updatedAt: nowIso,
  });

  return listingId;
};

/**
 * Purchases a listed NFT on the active TON network and settles atomically on the server
 * only after independent on-chain confirmation.
 */
export const buyNFT = async (
  tonConnectUI: TonConnectUI,
  listing: Listing,
  nft: NFTItem
): Promise<string> => {
  if (!auth.currentUser) throw new Error('User must be authenticated');
  if (!listing.nftId) throw new Error('NFT ID is missing in listing');
  if (listing.status && listing.status !== 'active') {
    throw new Error('Listing is no longer active or already sold.');
  }

  const activeNetwork = getActiveTonNetwork();
  const netConfig = getTonConfig(activeNetwork);
  const marketplaceAddress = getActiveMarketplaceAddress(activeNetwork);

  const buyerWallet = tonConnectUI?.account?.address || '';
  if (!buyerWallet || !validateTonAddress(buyerWallet, activeNetwork)) {
    throw new Error(`Valid ${netConfig.network} (${netConfig.chainId}) wallet address is required to purchase.`);
  }

  verifyChainMatchesNetwork(tonConnectUI?.account?.chain, activeNetwork);

  const sellerUid = listing.sellerId || nft.ownerId;
  if (sellerUid && sellerUid === auth.currentUser.uid) {
    throw new Error('You cannot purchase your own NFT listing.');
  }

  const priceNanotons = parseTonToNanotons(listing.price || nft.price || '0');
  if (priceNanotons <= 0n) {
    throw new Error('Invalid listing price.');
  }

  const sellerWallet = (listing as any).sellerWallet || nft.owner || '';

  let txHash: string;
  if (
    nft.contractAddress &&
    validateTonAddress(nft.contractAddress, activeNetwork) &&
    marketplaceAddress &&
    validateTonAddress(marketplaceAddress, activeNetwork) &&
    nft.contractAddress !== sellerWallet
  ) {
    txHash = await buyNFTFromMarketplace(
      tonConnectUI,
      nft.contractAddress,
      listing.price,
      marketplaceAddress,
      activeNetwork
    );
  } else {
    const royaltyBps = Math.round(Number(nft.royalty ?? 5) * 100);
    txHash = await sendSplitBuyTransaction(
      tonConnectUI,
      sellerWallet,
      listing.price,
      nft.title,
      nft.royaltySplits || [],
      (nft as any).creatorAddress,
      royaltyBps,
      activeNetwork
    );
  }

  const targetVerificationAddress =
    sellerWallet && validateTonAddress(sellerWallet, activeNetwork)
      ? sellerWallet
      : marketplaceAddress;

  const confirmed = await monitorTransaction(
    txHash,
    () => {},
    targetVerificationAddress,
    12,
    3000,
    { senderAddress: buyerWallet, network: activeNetwork }
  );

  if (!confirmed) {
    throw new Error(`${netConfig.network} payment could not be confirmed on-chain.`);
  }

  const settleRes = await authFetch('/api/marketplace/buy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      listingId: listing.id,
      nftId: listing.nftId,
      txHash,
      buyerWalletAddress: buyerWallet,
      network: activeNetwork,
      chainId: netConfig.chainId,
    }),
  });

  const settleData = await settleRes.json().catch(() => ({}));
  if (!settleRes.ok || !settleData?.settled) {
    throw new Error(
      settleData?.error || settleData?.message || 'Marketplace settlement verification pending or failed.'
    );
  }

  return settleData.txHash || txHash;
};

/**
 * Cancels an active listing
 */
export const cancelListing = async (
  tonConnectUI: TonConnectUI,
  listing: Listing,
  nft: NFTItem
): Promise<boolean> => {
  if (!auth.currentUser) throw new Error('User must be authenticated');
  if (auth.currentUser.uid !== listing.sellerId) {
    throw new Error('Only the seller can cancel the listing');
  }

  const activeNetwork = getActiveTonNetwork();
  const marketplaceAddress = getActiveMarketplaceAddress(activeNetwork);
  verifyChainMatchesNetwork(tonConnectUI?.account?.chain, activeNetwork);

  if (nft.contractAddress && validateTonAddress(nft.contractAddress, activeNetwork)) {
    await cancelNFTListing(tonConnectUI, nft.contractAddress, marketplaceAddress, activeNetwork);
  }

  const nowIso = new Date().toISOString();
  const listingRef = doc(db, 'listings', listing.id);
  await updateDoc(listingRef, {
    status: 'cancelled',
    updatedAt: nowIso,
  });

  const nftRef = doc(db, 'nfts', listing.nftId);
  await updateDoc(nftRef, {
    listingType: null,
    listingId: null,
    updatedAt: nowIso,
  });

  return true;
};

/**
 * Fetches active listings for an NFT
 */
export const getActiveListingForNFT = async (nftId: string): Promise<Listing | null> => {
  const listingsRef = collection(db, 'listings');
  const q = query(
    listingsRef,
    where('nftId', '==', nftId),
    where('status', '==', 'active')
  );

  const querySnapshot = await getDocs(q);
  if (querySnapshot.empty) return null;

  return querySnapshot.docs[0].data() as Listing;
};

/**
 * Fetches all active listings
 */
export const getAllActiveListings = async (): Promise<Listing[]> => {
  const listingsRef = collection(db, 'listings');
  const q = query(listingsRef, where('status', '==', 'active'));

  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map((d) => d.data() as Listing);
};
