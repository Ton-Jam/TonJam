import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { sanitizeCampaignDestinationUrl } from '@/services/campaignService';
import type { HomepagePromoItem, PlatformFeaturedContent } from '@/types';

export const PLATFORM_CONTENT_COLLECTION = 'platformContent';
export const FEATURED_DOC_ID = 'featured';

export const EMPTY_FEATURED_CONTENT: PlatformFeaturedContent = {
  featuredTrackIds: [],
  featuredArtistIds: [],
  recommendedNftIds: [],
  homepagePromos: [],
  updatedAt: '',
};

export function subscribeFeaturedContent(
  onUpdate: (data: PlatformFeaturedContent) => void
): () => void {
  const ref = doc(db, PLATFORM_CONTENT_COLLECTION, FEATURED_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(EMPTY_FEATURED_CONTENT);
        return;
      }
      const raw = snap.data() as Partial<PlatformFeaturedContent>;
      onUpdate({
        featuredTrackIds: Array.isArray(raw.featuredTrackIds) ? raw.featuredTrackIds.slice(0, 20) : [],
        featuredArtistIds: Array.isArray(raw.featuredArtistIds) ? raw.featuredArtistIds.slice(0, 20) : [],
        recommendedNftIds: Array.isArray(raw.recommendedNftIds) ? raw.recommendedNftIds.slice(0, 20) : [],
        homepagePromos: Array.isArray(raw.homepagePromos) ? raw.homepagePromos.slice(0, 10) : [],
        updatedAt: String(raw.updatedAt || ''),
        updatedByUid: raw.updatedByUid,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `${PLATFORM_CONTENT_COLLECTION}/${FEATURED_DOC_ID}`);
      onUpdate(EMPTY_FEATURED_CONTENT);
    }
  );
}

export async function saveFeaturedContent(
  data: Omit<PlatformFeaturedContent, 'updatedAt' | 'updatedByUid'>
): Promise<PlatformFeaturedContent> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');

  const sanitizedPromos: HomepagePromoItem[] = (data.homepagePromos || [])
    .slice(0, 10)
    .map((p, idx) => {
      const check = sanitizeCampaignDestinationUrl(p.destinationUrl || '/marketplace');
      if (!check.isValid) {
        throw new Error(`Promo "${p.title || idx + 1}" has an invalid destination URL.`);
      }
      return {
        id: p.id || `promo_${Date.now()}_${idx}`,
        title: String(p.title || '').trim().slice(0, 120),
        subtitle: String(p.subtitle || '').trim().slice(0, 240),
        ctaLabel: String(p.ctaLabel || 'Explore').trim().slice(0, 32),
        destinationUrl: check.normalizedUrl,
        ...(p.imageUrl?.trim() ? { imageUrl: p.imageUrl.trim() } : {}),
        active: Boolean(p.active),
        priority: Math.min(100, Math.max(0, Number(p.priority) || 0)),
      };
    });

  const payload: PlatformFeaturedContent = {
    featuredTrackIds: Array.from(new Set((data.featuredTrackIds || []).filter(Boolean))).slice(0, 20),
    featuredArtistIds: Array.from(new Set((data.featuredArtistIds || []).filter(Boolean))).slice(0, 20),
    recommendedNftIds: Array.from(new Set((data.recommendedNftIds || []).filter(Boolean))).slice(0, 20),
    homepagePromos: sanitizedPromos,
    updatedAt: new Date().toISOString(),
    updatedByUid: auth.currentUser.uid,
  };

  await setDoc(doc(db, PLATFORM_CONTENT_COLLECTION, FEATURED_DOC_ID), payload);
  return payload;
}
