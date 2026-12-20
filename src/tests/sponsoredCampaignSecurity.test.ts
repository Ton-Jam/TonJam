import { describe, expect, it } from 'vitest';
import {
  canTransitionCampaignStatus,
  isCampaignEligibleToServe,
  isPaymentClearedForPublish,
  MAX_CAMPAIGN_BANNER_BYTES,
  normalizeLegacyCampaign,
  sanitizeCampaignDestinationUrl,
  validateCampaignBannerFile,
} from '@/services/campaignService';
import type { SponsoredCampaign } from '@/types';

const makeCampaign = (overrides: Partial<SponsoredCampaign> = {}): SponsoredCampaign => {
  const now = Date.now();
  return {
    id: 'camp_1',
    schemaVersion: 2,
    createdByUid: 'admin_1',
    createdByRole: 'admin',
    advertiserName: 'TonJam Partner',
    type: 'partner',
    title: 'Featured Release',
    description: 'Listen now on TonJam',
    ctaLabel: 'Explore',
    badgeLabel: 'SPONSORED',
    bannerUrl: 'https://firebasestorage.googleapis.com/v0/b/tonjam/o/banner.webp',
    destinationType: 'internal',
    destinationUrl: '/marketplace',
    placement: 'home_carousel',
    priority: 50,
    startAt: new Date(now - 3600_000).toISOString(),
    endAt: new Date(now + 86_400_000).toISOString(),
    startAtMs: now - 3600_000,
    endAtMs: now + 86_400_000,
    durationDays: 1,
    status: 'active',
    paymentRequired: true,
    paymentStatus: 'verified',
    paymentAmount: '10',
    paymentCurrency: 'GRAM',
    paymentNetwork: 'testnet',
    paymentTxHash: '0xverifiedtxhash123456',
    impressionsCount: 0,
    clicksCount: 0,
    createdAt: new Date(now - 3600_000).toISOString(),
    updatedAt: new Date(now).toISOString(),
    updatedByUid: 'admin_1',
    ...overrides,
  };
};

describe('Sponsored Campaign Security & Lifecycle', () => {
  describe('payment separation invariant', () => {
    it('blocks publishing unpaid campaigns even after editorial approval', () => {
      const check = canTransitionCampaignStatus('approved', 'active', 'unpaid');
      expect(check.allowed).toBe(false);
      expect(check.reason).toMatch(/unpaid/i);
    });

    it('blocks publishing campaigns with failed or pending payment', () => {
      expect(canTransitionCampaignStatus('approved', 'active', 'failed').allowed).toBe(false);
      expect(canTransitionCampaignStatus('approved', 'active', 'pending_verification').allowed).toBe(false);
    });

    it('allows publishing verified or explicitly waived house campaigns', () => {
      expect(isPaymentClearedForPublish('verified')).toBe(true);
      expect(isPaymentClearedForPublish('not_required')).toBe(true);
      expect(canTransitionCampaignStatus('approved', 'active', 'verified').allowed).toBe(true);
      expect(canTransitionCampaignStatus('approved', 'active', 'not_required').allowed).toBe(true);
    });

    it('blocks illegal lifecycle jumps', () => {
      expect(canTransitionCampaignStatus('pending_review', 'active', 'unpaid').allowed).toBe(false);
      expect(canTransitionCampaignStatus('archived', 'active', 'verified').allowed).toBe(false);
    });
  });

  describe('destination URL sanitization', () => {
    it('accepts safe internal paths and HTTPS URLs', () => {
      expect(sanitizeCampaignDestinationUrl('/marketplace')).toEqual({
        isValid: true,
        destinationType: 'internal',
        normalizedUrl: '/marketplace',
      });
      const ext = sanitizeCampaignDestinationUrl('https://tonjam.app/drop');
      expect(ext.isValid).toBe(true);
      expect(ext.destinationType).toBe('external');
    });

    it('blocks dangerous URL schemes and protocol-relative URLs', () => {
      expect(sanitizeCampaignDestinationUrl('javascript:alert(1)').isValid).toBe(false);
      expect(sanitizeCampaignDestinationUrl('data:text/html,<script>alert(1)</script>').isValid).toBe(false);
      expect(sanitizeCampaignDestinationUrl('vbscript:msgbox(1)').isValid).toBe(false);
      expect(sanitizeCampaignDestinationUrl('file:///etc/passwd').isValid).toBe(false);
      expect(sanitizeCampaignDestinationUrl('//evil.example/phish').isValid).toBe(false);
    });
  });

  describe('banner upload validation', () => {
    it('accepts valid JPEG, PNG, WEBP, and AVIF images under 5MB', () => {
      const file = new File([new Uint8Array(1024)], 'banner.webp', { type: 'image/webp' });
      expect(validateCampaignBannerFile(file).isValid).toBe(true);
    });

    it('rejects unsupported MIME types like SVG and PDF', () => {
      const svg = new File(['<svg></svg>'], 'xss.svg', { type: 'image/svg+xml' });
      expect(validateCampaignBannerFile(svg).isValid).toBe(false);
      const pdf = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
      expect(validateCampaignBannerFile(pdf).isValid).toBe(false);
    });

    it('rejects files larger than 5MB and mismatched extensions', () => {
      const big = new File([new Uint8Array(MAX_CAMPAIGN_BANNER_BYTES + 1)], 'huge.png', {
        type: 'image/png',
      });
      expect(validateCampaignBannerFile(big).isValid).toBe(false);

      const badExt = new File([new Uint8Array(128)], 'shell.html', { type: 'image/png' });
      expect(validateCampaignBannerFile(badExt).isValid).toBe(false);
    });
  });

  describe('carousel eligibility rules', () => {
    it('serves active, verified, in-window campaigns matching placement', () => {
      const now = Date.now();
      expect(isCampaignEligibleToServe(makeCampaign(), 'home_carousel', now)).toBe(true);
      expect(isCampaignEligibleToServe(makeCampaign({ placement: 'all' }), 'discover_feed', now)).toBe(true);
    });

    it('hides paused, expired, scheduled-future, unpaid, and wrong-placement campaigns', () => {
      const now = Date.now();
      expect(isCampaignEligibleToServe(makeCampaign({ status: 'paused' }), 'home_carousel', now)).toBe(false);
      expect(isCampaignEligibleToServe(makeCampaign({ status: 'approved' }), 'home_carousel', now)).toBe(false);
      expect(isCampaignEligibleToServe(makeCampaign({ paymentStatus: 'unpaid' }), 'home_carousel', now)).toBe(false);
      expect(isCampaignEligibleToServe(makeCampaign({ endAtMs: now - 1000 }), 'home_carousel', now)).toBe(false);
      expect(isCampaignEligibleToServe(makeCampaign({ startAtMs: now + 60_000 }), 'home_carousel', now)).toBe(false);
      expect(isCampaignEligibleToServe(makeCampaign({ placement: 'discover_feed' }), 'home_carousel', now)).toBe(false);
    });
  });

  describe('legacy campaign normalization', () => {
    it('never marks legacy approved records as paid without a transaction hash', () => {
      const normalized = normalizeLegacyCampaign(
        'old_1',
        {
          title: 'Legacy Drop',
          artistName: 'DJ Old',
          status: 'approved',
          imageUrl: 'https://example.com/banner.jpg',
          paymentAmount: '5',
          durationDays: 7,
        },
        'sponsoredContent'
      );
      expect(normalized.paymentStatus).toBe('unpaid');
      expect(normalized.status).toBe('approved');
      expect(normalized.sourceLegacyCollection).toBe('sponsoredContent');
    });

    it('marks expired legacy campaigns as expired', () => {
      const normalized = normalizeLegacyCampaign(
        'old_exp',
        {
          title: 'Old Expired',
          status: 'approved',
          startDate: '2023-01-01T00:00:00.000Z',
          endDate: '2023-01-08T00:00:00.000Z',
        },
        'sponsoredContent',
        Date.now()
      );
      expect(normalized.status).toBe('expired');
    });
  });
});
