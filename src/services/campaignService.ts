import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '@/lib/firebase';
import { authFetch } from '@/lib/apiClient';
import { sanitizeStorageFileName } from '@/services/storageService';
import type {
  AdminAuditLog,
  CampaignDestinationType,
  CampaignPaymentStatus,
  CampaignPlacement,
  CampaignStatus,
  CampaignType,
  SponsoredCampaign,
} from '@/types';

export const CANONICAL_CAMPAIGNS_COLLECTION = 'sponsoredCampaigns';
export const LEGACY_SPONSORED_COLLECTION = 'sponsoredContent';
export const AUDIT_LOGS_COLLECTION = 'adminAuditLogs';

export const ALLOWED_CAMPAIGN_BANNER_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

export const ALLOWED_CAMPAIGN_BANNER_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp', '.avif'] as const;
export const MAX_CAMPAIGN_BANNER_BYTES = 5 * 1024 * 1024; // 5 MB

export const VALID_CAMPAIGN_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  draft: ['pending_review', 'approved', 'active', 'archived'],
  pending_review: ['approved', 'rejected', 'draft', 'archived'],
  approved: ['active', 'paused', 'rejected', 'archived'],
  active: ['paused', 'expired', 'archived'],
  paused: ['active', 'expired', 'archived'],
  expired: ['archived', 'draft'],
  rejected: ['pending_review', 'draft', 'archived'],
  archived: ['draft'],
};

export interface BannerValidationResult {
  isValid: boolean;
  error?: string;
}

export function validateCampaignBannerFile(file: File): BannerValidationResult {
  if (!file) {
    return { isValid: false, error: 'Please select a banner image file.' };
  }
  if (file.size <= 0) {
    return { isValid: false, error: 'The selected image file is empty.' };
  }
  if (file.size > MAX_CAMPAIGN_BANNER_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      isValid: false,
      error: `Banner exceeds maximum size of 5 MB (selected: ${sizeMb} MB).`,
    };
  }
  const mime = (file.type || '').toLowerCase().trim();
  const name = (file.name || '').toLowerCase().trim();
  const hasValidExt = ALLOWED_CAMPAIGN_BANNER_EXTENSIONS.some((ext) => name.endsWith(ext));
  const hasValidMime = (ALLOWED_CAMPAIGN_BANNER_MIMES as readonly string[]).includes(mime);

  if (!hasValidMime) {
    return {
      isValid: false,
      error: 'Unsupported banner format. Allowed types: JPEG, PNG, WEBP, AVIF.',
    };
  }
  if (name && !hasValidExt) {
    return {
      isValid: false,
      error: 'Banner filename must end with .jpg, .jpeg, .png, .webp, or .avif.',
    };
  }
  return { isValid: true };
}

export interface DestinationValidationResult {
  isValid: boolean;
  destinationType: CampaignDestinationType;
  normalizedUrl: string;
  error?: string;
}

export function sanitizeCampaignDestinationUrl(rawUrl: string): DestinationValidationResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      isValid: false,
      destinationType: 'internal',
      normalizedUrl: '',
      error: 'Destination URL is required.',
    };
  }
  if (trimmed.length > 2048) {
    return {
      isValid: false,
      destinationType: 'internal',
      normalizedUrl: '',
      error: 'Destination URL must be 2048 characters or fewer.',
    };
  }

  // Block dangerous schemes explicitly
  const lowered = trimmed.toLowerCase();
  if (
    lowered.startsWith('javascript:') ||
    lowered.startsWith('data:') ||
    lowered.startsWith('vbscript:') ||
    lowered.startsWith('file:') ||
    lowered.startsWith('//')
  ) {
    return {
      isValid: false,
      destinationType: 'external',
      normalizedUrl: '',
      error: 'Invalid or unsafe URL scheme.',
    };
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.includes('\\')) {
      return {
        isValid: false,
        destinationType: 'internal',
        normalizedUrl: '',
        error: 'Internal destination paths cannot contain backslashes.',
      };
    }
    return {
      isValid: true,
      destinationType: 'internal',
      normalizedUrl: trimmed,
    };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        isValid: false,
        destinationType: 'external',
        normalizedUrl: '',
        error: 'External destination URL must use https://.',
      };
    }
    return {
      isValid: true,
      destinationType: 'external',
      normalizedUrl: parsed.toString(),
    };
  } catch {
    return {
      isValid: false,
      destinationType: 'external',
      normalizedUrl: '',
      error: 'Enter an internal path (e.g. /marketplace) or a valid https:// URL.',
    };
  }
}

export function isPaymentClearedForPublish(paymentStatus: CampaignPaymentStatus): boolean {
  return paymentStatus === 'verified' || paymentStatus === 'not_required';
}

export function canTransitionCampaignStatus(
  from: CampaignStatus,
  to: CampaignStatus,
  paymentStatus: CampaignPaymentStatus
): { allowed: boolean; reason?: string } {
  if (from === to) {
    return { allowed: true };
  }
  const allowedTargets = VALID_CAMPAIGN_TRANSITIONS[from] || [];
  if (!allowedTargets.includes(to)) {
    return {
      allowed: false,
      reason: `Transition from "${from}" to "${to}" is not allowed.`,
    };
  }
  if (to === 'active' && !isPaymentClearedForPublish(paymentStatus)) {
    return {
      allowed: false,
      reason:
        'A campaign cannot be published while unpaid. Verify payment on-chain or grant an explicit house waiver first.',
    };
  }
  return { allowed: true };
}

export function isCampaignEligibleToServe(
  campaign: Partial<SponsoredCampaign>,
  placement: CampaignPlacement = 'home_carousel',
  nowMs: number = Date.now()
): boolean {
  if (!campaign || !campaign.id || !campaign.title) return false;
  if (campaign.status !== 'active') return false;
  if (!campaign.paymentStatus || !isPaymentClearedForPublish(campaign.paymentStatus)) {
    return false;
  }

  const startMs =
    typeof campaign.startAtMs === 'number'
      ? campaign.startAtMs
      : campaign.startAt
        ? Date.parse(campaign.startAt)
        : 0;
  const endMs =
    typeof campaign.endAtMs === 'number'
      ? campaign.endAtMs
      : campaign.endAt
        ? Date.parse(campaign.endAt)
        : Number.POSITIVE_INFINITY;

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return false;
  if (nowMs < startMs || nowMs >= endMs) return false;

  const targetPlacement = campaign.placement || 'all';
  if (
    placement !== 'all' &&
    targetPlacement !== 'all' &&
    targetPlacement !== placement
  ) {
    return false;
  }

  const urlCheck = sanitizeCampaignDestinationUrl(campaign.destinationUrl || '');
  if (!urlCheck.isValid) return false;

  return true;
}

export function normalizeLegacyCampaign(
  id: string,
  raw: Record<string, any>,
  sourceCollection: 'sponsoredContent' | 'sponsoredCampaigns',
  nowMs: number = Date.now()
): SponsoredCampaign {
  const rawStart = raw.startAt || raw.startDate || raw.createdAt || new Date(nowMs).toISOString();
  const startAtMs = Number.isFinite(Date.parse(String(rawStart)))
    ? Date.parse(String(rawStart))
    : nowMs;
  const durationDays = Math.min(365, Math.max(1, Number(raw.durationDays) || 7));
  const rawEnd =
    raw.endAt ||
    raw.endDate ||
    new Date(startAtMs + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const endAtMs = Number.isFinite(Date.parse(String(rawEnd)))
    ? Date.parse(String(rawEnd))
    : startAtMs + durationDays * 24 * 60 * 60 * 1000;

  const rawStatus = String(raw.status || '').toLowerCase();
  const paymentVerifiedOnRecord =
    raw.paymentStatus === 'verified' &&
    typeof raw.paymentTxHash === 'string' &&
    raw.paymentTxHash.trim().length > 0;
  const paymentStatus: CampaignPaymentStatus = paymentVerifiedOnRecord
    ? 'verified'
    : raw.paymentStatus === 'not_required'
      ? 'not_required'
      : 'unpaid';

  let status: CampaignStatus = 'pending_review';
  if (rawStatus === 'archived') {
    status = 'archived';
  } else if (rawStatus === 'paused') {
    status = 'paused';
  } else if (rawStatus === 'rejected') {
    status = 'rejected';
  } else if (rawStatus === 'expired' || (['approved', 'active'].includes(rawStatus) && endAtMs <= nowMs)) {
    status = 'expired';
  } else if (rawStatus === 'active' || raw.isActive === true || raw.active === true) {
    status = isPaymentClearedForPublish(paymentStatus) ? 'active' : 'approved';
  } else if (rawStatus === 'approved') {
    status = 'approved';
  } else if (rawStatus === 'draft') {
    status = 'draft';
  }

  const rawDest =
    raw.destinationUrl ||
    raw.targetUrl ||
    raw.link ||
    raw.ctaLink ||
    (raw.targetId ? `/track/${raw.targetId}` : '/marketplace');
  const destCheck = sanitizeCampaignDestinationUrl(String(rawDest));

  const createdAt = String(raw.createdAt || new Date(startAtMs).toISOString());
  const updatedAt = String(raw.updatedAt || createdAt);

  return {
    id,
    schemaVersion: 2,
    createdByUid: String(raw.createdByUid || raw.artistId || raw.userId || 'legacy'),
    createdByRole: raw.createdByRole === 'admin' ? 'admin' : 'artist',
    artistId: raw.artistId ? String(raw.artistId) : undefined,
    advertiserName: String(
      raw.advertiserName || raw.artistName || raw.sponsorName || raw.artist || 'TonJam Partner'
    ).slice(0, 100),
    sourceLegacyCollection: sourceCollection,
    sourceLegacyId: id,

    type: (['track', 'nft', 'announcement', 'partner', 'event'].includes(raw.type)
      ? raw.type
      : 'partner') as CampaignType,
    title: String(raw.title || raw.campaignName || 'Sponsored Release').slice(0, 120),
    description: String(raw.description || raw.subtitle || '').slice(0, 400),
    ctaLabel: String(raw.ctaLabel || raw.ctaText || 'Learn More').slice(0, 32),
    badgeLabel: String(raw.badgeLabel || raw.badge || 'SPONSORED').slice(0, 20),
    bannerUrl: String(raw.bannerUrl || raw.imageUrl || raw.artwork || ''),
    bannerStoragePath: raw.bannerStoragePath ? String(raw.bannerStoragePath) : undefined,
    bannerContentType: raw.bannerContentType ? String(raw.bannerContentType) : undefined,
    bannerSizeBytes: typeof raw.bannerSizeBytes === 'number' ? raw.bannerSizeBytes : undefined,

    destinationType: destCheck.isValid ? destCheck.destinationType : 'internal',
    destinationUrl: destCheck.isValid ? destCheck.normalizedUrl : '/marketplace',
    targetEntityId: raw.targetEntityId || raw.targetId || undefined,

    placement: (['home_carousel', 'discover_feed', 'all'].includes(raw.placement)
      ? raw.placement
      : sourceCollection === 'sponsoredCampaigns'
        ? 'discover_feed'
        : 'home_carousel') as CampaignPlacement,
    priority: Math.min(100, Math.max(0, Number(raw.priority) || 0)),
    startAt: new Date(startAtMs).toISOString(),
    endAt: new Date(endAtMs).toISOString(),
    startAtMs,
    endAtMs,
    durationDays,

    status,
    paymentRequired: raw.paymentRequired !== false,
    paymentStatus,
    paymentAmount: String(raw.paymentAmount ?? '0').slice(0, 40),
    paymentCurrency: (['GRAM', 'JAM', 'TON'].includes(raw.paymentCurrency)
      ? raw.paymentCurrency
      : 'GRAM') as 'GRAM' | 'JAM' | 'TON',
    paymentNetwork: raw.paymentNetwork === 'mainnet' ? 'mainnet' : 'testnet',
    paymentReference: raw.paymentReference ? String(raw.paymentReference) : undefined,
    paymentTxHash: paymentVerifiedOnRecord ? String(raw.paymentTxHash) : undefined,

    impressionsCount: Math.max(0, Number(raw.impressionsCount ?? raw.impressions ?? 0)),
    clicksCount: Math.max(0, Number(raw.clicksCount ?? raw.clicks ?? 0)),

    createdAt,
    updatedAt,
    updatedByUid: String(raw.updatedByUid || raw.createdByUid || raw.artistId || 'legacy'),
  };
}

/**
 * Direct Firebase Storage upload for campaign banners ONLY.
 * Never falls back silently to Pinata IPFS or local disk.
 */
export async function uploadCampaignBannerDirect(
  campaignId: string,
  file: File,
  onProgress?: (progress: number) => void
): Promise<{
  downloadUrl: string;
  storagePath: string;
  contentType: string;
  sizeBytes: number;
}> {
  const validation = validateCampaignBannerFile(file);
  if (!validation.isValid) {
    throw new Error(validation.error || 'Invalid banner file.');
  }
  if (!auth.currentUser) {
    throw new Error('Administrator sign-in is required to upload campaign banners.');
  }

  const safeCampaignId = campaignId.replace(/[^a-zA-Z0-9_-]/g, '') || 'draft';
  const safeFileName = sanitizeStorageFileName(file.name);
  const storagePath = `campaigns/${safeCampaignId}/${safeFileName}`;
  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, file, {
      contentType: file.type,
      customMetadata: {
        uploaderUid: auth.currentUser?.uid || '',
        campaignId: safeCampaignId,
        fileCategory: 'campaign_banner',
        uploadedAt: new Date().toISOString(),
      },
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0 && onProgress) {
          onProgress(Math.min(100, Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)));
        }
      },
      (error) => {
        const code = (error as any)?.code || '';
        if (code === 'storage/unauthorized') {
          reject(new Error('Permission denied: Only authorized admins can upload campaign banners to Firebase Storage.'));
        } else {
          reject(new Error(error?.message || 'Firebase Storage upload failed.'));
        }
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          resolve({
            downloadUrl,
            storagePath: task.snapshot.ref.fullPath,
            contentType: file.type,
            sizeBytes: file.size,
          });
        } catch (err: any) {
          reject(new Error(err?.message || 'Failed to retrieve Firebase Storage download URL.'));
        }
      }
    );
  });
}

function generateCampaignId(prefix = 'camp'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function generatePaymentReference(campaignId: string): string {
  const tail = campaignId.replace(/[^a-zA-Z0-9]/g, '').slice(-8).toUpperCase();
  const nonce = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TJAD-${tail}-${nonce}`;
}

async function writeAuditLog(entry: Omit<AdminAuditLog, 'id' | 'createdAt' | 'actorUid'>) {
  if (!auth.currentUser) return;
  try {
    const id = `audit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await setDoc(doc(db, AUDIT_LOGS_COLLECTION, id), {
      id,
      actorUid: auth.currentUser.uid,
      action: entry.action,
      targetCollection: entry.targetCollection,
      targetId: entry.targetId,
      ...(entry.beforeStatus ? { beforeStatus: entry.beforeStatus } : {}),
      ...(entry.afterStatus ? { afterStatus: entry.afterStatus } : {}),
      ...(entry.note ? { note: entry.note.slice(0, 1000) } : {}),
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, AUDIT_LOGS_COLLECTION);
  }
}

export interface CampaignDraftInput {
  id?: string;
  title: string;
  description: string;
  advertiserName: string;
  ctaLabel: string;
  badgeLabel: string;
  type: CampaignType;
  bannerUrl: string;
  bannerStoragePath?: string;
  bannerContentType?: string;
  bannerSizeBytes?: number;
  destinationUrl: string;
  targetEntityId?: string;
  placement: CampaignPlacement;
  priority: number;
  startAt: string;
  endAt: string;
  paymentRequired: boolean;
  paymentAmount: string;
  paymentCurrency: 'GRAM' | 'JAM' | 'TON';
  status?: CampaignStatus;
  reviewNotes?: string;
}

export function buildCanonicalCampaignPayload(
  input: CampaignDraftInput,
  actorUid: string,
  role: 'admin' | 'artist' | 'partner',
  existing?: SponsoredCampaign
): SponsoredCampaign {
  const destCheck = sanitizeCampaignDestinationUrl(input.destinationUrl);
  if (!destCheck.isValid) {
    throw new Error(destCheck.error || 'Invalid destination URL.');
  }

  const startAtMs = Date.parse(input.startAt);
  const endAtMs = Date.parse(input.endAt);
  if (!Number.isFinite(startAtMs) || !Number.isFinite(endAtMs)) {
    throw new Error('Valid start and end dates are required.');
  }
  if (endAtMs <= startAtMs) {
    throw new Error('End date must be after start date.');
  }

  const durationDays = Math.min(365, Math.max(1, Math.ceil((endAtMs - startAtMs) / (24 * 60 * 60 * 1000))));
  const nowIso = new Date().toISOString();
  const id = existing?.id || input.id || generateCampaignId(role === 'admin' ? 'camp' : 'req');

  const paymentRequired = role === 'admin' ? Boolean(input.paymentRequired) : true;
  const paymentStatus: CampaignPaymentStatus = existing
    ? existing.paymentStatus
    : paymentRequired
      ? 'unpaid'
      : role === 'admin'
        ? 'not_required'
        : 'unpaid';

  const desiredStatus: CampaignStatus =
    role === 'admin' ? input.status || existing?.status || 'draft' : 'pending_review';
  const safeStatus: CampaignStatus =
    desiredStatus === 'active' && !isPaymentClearedForPublish(paymentStatus)
      ? 'approved'
      : desiredStatus;

  return {
    id,
    schemaVersion: 2,
    createdByUid: existing?.createdByUid || actorUid,
    createdByRole: existing?.createdByRole || role,
    ...(existing?.artistId ? { artistId: existing.artistId } : role !== 'admin' ? { artistId: actorUid } : {}),
    advertiserName: input.advertiserName.trim().slice(0, 100),
    ...(existing?.sourceLegacyCollection ? { sourceLegacyCollection: existing.sourceLegacyCollection } : {}),
    ...(existing?.sourceLegacyId ? { sourceLegacyId: existing.sourceLegacyId } : {}),

    type: input.type,
    title: input.title.trim().slice(0, 120),
    description: input.description.trim().slice(0, 400),
    ctaLabel: (input.ctaLabel.trim() || 'Learn More').slice(0, 32),
    badgeLabel: (input.badgeLabel.trim() || 'SPONSORED').toUpperCase().slice(0, 20),
    bannerUrl: input.bannerUrl.trim(),
    ...(input.bannerStoragePath ? { bannerStoragePath: input.bannerStoragePath } : {}),
    ...(input.bannerContentType ? { bannerContentType: input.bannerContentType } : {}),
    ...(typeof input.bannerSizeBytes === 'number' ? { bannerSizeBytes: input.bannerSizeBytes } : {}),

    destinationType: destCheck.destinationType,
    destinationUrl: destCheck.normalizedUrl,
    ...(input.targetEntityId ? { targetEntityId: input.targetEntityId } : {}),

    placement: input.placement,
    priority: Math.min(100, Math.max(0, Math.round(Number(input.priority) || 0))),
    startAt: new Date(startAtMs).toISOString(),
    endAt: new Date(endAtMs).toISOString(),
    startAtMs,
    endAtMs,
    durationDays,

    status: safeStatus,
    ...(existing?.reviewedByUid ? { reviewedByUid: existing.reviewedByUid } : {}),
    ...(existing?.reviewedAt ? { reviewedAt: existing.reviewedAt } : {}),
    ...(input.reviewNotes !== undefined ? { reviewNotes: input.reviewNotes.slice(0, 1000) } : existing?.reviewNotes ? { reviewNotes: existing.reviewNotes } : {}),
    ...(safeStatus === 'active' ? { publishedAt: existing?.publishedAt || nowIso } : existing?.publishedAt ? { publishedAt: existing.publishedAt } : {}),

    paymentRequired,
    paymentStatus,
    paymentAmount: String(input.paymentAmount || '0').trim().slice(0, 40),
    paymentCurrency: input.paymentCurrency,
    paymentNetwork: existing?.paymentNetwork || 'testnet',
    paymentReference: existing?.paymentReference || generatePaymentReference(id),
    ...(existing?.paymentTxHash ? { paymentTxHash: existing.paymentTxHash } : {}),
    ...(existing?.paymentSenderWallet ? { paymentSenderWallet: existing.paymentSenderWallet } : {}),
    ...(existing?.paymentRecipientWallet ? { paymentRecipientWallet: existing.paymentRecipientWallet } : {}),
    ...(existing?.paymentVerifiedAt ? { paymentVerifiedAt: existing.paymentVerifiedAt } : {}),
    ...(existing?.paymentVerifiedBy ? { paymentVerifiedBy: existing.paymentVerifiedBy } : {}),

    impressionsCount: existing?.impressionsCount ?? 0,
    clicksCount: existing?.clicksCount ?? 0,

    createdAt: existing?.createdAt || nowIso,
    updatedAt: nowIso,
    updatedByUid: actorUid,
  };
}

export async function createAdminCampaign(input: CampaignDraftInput): Promise<SponsoredCampaign> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  const payload = buildCanonicalCampaignPayload(input, auth.currentUser.uid, 'admin');

  await setDoc(doc(db, CANONICAL_CAMPAIGNS_COLLECTION, payload.id), payload);
  await writeAuditLog({
    action: 'campaign_created',
    targetCollection: CANONICAL_CAMPAIGNS_COLLECTION,
    targetId: payload.id,
    afterStatus: payload.status,
    note: payload.title,
  });
  return payload;
}

export async function updateAdminCampaign(
  existing: SponsoredCampaign,
  input: CampaignDraftInput
): Promise<SponsoredCampaign> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  const payload = buildCanonicalCampaignPayload(input, auth.currentUser.uid, 'admin', existing);

  await setDoc(doc(db, CANONICAL_CAMPAIGNS_COLLECTION, existing.id), payload, { merge: false });
  await writeAuditLog({
    action: 'campaign_updated',
    targetCollection: CANONICAL_CAMPAIGNS_COLLECTION,
    targetId: existing.id,
    beforeStatus: existing.status,
    afterStatus: payload.status,
    note: payload.title,
  });
  return payload;
}

export async function submitArtistCampaignRequest(input: CampaignDraftInput): Promise<SponsoredCampaign> {
  if (!auth.currentUser) throw new Error('Sign in to submit a campaign request.');
  const payload = buildCanonicalCampaignPayload(input, auth.currentUser.uid, 'artist');

  // Remove admin-only fields explicitly before client submission
  const sanitized: Record<string, any> = { ...payload };
  delete sanitized.paymentTxHash;
  delete sanitized.paymentVerifiedAt;
  delete sanitized.paymentVerifiedBy;
  delete sanitized.reviewedByUid;
  delete sanitized.reviewedAt;
  delete sanitized.publishedAt;
  delete sanitized.pausedAt;
  delete sanitized.archivedAt;

  await setDoc(doc(db, CANONICAL_CAMPAIGNS_COLLECTION, payload.id), sanitized);
  return payload;
}

export async function transitionCampaignStatus(
  campaign: SponsoredCampaign,
  nextStatus: CampaignStatus,
  note?: string
): Promise<void> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  const check = canTransitionCampaignStatus(campaign.status, nextStatus, campaign.paymentStatus);
  if (!check.allowed) {
    throw new Error(check.reason || 'Status transition denied.');
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, any> = {
    status: nextStatus,
    updatedAt: nowIso,
    updatedByUid: auth.currentUser.uid,
  };
  if (note !== undefined) patch.reviewNotes = note.slice(0, 1000);
  if (nextStatus === 'approved' || nextStatus === 'rejected') {
    patch.reviewedByUid = auth.currentUser.uid;
    patch.reviewedAt = nowIso;
  }
  if (nextStatus === 'active') patch.publishedAt = nowIso;
  if (nextStatus === 'paused') patch.pausedAt = nowIso;
  if (nextStatus === 'archived') patch.archivedAt = nowIso;

  await updateDoc(doc(db, CANONICAL_CAMPAIGNS_COLLECTION, campaign.id), patch);
  await writeAuditLog({
    action: `campaign_${nextStatus}`,
    targetCollection: CANONICAL_CAMPAIGNS_COLLECTION,
    targetId: campaign.id,
    beforeStatus: campaign.status,
    afterStatus: nextStatus,
    note,
  });
}

export async function grantCampaignHouseWaiver(
  campaign: SponsoredCampaign,
  reason: string
): Promise<void> {
  if (!auth.currentUser) throw new Error('Administrator sign-in required.');
  const trimmed = reason.trim();
  if (trimmed.length < 5) {
    throw new Error('Provide a brief audit reason (at least 5 characters) to waive payment.');
  }
  const nowIso = new Date().toISOString();
  await updateDoc(doc(db, CANONICAL_CAMPAIGNS_COLLECTION, campaign.id), {
    paymentRequired: false,
    paymentStatus: 'not_required',
    paymentVerifiedBy: 'admin_waiver',
    paymentVerifiedAt: nowIso,
    reviewNotes: trimmed.slice(0, 1000),
    updatedAt: nowIso,
    updatedByUid: auth.currentUser.uid,
  });
  await writeAuditLog({
    action: 'campaign_payment_waived',
    targetCollection: CANONICAL_CAMPAIGNS_COLLECTION,
    targetId: campaign.id,
    beforeStatus: campaign.paymentStatus,
    afterStatus: 'not_required',
    note: trimmed,
  });
}

export async function verifyCampaignPaymentOnChain(
  campaign: SponsoredCampaign,
  txHash: string,
  senderWallet?: string
): Promise<{ verified: boolean; status: string; message: string }> {
  const cleanedHash = txHash.trim();
  if (!cleanedHash) {
    throw new Error('Enter a TON Testnet transaction hash to verify.');
  }
  const res = await authFetch(`/api/admin/campaigns/${encodeURIComponent(campaign.id)}/verify-payment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      txHash: cleanedHash,
      senderAddress: senderWallet?.trim() || undefined,
      network: 'testnet',
      expectedAmount: campaign.paymentAmount,
      paymentReference: campaign.paymentReference,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || data?.message || 'Payment verification failed.');
  }
  return {
    verified: Boolean(data?.verified),
    status: String(data?.status || (data?.verified ? 'verified' : 'pending_verification')),
    message: String(data?.message || (data?.verified ? 'Payment verified on TON Testnet.' : 'Transaction not yet confirmed.')),
  };
}

const sessionEventSent = new Set<string>();

export async function trackCampaignEvent(
  campaignId: string,
  type: 'impression' | 'click',
  placement: CampaignPlacement = 'home_carousel'
): Promise<void> {
  if (!campaignId) return;
  const dedupeKey = `${type}:${placement}:${campaignId}`;
  if (type === 'impression' && sessionEventSent.has(dedupeKey)) {
    return;
  }
  sessionEventSent.add(dedupeKey);

  try {
    // Prefer rate-limited backend route if reachable; fall back to append-only Firestore event doc.
    const res = await fetch(`/api/campaigns/${encodeURIComponent(campaignId)}/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, placement }),
    });
    if (res.ok) return;
  } catch {
    // Fall through cleanly to Firestore event doc
  }

  try {
    await addDoc(collection(db, CANONICAL_CAMPAIGNS_COLLECTION, campaignId, 'events'), {
      type,
      placement,
      createdAt: new Date().toISOString(),
    });
  } catch {
    // Tracking must never disrupt playback or navigation
  }
}

export function subscribeAllCampaignsForAdmin(
  onUpdate: (campaigns: SponsoredCampaign[]) => void
): () => void {
  const q = query(
    collection(db, CANONICAL_CAMPAIGNS_COLLECTION),
    orderBy('updatedAt', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const raw = d.data() as Record<string, any>;
        return raw.schemaVersion === 2
          ? ({ ...raw, id: d.id } as SponsoredCampaign)
          : normalizeLegacyCampaign(d.id, raw, 'sponsoredCampaigns');
      });
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, CANONICAL_CAMPAIGNS_COLLECTION);
      onUpdate([]);
    }
  );
}

export function subscribeActiveCampaigns(
  placement: CampaignPlacement,
  onUpdate: (campaigns: SponsoredCampaign[]) => void
): () => void {
  const schemaMode = (import.meta.env?.VITE_SPONSORED_SCHEMA_MODE || 'canonical').toLowerCase();
  if (schemaMode === 'legacy') {
    const legacyQ = query(
      collection(db, LEGACY_SPONSORED_COLLECTION),
      where('status', '==', 'approved'),
      limit(20)
    );
    return onSnapshot(
      legacyQ,
      (snap) => {
        const nowMs = Date.now();
        const items = snap.docs
          .map((d) => normalizeLegacyCampaign(d.id, d.data() as Record<string, any>, 'sponsoredContent', nowMs))
          .filter((c) => c.startAtMs <= nowMs && c.endAtMs > nowMs)
          .sort((a, b) => b.priority - a.priority);
        onUpdate(items);
      },
      () => onUpdate([])
    );
  }

  const canonicalQ = query(
    collection(db, CANONICAL_CAMPAIGNS_COLLECTION),
    where('status', '==', 'active'),
    where('paymentStatus', 'in', ['verified', 'not_required']),
    limit(30)
  );

  return onSnapshot(
    canonicalQ,
    (snap) => {
      const nowMs = Date.now();
      const eligible = snap.docs
        .map((d) => {
          const raw = d.data() as Record<string, any>;
          return raw.schemaVersion === 2
            ? ({ ...raw, id: d.id } as SponsoredCampaign)
            : normalizeLegacyCampaign(d.id, raw, 'sponsoredCampaigns', nowMs);
        })
        .filter((c) => isCampaignEligibleToServe(c, placement, nowMs))
        .sort((a, b) => b.priority - a.priority || b.startAtMs - a.startAtMs);

      onUpdate(eligible);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, CANONICAL_CAMPAIGNS_COLLECTION);
      onUpdate([]);
    }
  );
}

export async function fetchLegacySponsoredCount(): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, LEGACY_SPONSORED_COLLECTION), limit(50)));
    return snap.size;
  } catch {
    return 0;
  }
}

export function subscribeAuditLogs(onUpdate: (logs: AdminAuditLog[]) => void): () => void {
  const q = query(
    collection(db, AUDIT_LOGS_COLLECTION),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminAuditLog, 'id'>) })));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, AUDIT_LOGS_COLLECTION);
      onUpdate([]);
    }
  );
}
