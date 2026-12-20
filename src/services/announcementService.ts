import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { sanitizeCampaignDestinationUrl } from '@/services/campaignService';
import type {
  Announcement,
  AnnouncementCategory,
  AnnouncementSeverity,
  AnnouncementStatus,
} from '@/types';

export const ANNOUNCEMENTS_COLLECTION = 'announcements';

export interface AnnouncementInput {
  id?: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  severity: AnnouncementSeverity;
  status: AnnouncementStatus;
  ctaLabel?: string;
  destinationUrl?: string;
  publishAt: string;
  expiresAt?: string;
  pinned?: boolean;
}

export function isAnnouncementLive(a: Partial<Announcement>, nowMs: number = Date.now()): boolean {
  if (!a || !a.title || a.status !== 'published') return false;
  const startMs =
    typeof a.publishAtMs === 'number'
      ? a.publishAtMs
      : a.publishAt
        ? Date.parse(a.publishAt)
        : 0;
  const endMs =
    typeof a.expiresAtMs === 'number'
      ? a.expiresAtMs
      : a.expiresAt
        ? Date.parse(a.expiresAt)
        : Number.POSITIVE_INFINITY;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
  return nowMs >= startMs && nowMs < endMs;
}

export async function saveAnnouncement(
  input: AnnouncementInput,
  existing?: Announcement
): Promise<Announcement> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  const title = input.title.trim().slice(0, 160);
  const body = input.body.trim().slice(0, 1500);
  if (!title || !body) {
    throw new Error('Title and message body are required.');
  }

  let normalizedUrl: string | undefined;
  if (input.destinationUrl && input.destinationUrl.trim()) {
    const check = sanitizeCampaignDestinationUrl(input.destinationUrl);
    if (!check.isValid) {
      throw new Error(check.error || 'Invalid destination URL.');
    }
    normalizedUrl = check.normalizedUrl;
  }

  const publishAtMs = Date.parse(input.publishAt);
  if (!Number.isFinite(publishAtMs)) {
    throw new Error('Valid publish date/time is required.');
  }

  let expiresAtMs: number | undefined;
  if (input.expiresAt && input.expiresAt.trim()) {
    const parsed = Date.parse(input.expiresAt);
    if (!Number.isFinite(parsed) || parsed <= publishAtMs) {
      throw new Error('Expiry date must be after the publish date.');
    }
    expiresAtMs = parsed;
  }

  const nowIso = new Date().toISOString();
  const id = existing?.id || input.id || `ann_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  const docData: Announcement = {
    id,
    title,
    body,
    category: input.category,
    severity: input.severity,
    status: input.status,
    ...(input.ctaLabel?.trim() ? { ctaLabel: input.ctaLabel.trim().slice(0, 40) } : {}),
    ...(normalizedUrl ? { destinationUrl: normalizedUrl } : {}),
    publishAt: new Date(publishAtMs).toISOString(),
    ...(expiresAtMs ? { expiresAt: new Date(expiresAtMs).toISOString(), expiresAtMs } : {}),
    publishAtMs,
    pinned: Boolean(input.pinned),
    createdByUid: existing?.createdByUid || auth.currentUser.uid,
    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
    updatedByUid: auth.currentUser.uid,
  };

  await setDoc(doc(db, ANNOUNCEMENTS_COLLECTION, id), docData);
  return docData;
}

export async function updateAnnouncementStatus(
  id: string,
  status: AnnouncementStatus
): Promise<void> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  await updateDoc(doc(db, ANNOUNCEMENTS_COLLECTION, id), {
    status,
    updatedAt: new Date().toISOString(),
    updatedByUid: auth.currentUser.uid,
  });
}

export async function deleteAnnouncement(id: string): Promise<void> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  await deleteDoc(doc(db, ANNOUNCEMENTS_COLLECTION, id));
}

export function subscribeAllAnnouncements(
  onUpdate: (items: Announcement[]) => void
): () => void {
  const q = query(
    collection(db, ANNOUNCEMENTS_COLLECTION),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, ANNOUNCEMENTS_COLLECTION);
      onUpdate([]);
    }
  );
}

export function subscribeLiveAnnouncements(
  onUpdate: (items: Announcement[]) => void
): () => void {
  const q = query(
    collection(db, ANNOUNCEMENTS_COLLECTION),
    where('status', '==', 'published'),
    limit(25)
  );
  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const live = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
        .filter((a) => isAnnouncementLive(a, nowMs))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.publishAtMs - a.publishAtMs);
      onUpdate(live);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, ANNOUNCEMENTS_COLLECTION);
      onUpdate([]);
    }
  );
}
