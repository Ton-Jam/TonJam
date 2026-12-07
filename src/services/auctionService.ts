import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { NFTItem } from '../types';
import { authFetch } from '../lib/apiClient';

export const resolveEndedAuctions = async () => {
  try {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return;
    }

    const currentUser = auth.currentUser;
    if (!currentUser) return;

    let isAdmin = false;
    try {
      const adminDoc = await getDoc(doc(db, 'admins', currentUser.uid));
      isAdmin = adminDoc.exists();
    } catch (adminErr: any) {
      const msg = adminErr?.message || String(adminErr);
      if (msg.includes('offline') || adminErr?.code === 'unavailable') {
        return;
      }
      isAdmin = false;
    }

    const nftsRef = collection(db, 'nfts');
    const q = query(nftsRef, where('listingType', '==', 'auction'));
    const snapshot = await getDocs(q);
    if (snapshot.empty) return;

    const nowMs = Date.now();
    for (const docSnapshot of snapshot.docs) {
      const nft = { id: docSnapshot.id, ...docSnapshot.data() } as NFTItem;
      const isParticipant =
        isAdmin ||
        nft.ownerId === currentUser.uid ||
        nft.owner === currentUser.uid ||
        nft.artistId === currentUser.uid ||
        (nft as any).highestBidderId === currentUser.uid;

      if (!isParticipant) continue;

      if (nft.auctionEndTime && new Date(nft.auctionEndTime).getTime() <= nowMs) {
        try {
          const response = await authFetch('/api/auctions/resolve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nftId: nft.id }),
          });
          if (response.ok && typeof window !== 'undefined') {
            const settledData = await response.json().catch(() => null);
            if (settledData?.outcome === 'settled' || settledData?.outcome === 'returned_to_seller') {
              window.dispatchEvent(
                new CustomEvent('tonjam:auction-settled', {
                  detail: {
                    nftId: nft.id,
                    title: nft.title,
                    outcome: settledData.outcome,
                    winnerId: settledData.winnerId,
                  },
                })
              );
            }
          }
        } catch (resolveErr) {
          console.warn(`[auctionService] Deferred resolution for ${nft.id}:`, resolveErr);
        }
      }
    }
  } catch (error: any) {
    const errorMsg = error?.message || String(error);
    const errorCode = error?.code;
    if (
      errorMsg.includes('offline') ||
      errorCode === 'unavailable' ||
      errorMsg.includes('client is offline') ||
      errorMsg.includes('network')
    ) {
      console.info('[auctionService] Network offline, skipping auction resolution until reconnected.');
    } else {
      console.warn('[auctionService] Auction resolution check notice:', errorMsg);
    }
  }
};
