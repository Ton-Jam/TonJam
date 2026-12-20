import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Upload,
  Pause,
  Play,
  Archive,
  CheckCircle2,
  XCircle,
  Edit3,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Eye,
  MousePointerClick,
  Calendar,
  Sparkles,
  BadgeDollarSign,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  CampaignDraftInput,
  createAdminCampaign,
  fetchLegacySponsoredCount,
  grantCampaignHouseWaiver,
  isPaymentClearedForPublish,
  sanitizeCampaignDestinationUrl,
  subscribeAllCampaignsForAdmin,
  transitionCampaignStatus,
  updateAdminCampaign,
  uploadCampaignBannerDirect,
  validateCampaignBannerFile,
  verifyCampaignPaymentOnChain,
} from '@/services/campaignService';
import type {
  CampaignPlacement,
  CampaignStatus,
  CampaignType,
  SponsoredCampaign,
} from '@/types';
import { CampaignPreview } from './CampaignPreview';

const toLocalDatetimeInput = (iso?: string, fallbackOffsetDays = 0): string => {
  const date = iso ? new Date(iso) : new Date(Date.now() + fallbackOffsetDays * 86_400_000);
  if (Number.isNaN(date.getTime())) {
    return new Date(Date.now() + fallbackOffsetDays * 86_400_000).toISOString().slice(0, 16);
  }
  const tzOffset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
};

interface FormState {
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
  placement: CampaignPlacement;
  priority: number;
  startAt: string;
  endAt: string;
  paymentRequired: boolean;
  paymentAmount: string;
  paymentCurrency: 'GRAM' | 'JAM' | 'TON';
  status: CampaignStatus;
}

const DEFAULT_FORM = (): FormState => ({
  title: '',
  description: '',
  advertiserName: '',
  ctaLabel: 'Explore',
  badgeLabel: 'SPONSORED',
  type: 'partner',
  bannerUrl: '',
  destinationUrl: '/marketplace',
  placement: 'home_carousel',
  priority: 50,
  startAt: toLocalDatetimeInput(undefined, 0),
  endAt: toLocalDatetimeInput(undefined, 7),
  paymentRequired: true,
  paymentAmount: '10',
  paymentCurrency: 'GRAM',
  status: 'draft',
});

const STATUS_STYLE: Record<CampaignStatus, string> = {
  draft: 'bg-white/10 text-white/75',
  pending_review: 'bg-amber-500/15 text-amber-300',
  approved: 'bg-sky-500/15 text-sky-300',
  active: 'bg-emerald-500/15 text-emerald-300',
  paused: 'bg-orange-500/15 text-orange-300',
  expired: 'bg-white/10 text-white/45',
  rejected: 'bg-rose-500/15 text-rose-300',
  archived: 'bg-white/5 text-white/40',
};

const PAYMENT_STYLE: Record<string, string> = {
  unpaid: 'bg-amber-500/15 text-amber-300',
  pending_verification: 'bg-sky-500/15 text-sky-300',
  verified: 'bg-emerald-500/15 text-emerald-300',
  failed: 'bg-rose-500/15 text-rose-300',
  not_required: 'bg-[#00B4D8]/15 text-[#00B4D8]',
};

export const SponsoredCampaignManager: React.FC = () => {
  const [campaigns, setCampaigns] = useState<SponsoredCampaign[]>([]);
  const [legacyCount, setLegacyCount] = useState<number>(0);
  const [filterStatus, setFilterStatus] = useState<'all' | CampaignStatus>('all');
  const [showEditor, setShowEditor] = useState(false);
  const [editing, setEditing] = useState<SponsoredCampaign | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Payment verification modal state
  const [verifyTarget, setVerifyTarget] = useState<SponsoredCampaign | null>(null);
  const [txHashInput, setTxHashInput] = useState('');
  const [senderWalletInput, setSenderWalletInput] = useState('');
  const [isVerifyingTx, setIsVerifyingTx] = useState(false);

  // House waiver modal state
  const [waiverTarget, setWaiverTarget] = useState<SponsoredCampaign | null>(null);
  const [waiverReason, setWaiverReason] = useState('');
  const [isWaiving, setIsWaiving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = subscribeAllCampaignsForAdmin(setCampaigns);
    fetchLegacySponsoredCount().then(setLegacyCount);
    return () => unsub();
  }, []);

  const stats = useMemo(() => {
    const now = Date.now();
    const active = campaigns.filter(
      (c) => c.status === 'active' && c.endAtMs > now && isPaymentClearedForPublish(c.paymentStatus)
    ).length;
    const pendingReview = campaigns.filter((c) => c.status === 'pending_review').length;
    const unpaidApproved = campaigns.filter(
      (c) => c.status === 'approved' && !isPaymentClearedForPublish(c.paymentStatus)
    ).length;
    const impressions = campaigns.reduce((acc, c) => acc + (c.impressionsCount || 0), 0);
    const clicks = campaigns.reduce((acc, c) => acc + (c.clicksCount || 0), 0);
    const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(2) : '0.00';
    return { active, pendingReview, unpaidApproved, impressions, clicks, ctr };
  }, [campaigns]);

  const filtered = useMemo(() => {
    if (filterStatus === 'all') return campaigns;
    return campaigns.filter((c) => c.status === filterStatus);
  }, [campaigns, filterStatus]);

  const openCreate = () => {
    setEditing(null);
    setForm(DEFAULT_FORM());
    setUploadProgress(null);
    setShowEditor(true);
  };

  const openEdit = (campaign: SponsoredCampaign) => {
    setEditing(campaign);
    setForm({
      title: campaign.title,
      description: campaign.description || '',
      advertiserName: campaign.advertiserName,
      ctaLabel: campaign.ctaLabel || 'Explore',
      badgeLabel: campaign.badgeLabel || 'SPONSORED',
      type: campaign.type,
      bannerUrl: campaign.bannerUrl,
      bannerStoragePath: campaign.bannerStoragePath,
      bannerContentType: campaign.bannerContentType,
      bannerSizeBytes: campaign.bannerSizeBytes,
      destinationUrl: campaign.destinationUrl,
      placement: campaign.placement,
      priority: campaign.priority,
      startAt: toLocalDatetimeInput(campaign.startAt),
      endAt: toLocalDatetimeInput(campaign.endAt),
      paymentRequired: campaign.paymentRequired,
      paymentAmount: campaign.paymentAmount || '0',
      paymentCurrency: campaign.paymentCurrency || 'GRAM',
      status: campaign.status,
    });
    setUploadProgress(null);
    setShowEditor(true);
  };

  const handleBannerSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateCampaignBannerFile(file);
    if (!check.isValid) {
      toast.error(check.error || 'Invalid banner image.');
      e.target.value = '';
      return;
    }

    try {
      setUploadProgress(1);
      const campaignKey = editing?.id || `draft_${Date.now()}`;
      const result = await uploadCampaignBannerDirect(campaignKey, file, (pct) => {
        setUploadProgress(pct);
      });
      setForm((prev) => ({
        ...prev,
        bannerUrl: result.downloadUrl,
        bannerStoragePath: result.storagePath,
        bannerContentType: result.contentType,
        bannerSizeBytes: result.sizeBytes,
      }));
      toast.success('Banner uploaded to Firebase Storage.');
    } catch (err: any) {
      toast.error(err?.message || 'Banner upload failed.');
    } finally {
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.advertiserName.trim()) {
      toast.error('Title and advertiser name are required.');
      return;
    }
    if (!form.bannerUrl.trim()) {
      toast.error('Upload a campaign banner to Firebase Storage first.');
      return;
    }
    const destCheck = sanitizeCampaignDestinationUrl(form.destinationUrl);
    if (!destCheck.isValid) {
      toast.error(destCheck.error || 'Enter a valid destination URL.');
      return;
    }

    const payload: CampaignDraftInput = {
      title: form.title,
      description: form.description,
      advertiserName: form.advertiserName,
      ctaLabel: form.ctaLabel,
      badgeLabel: form.badgeLabel,
      type: form.type,
      bannerUrl: form.bannerUrl,
      bannerStoragePath: form.bannerStoragePath,
      bannerContentType: form.bannerContentType,
      bannerSizeBytes: form.bannerSizeBytes,
      destinationUrl: destCheck.normalizedUrl,
      placement: form.placement,
      priority: Number(form.priority) || 0,
      startAt: new Date(form.startAt).toISOString(),
      endAt: new Date(form.endAt).toISOString(),
      paymentRequired: form.paymentRequired,
      paymentAmount: form.paymentRequired ? form.paymentAmount : '0',
      paymentCurrency: form.paymentCurrency,
      status: editing ? editing.status : form.status,
    };

    setIsSaving(true);
    try {
      if (editing) {
        await updateAdminCampaign(editing, payload);
        toast.success('Campaign updated.');
      } else {
        await createAdminCampaign(payload);
        toast.success(
          form.paymentRequired
            ? 'Campaign created. Verify payment or waive before publishing.'
            : 'House campaign created.'
        );
      }
      setShowEditor(false);
      setEditing(null);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to save campaign.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTransition = async (campaign: SponsoredCampaign, nextStatus: CampaignStatus, label: string) => {
    setBusyId(campaign.id);
    try {
      await transitionCampaignStatus(campaign, nextStatus);
      toast.success(`Campaign ${label}.`);
    } catch (err: any) {
      toast.error(err?.message || `Could not move campaign to ${nextStatus}.`);
    } finally {
      setBusyId(null);
    }
  };

  const handleVerifyPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    setIsVerifyingTx(true);
    try {
      const result = await verifyCampaignPaymentOnChain(
        verifyTarget,
        txHashInput,
        senderWalletInput
      );
      if (result.verified) {
        toast.success('Payment verified on TON Testnet (-3). Campaign can now be published.');
        setVerifyTarget(null);
        setTxHashInput('');
        setSenderWalletInput('');
      } else {
        toast.error(result.message || 'Transaction not confirmed yet.');
      }
    } catch (err: any) {
      toast.error(err?.message || 'Verification failed.');
    } finally {
      setIsVerifyingTx(false);
    }
  };

  const handleGrantWaiver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waiverTarget) return;
    setIsWaiving(true);
    try {
      await grantCampaignHouseWaiver(waiverTarget, waiverReason);
      toast.success('House payment waiver recorded in audit log.');
      setWaiverTarget(null);
      setWaiverReason('');
    } catch (err: any) {
      toast.error(err?.message || 'Could not apply waiver.');
    } finally {
      setIsWaiving(false);
    }
  };

  const previewDest = sanitizeCampaignDestinationUrl(form.destinationUrl);

  return (
    <div className="space-y-5 overflow-x-clip">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Active Live', value: stats.active, accent: 'text-emerald-300' },
          { label: 'Pending Review', value: stats.pendingReview, accent: 'text-amber-300' },
          { label: 'Unpaid Approved', value: stats.unpaidApproved, accent: 'text-orange-300' },
          { label: 'Impressions', value: stats.impressions.toLocaleString(), accent: 'text-[#00B4D8]' },
          { label: 'Clicks / CTR', value: `${stats.clicks.toLocaleString()} · ${stats.ctr}%`, accent: 'text-white' },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-2xl bg-[#121620] p-4">
            <p className="text-[11px] font-medium uppercase tracking-wider text-white/50">
              {kpi.label}
            </p>
            <p className={`mt-1.5 text-xl font-bold tabular-nums ${kpi.accent}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Legacy read-only migration notice */}
      {legacyCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#182032] p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-white">
                {legacyCount} legacy record{legacyCount === 1 ? '' : 's'} detected in read-only archive
              </p>
              <p className="text-[11px] text-white/60">
                All new campaigns use the canonical verified schema. Legacy records are preserved untouched until migration is approved.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#121620] p-4">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['all', 'pending_review', 'approved', 'active', 'paused', 'draft', 'expired', 'archived'] as const).map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`whitespace-nowrap rounded-xl px-3 py-1.5 text-[11px] font-semibold capitalize transition-colors ${
                  filterStatus === st
                    ? 'bg-[#00B4D8] text-[#080D1A]'
                    : 'bg-[#182032] text-white/70 hover:text-white'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            )
          )}
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-[#00B4D8] px-4 py-2 text-xs font-semibold text-[#080D1A] hover:brightness-110 transition-all"
        >
          <Plus className="h-4 w-4" />
          New Campaign
        </button>
      </div>

      {/* Create / Edit drawer panel */}
      {showEditor && (
        <form onSubmit={handleSave} className="rounded-2xl bg-[#121620] p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">
                {editing ? 'Edit Sponsored Campaign' : 'Create Sponsored Campaign'}
              </h3>
              <p className="text-xs text-white/55">
                Editorial approval and payment verification are tracked separately.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="rounded-xl bg-[#182032] p-2 text-white/70 hover:text-white"
              aria-label="Close campaign editor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">Campaign Title</span>
                  <input
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Summer Drop Premiere"
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:bg-[#182032]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">Advertiser / Partner</span>
                  <input
                    required
                    maxLength={100}
                    value={form.advertiserName}
                    onChange={(e) => setForm((p) => ({ ...p, advertiserName: e.target.value }))}
                    placeholder="Soundwave Records"
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:bg-[#182032]"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-white/70">Description</span>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Short landscape banner copy shown to listeners..."
                  className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:bg-[#182032] resize-none"
                />
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">CTA Label</span>
                  <input
                    maxLength={32}
                    value={form.ctaLabel}
                    onChange={(e) => setForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                    placeholder="Listen Now"
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none focus:bg-[#182032]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">Badge</span>
                  <input
                    maxLength={20}
                    value={form.badgeLabel}
                    onChange={(e) => setForm((p) => ({ ...p, badgeLabel: e.target.value }))}
                    placeholder="SPONSORED"
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none focus:bg-[#182032]"
                  />
                </label>
                <label className="block space-y-1 col-span-2 sm:col-span-1">
                  <span className="text-[11px] font-medium text-white/70">Type</span>
                  <select
                    value={form.type}
                    onChange={(e) => setForm((p) => ({ ...p, type: e.target.value as CampaignType }))}
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
                  >
                    <option value="partner">Partner</option>
                    <option value="track">Track</option>
                    <option value="nft">NFT</option>
                    <option value="announcement">Announcement</option>
                    <option value="event">Event</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-medium text-white/70">
                    Destination URL (internal /path or https://)
                  </span>
                  <input
                    required
                    value={form.destinationUrl}
                    onChange={(e) => setForm((p) => ({ ...p, destinationUrl: e.target.value }))}
                    placeholder="/marketplace or https://example.com"
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white placeholder:text-white/35 outline-none focus:bg-[#182032]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">Placement</span>
                  <select
                    value={form.placement}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, placement: e.target.value as CampaignPlacement }))
                    }
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white outline-none"
                  >
                    <option value="home_carousel">Home Carousel</option>
                    <option value="discover_feed">Discover Feed</option>
                    <option value="all">All Surfaces</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">Start Date</span>
                  <input
                    type="datetime-local"
                    required
                    value={form.startAt}
                    onChange={(e) => setForm((p) => ({ ...p, startAt: e.target.value }))}
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">End Date</span>
                  <input
                    type="datetime-local"
                    required
                    value={form.endAt}
                    onChange={(e) => setForm((p) => ({ ...p, endAt: e.target.value }))}
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-medium text-white/70">Priority (0–100)</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: Number(e.target.value) }))}
                    className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-sm text-white tabular-nums outline-none"
                  />
                </label>
              </div>

              {/* Direct Firebase Storage banner upload */}
              <div className="rounded-xl bg-[#080D1A] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-white">Campaign Banner Image</p>
                    <p className="text-[11px] text-white/50">
                      Direct Firebase Storage upload · JPEG, PNG, WEBP, AVIF · max 5 MB
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    onChange={handleBannerSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadProgress !== null}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#182032] px-3 py-2 text-xs font-semibold text-[#00B4D8] hover:bg-[#1e2940] disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadProgress !== null ? `Uploading ${uploadProgress}%` : 'Upload Banner'}
                  </button>
                </div>

                {uploadProgress !== null && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-[#00B4D8] transition-all"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                )}

                {form.bannerUrl && (
                  <p className="truncate text-[11px] text-emerald-300">
                    Uploaded: {form.bannerStoragePath || form.bannerUrl}
                  </p>
                )}
              </div>

              {/* Payment configuration */}
              {!editing && (
                <div className="rounded-xl bg-[#080D1A] p-4 space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <div>
                      <p className="text-xs font-semibold text-white">Paid Sponsorship</p>
                      <p className="text-[11px] text-white/50">
                        Disable only for TonJam house campaigns (recorded as not required).
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={form.paymentRequired}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, paymentRequired: e.target.checked }))
                      }
                      className="h-4 w-4 accent-[#00B4D8]"
                    />
                  </label>

                  {form.paymentRequired && (
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block space-y-1">
                        <span className="text-[11px] text-white/60">Amount</span>
                        <input
                          value={form.paymentAmount}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, paymentAmount: e.target.value }))
                          }
                          placeholder="10"
                          className="w-full rounded-xl bg-[#121620] px-3 py-2 text-sm text-white tabular-nums outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11px] text-white/60">Currency</span>
                        <select
                          value={form.paymentCurrency}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              paymentCurrency: e.target.value as 'GRAM' | 'JAM' | 'TON',
                            }))
                          }
                          className="w-full rounded-xl bg-[#121620] px-3 py-2 text-sm text-white outline-none"
                        >
                          <option value="GRAM">GRAM</option>
                          <option value="JAM">JAM</option>
                          <option value="TON">TON (Testnet)</option>
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <CampaignPreview
                title={form.title}
                description={form.description}
                advertiserName={form.advertiserName}
                ctaLabel={form.ctaLabel}
                badgeLabel={form.badgeLabel}
                bannerUrl={form.bannerUrl}
                destinationUrl={previewDest.isValid ? previewDest.normalizedUrl : form.destinationUrl}
                destinationType={previewDest.destinationType}
              />

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditor(false)}
                  className="rounded-xl bg-[#182032] px-4 py-2.5 text-xs font-semibold text-white/75 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving || uploadProgress !== null}
                  className="rounded-xl bg-[#00B4D8] px-5 py-2.5 text-xs font-semibold text-[#080D1A] hover:brightness-110 disabled:opacity-50"
                >
                  {isSaving ? 'Saving...' : editing ? 'Save Changes' : 'Create Campaign'}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Campaign list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-[#121620] p-10 text-center">
            <Sparkles className="mx-auto mb-3 h-8 w-8 text-white/25" />
            <p className="text-sm font-semibold text-white/70">No campaigns in this view</p>
            <p className="mt-1 text-xs text-white/45">
              Create a new sponsored campaign or switch the status filter above.
            </p>
          </div>
        ) : (
          filtered.map((c) => {
            const paymentCleared = isPaymentClearedForPublish(c.paymentStatus);
            const isExpiredWindow = c.endAtMs <= Date.now();
            const ctr =
              c.impressionsCount > 0
                ? ((c.clicksCount / c.impressionsCount) * 100).toFixed(1)
                : '0.0';
            const busy = busyId === c.id;

            return (
              <div
                key={c.id}
                className="rounded-2xl bg-[#121620] p-4 flex flex-col gap-4"
              >
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="relative h-24 sm:h-20 sm:w-44 shrink-0 overflow-hidden rounded-xl bg-[#080D1A]">
                    {c.bannerUrl ? (
                      <img
                        src={c.bannerUrl}
                        alt={c.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#00B4D8]/20 to-[#080D1A]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          STATUS_STYLE[c.status]
                        }`}
                      >
                        {c.status.replace('_', ' ')}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          PAYMENT_STYLE[c.paymentStatus] || PAYMENT_STYLE.unpaid
                        }`}
                      >
                        Payment: {c.paymentStatus.replace('_', ' ')}
                      </span>
                      <span className="rounded-md bg-[#182032] px-2 py-0.5 text-[10px] font-medium uppercase text-white/60">
                        {c.placement.replace('_', ' ')}
                      </span>
                      {isExpiredWindow && c.status !== 'archived' && (
                        <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-300">
                          Window Ended
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-bold text-white truncate">{c.title}</h4>
                      <span className="text-xs font-semibold text-white/75 tabular-nums">
                        {c.paymentRequired ? `${c.paymentAmount} ${c.paymentCurrency}` : 'House'}
                      </span>
                    </div>

                    <p className="text-xs text-white/55 truncate">
                      {c.advertiserName} · {c.destinationUrl}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-white/55 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(c.startAt).toLocaleDateString()} –{' '}
                        {new Date(c.endAt).toLocaleDateString()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Eye className="h-3.5 w-3.5" />
                        {(c.impressionsCount || 0).toLocaleString()} imp
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MousePointerClick className="h-3.5 w-3.5" />
                        {(c.clicksCount || 0).toLocaleString()} clicks ({ctr}%)
                      </span>
                      {c.paymentTxHash && (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <ShieldCheck className="h-3.5 w-3.5" />
                          TX {c.paymentTxHash.slice(0, 8)}...
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action controls — Editorial approval strictly separate from payment confirmation */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#080D1A] p-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#182032] px-2.5 py-1.5 text-[11px] font-medium text-white/85 hover:text-white"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>

                    {(c.status === 'pending_review' || c.status === 'draft') && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTransition(c, 'approved', 'approved (awaiting payment)')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve Editorial
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleTransition(c, 'rejected', 'rejected')}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      </>
                    )}

                    {!paymentCleared && c.status !== 'archived' && c.status !== 'rejected' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyTarget(c);
                            setTxHashInput(c.paymentTxHash || '');
                            setSenderWalletInput(c.paymentSenderWallet || '');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                        >
                          <BadgeDollarSign className="h-3.5 w-3.5" />
                          Verify Payment (Testnet)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setWaiverTarget(c);
                            setWaiverReason('');
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00B4D8]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#00B4D8] hover:bg-[#00B4D8]/25"
                        >
                          Grant House Waiver
                        </button>
                      </>
                    )}

                    {(c.status === 'approved' || c.status === 'paused') && (
                      <button
                        type="button"
                        disabled={busy || !paymentCleared || isExpiredWindow}
                        title={
                          !paymentCleared
                            ? 'Verify payment or grant house waiver before publishing.'
                            : isExpiredWindow
                              ? 'Extend end date before publishing.'
                              : 'Publish campaign to live carousels'
                        }
                        onClick={() =>
                          handleTransition(
                            c,
                            'active',
                            c.status === 'paused' ? 'resumed' : 'published'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#00B4D8] px-3 py-1.5 text-[11px] font-semibold text-[#080D1A] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {c.status === 'paused' ? 'Resume' : 'Publish'}
                      </button>
                    )}

                    {c.status === 'active' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleTransition(c, 'paused', 'paused')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-orange-300 hover:bg-orange-500/25 disabled:opacity-50"
                      >
                        <Pause className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {c.destinationType === 'external' && (
                      <a
                        href={c.destinationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-[#182032] px-2.5 py-1.5 text-[11px] text-white/70 hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {c.status !== 'archived' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleTransition(c, 'archived', 'archived')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#182032] px-2.5 py-1.5 text-[11px] text-white/60 hover:text-white disabled:opacity-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        Archive
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Verify Payment Modal (Testnet-only) */}
      {verifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleVerifyPayment}
            className="w-full max-w-md rounded-2xl bg-[#121620] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">Verify On-Chain Payment</h3>
                <p className="text-xs text-white/55">
                  TON Testnet (-3) verification only. Mainnet transactions are blocked.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="rounded-lg bg-[#182032] p-1.5 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#080D1A] p-3 text-xs text-white/75 space-y-1">
              <p className="font-semibold text-white">{verifyTarget.title}</p>
              <p className="tabular-nums">
                Expected: {verifyTarget.paymentAmount} {verifyTarget.paymentCurrency}
              </p>
              {verifyTarget.paymentReference && (
                <p className="font-mono text-[11px] text-[#00B4D8]">
                  Ref: {verifyTarget.paymentReference}
                </p>
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">TON Testnet Transaction Hash</span>
              <input
                required
                value={txHashInput}
                onChange={(e) => setTxHashInput(e.target.value)}
                placeholder="Paste verified tx hash..."
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs font-mono text-white outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Sender Wallet (optional)</span>
              <input
                value={senderWalletInput}
                onChange={(e) => setSenderWalletInput(e.target.value)}
                placeholder="kQ..."
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs font-mono text-white outline-none"
              />
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="rounded-xl bg-[#182032] px-4 py-2 text-xs font-semibold text-white/75"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isVerifyingTx}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-[#080D1A] disabled:opacity-50"
              >
                {isVerifyingTx ? 'Verifying...' : 'Verify Transaction'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* House Waiver Modal */}
      {waiverTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleGrantWaiver}
            className="w-full max-w-md rounded-2xl bg-[#121620] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-white">Grant House Waiver</h3>
                <p className="text-xs text-white/55">
                  Records payment as <span className="text-[#00B4D8]">not required</span> in the immutable audit log.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaiverTarget(null)}
                className="rounded-lg bg-[#182032] p-1.5 text-white/70 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] text-white/70">Mandatory Audit Reason</span>
              <textarea
                required
                minLength={5}
                rows={3}
                value={waiverReason}
                onChange={(e) => setWaiverReason(e.target.value)}
                placeholder="e.g., Official TonJam launch promotion approved by team"
                className="w-full rounded-xl bg-[#080D1A] px-3 py-2.5 text-xs text-white outline-none resize-none"
              />
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setWaiverTarget(null)}
                className="rounded-xl bg-[#182032] px-4 py-2 text-xs font-semibold text-white/75"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isWaiving || waiverReason.trim().length < 5}
                className="rounded-xl bg-[#00B4D8] px-4 py-2 text-xs font-semibold text-[#080D1A] disabled:opacity-50"
              >
                {isWaiving ? 'Recording...' : 'Record Waiver'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SponsoredCampaignManager;
