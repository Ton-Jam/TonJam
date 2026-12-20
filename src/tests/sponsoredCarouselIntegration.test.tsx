import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { SponsoredCampaign } from '@/types';

const mockNavigate = vi.fn();
const mockTrackEvent = vi.fn();
let mockCampaignList: SponsoredCampaign[] = [];

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('@/services/campaignService', async () => {
  const actual = await vi.importActual<typeof import('@/services/campaignService')>(
    '@/services/campaignService'
  );
  return {
    ...actual,
    subscribeActiveCampaigns: (_placement: string, cb: (items: SponsoredCampaign[]) => void) => {
      cb(mockCampaignList);
      return () => {};
    },
    trackCampaignEvent: (...args: unknown[]) => mockTrackEvent(...args),
  };
});

vi.mock('@/components/common/LazyArtworkImage', () => ({
  default: ({ src, alt, className }: { src: string; alt: string; className?: string }) => (
    <img src={src} alt={alt} className={className} />
  ),
}));

import { SponsoredBannerCarousel } from '@/components/home/SponsoredBannerCarousel';

const buildCampaign = (id: string, overrides: Partial<SponsoredCampaign> = {}): SponsoredCampaign => {
  const now = Date.now();
  return {
    id,
    schemaVersion: 2,
    createdByUid: 'admin_1',
    createdByRole: 'admin',
    advertiserName: 'Partner Studio',
    type: 'partner',
    title: `Campaign ${id}`,
    description: 'Featured drop on TonJam',
    ctaLabel: 'Open Drop',
    badgeLabel: 'SPONSORED',
    bannerUrl: 'https://firebasestorage.googleapis.com/v0/b/tonjam/o/test.webp',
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
    paymentTxHash: '0xabc123',
    impressionsCount: 0,
    clicksCount: 0,
    createdAt: new Date(now - 3600_000).toISOString(),
    updatedAt: new Date(now).toISOString(),
    updatedByUid: 'admin_1',
    ...overrides,
  };
};

describe('SponsoredBannerCarousel Integration', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mockNavigate.mockClear();
    mockTrackEvent.mockClear();
    mockCampaignList = [];
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('hides cleanly when no active campaigns are returned (no hardcoded placeholders)', () => {
    mockCampaignList = [];
    const { container } = render(
      <MemoryRouter>
        <SponsoredBannerCarousel />
      </MemoryRouter>
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders active verified campaigns with responsive landscape banner classes', () => {
    mockCampaignList = [
      buildCampaign('alpha', { title: 'Alpha Drop', advertiserName: 'Wave Labs' }),
    ];
    render(
      <MemoryRouter>
        <SponsoredBannerCarousel />
      </MemoryRouter>
    );
    expect(screen.getByText('Alpha Drop')).toBeTruthy();
    expect(screen.getByText('Wave Labs')).toBeTruthy();
    const card = screen.getByRole('button', { name: /Alpha Drop/i });
    expect(card.className).toContain('aspect-[16/7]');
    expect(card.className).not.toContain('border ');
    expect(mockTrackEvent).toHaveBeenCalledWith('alpha', 'impression', 'home_carousel');
  });

  it('navigates internally and opens external links safely with noopener,noreferrer', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    mockCampaignList = [
      buildCampaign('int', {
        title: 'Internal Drop',
        destinationType: 'internal',
        destinationUrl: '/track/123',
      }),
      buildCampaign('ext', {
        title: 'External Drop',
        destinationType: 'external',
        destinationUrl: 'https://tonjam.app/event',
      }),
    ];
    render(
      <MemoryRouter>
        <SponsoredBannerCarousel />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: /Internal Drop/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/track/123');
    expect(mockTrackEvent).toHaveBeenCalledWith('int', 'click', 'home_carousel');

    fireEvent.click(screen.getByRole('button', { name: /External Drop/i }));
    expect(openSpy).toHaveBeenCalledWith(
      'https://tonjam.app/event',
      '_blank',
      'noopener,noreferrer'
    );
    expect(mockTrackEvent).toHaveBeenCalledWith('ext', 'click', 'home_carousel');
  });

  it('auto-rotates slides and updates active dot indicator', () => {
    mockCampaignList = [
      buildCampaign('one', { title: 'First Campaign' }),
      buildCampaign('two', { title: 'Second Campaign' }),
    ];
    render(
      <MemoryRouter>
        <SponsoredBannerCarousel />
      </MemoryRouter>
    );

    const dot1 = screen.getByRole('button', { name: 'Show slide 1' });
    const dot2 = screen.getByRole('button', { name: 'Show slide 2' });
    expect(dot1.className).toContain('w-4');

    act(() => {
      vi.advanceTimersByTime(4600);
    });

    expect(dot2.className).toContain('w-4');
  });
});
