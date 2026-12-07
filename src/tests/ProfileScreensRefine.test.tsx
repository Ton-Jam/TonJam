import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import fs from 'fs';
import path from 'path';

if (typeof Element !== 'undefined' && !Element.prototype.scrollTo) {
  Element.prototype.scrollTo = vi.fn();
}

vi.mock('@tonconnect/ui-react', () => ({
  useTonAddress: () => '',
  useTonConnectUI: () => [{ connected: false }, vi.fn()],
  useTonWallet: () => null,
}));

vi.mock('@/contexts/AudioContext', () => ({
  useAudio: () => ({
    addNotification: vi.fn(),
    addToQueue: vi.fn(),
    likedTrackIds: [],
    toggleLikeTrack: vi.fn(),
    userProfile: { uid: 'user-1', name: 'TonJam Explorer', username: 'tonjam' },
    setUserProfile: vi.fn(),
    currentTrack: null,
    isPlaying: false,
    playTrack: vi.fn(),
    playAll: vi.fn(),
    togglePlay: vi.fn(),
    allTracks: [],
  }),
}));

import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { ProfileHeader as LegacyProfileHeader } from '@/pages/Profile/ProfileHeader';
import { ProfileTabs } from '@/components/profile/ProfileTabs';
import { MusicNftCard } from '@/components/profile/MusicNftCard';
import { MusicNftGallery } from '@/components/profile/MusicNftGallery';
import { ListenStreakIndicator } from '@/components/profile/ListenStreakIndicator';

describe('Profile Screens No Back Navigation & Clean Borderless Backdrop Removal', () => {
  it('renders ProfileHeader without a back button and with transparent backdrop', () => {
    const { container } = render(
      <MemoryRouter>
        <ProfileHeader
          user={{
            uid: 'user-1',
            name: 'TonJam Artist',
            username: 'tonjamartist',
            avatar: 'https://example.com/avatar.jpg',
            bannerUrl: 'https://example.com/banner.jpg',
            bio: 'Exploring on-chain audio',
            walletAddress: 'EQC1234567890ABCDEF',
            followers: 120,
            following: 42,
            earnings: 0,
            tjBalance: 500,
          }}
          isOwnProfile={true}
        />
      </MemoryRouter>
    );

    expect(screen.queryByLabelText(/go back/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /back/i })).toBeNull();

    const rootEl = container.firstElementChild as HTMLElement;
    expect(rootEl.className).toContain('bg-transparent');
    expect(rootEl.innerHTML).not.toContain('bg-zinc-900');
  });

  it('renders legacy ProfileHeader without any floating back button', () => {
    const { container } = render(
      <MemoryRouter>
        <LegacyProfileHeader
          profile={{
            uid: 'user-2',
            name: 'Collector One',
            username: 'collector_one',
            avatar: 'https://example.com/avatar.jpg',
            bannerUrl: 'https://example.com/banner.jpg',
            bio: 'Collector bio',
            memberSince: 'January 2026',
            walletAddress: 'EQC1234567890',
            isSpotifyVerified: false,
            isArtistVerified: false,
            verificationStatus: 'none',
            followers: 10,
            following: 5,
            monthlyListeners: 0,
            totalStreams: 0,
            nftsOwned: 2,
            nftsSold: 0,
            playlistsCount: 1,
            tjPoints: 100,
          }}
          onOpenSettings={vi.fn()}
          onEditCover={vi.fn()}
          onEditAvatar={vi.fn()}
        />
      </MemoryRouter>
    );

    expect(screen.queryByLabelText(/go back/i)).toBeNull();
    expect(screen.queryByTitle(/go back/i)).toBeNull();
    const rootEl = container.firstElementChild as HTMLElement;
    expect(rootEl.className).toContain('bg-transparent');
  });

  it('renders MusicNftCard without outer backdrop or outer border, placing outline strictly on cover artwork', () => {
    const { container } = render(
      <MemoryRouter>
        <MusicNftCard
          nft={{
            id: 'nft-1',
            trackId: 'track-1',
            owner: 'EQC1234567890ABCDEF',
            title: 'Genesis Frequency',
            artist: 'Synth Wave',
            creator: 'Synth Wave',
            imageUrl: 'https://example.com/nft.jpg',
            price: '2.5',
            edition: '#1 / 1',
            rarity: 'Rare',
          }}
        />
      </MemoryRouter>
    );

    const card = container.firstElementChild as HTMLElement;
    expect(card.className).toContain('bg-transparent');
    expect(card.className).toContain('border-0');
    expect(card.className).toContain('shadow-none');
    expect(card.className).not.toContain('bg-zinc-900');

    const artworkWrapper = card.querySelector('.aspect-square') as HTMLElement;
    expect(artworkWrapper).not.toBeNull();
    expect(artworkWrapper.className).toContain('border');
    expect(artworkWrapper.className).toContain('border-white/10');
  });

  it('renders ProfileTabs and MusicNftGallery filters with transparent outline pills for inactive tabs/filters', () => {
    render(
      <MemoryRouter>
        <ProfileTabs activeTab="overview" onChangeTab={vi.fn()} />
        <MusicNftGallery nfts={[]} isOwnProfile={true} />
      </MemoryRouter>
    );

    const inactiveTab = screen.getByRole('button', { name: 'Tracks' });
    expect(inactiveTab.className).toContain('filter-silver-border');
    expect(inactiveTab.className).toContain('bg-transparent');
    expect(inactiveTab.className).toContain('border');

    const activeTab = screen.getByRole('button', { name: 'Overview' });
    expect(activeTab.className).toContain('bg-[#00A3FF]');

    const rareFilter = screen.getByRole('button', { name: /rare/i });
    expect(rareFilter.className).toContain('filter-silver-border');
    expect(rareFilter.className).toContain('bg-transparent');
    expect(rareFilter.className).toContain('border');
  });

  it('renders ListenStreakIndicator without blur-3xl orbs or bg-zinc-900 card backdrops', () => {
    const { container } = render(
      <MemoryRouter>
        <ListenStreakIndicator isOwnProfile={true} />
      </MemoryRouter>
    );

    expect(container.innerHTML).not.toContain('blur-3xl');
    expect(container.innerHTML).not.toContain('bg-zinc-900/85');
    expect(container.innerHTML).not.toContain('bg-zinc-900/80');
  });

  it('enforces no back buttons and backdrop-free cards across all profile pages and widgets', () => {
    const profilePagesWithNoBack = [
      'src/components/profile/ProfileHeader.tsx',
      'src/pages/Profile/ProfilePage.tsx',
      'src/pages/ArtistProfile/index.tsx',
      'src/pages/EditProfile.tsx',
    ];

    for (const relPath of profilePagesWithNoBack) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
      expect(content).toContain('showBack={false}');
      expect(content).not.toContain('showBack={true}');
    }

    const legacyHeaderContent = fs.readFileSync(
      path.resolve(process.cwd(), 'src/pages/Profile/ProfileHeader.tsx'),
      'utf-8'
    );
    expect(legacyHeaderContent).not.toContain('TonJamBackArrow');
    expect(legacyHeaderContent).not.toContain('aria-label="Go back"');

    const backdropFreeProfileFiles = [
      'src/pages/EditProfile.tsx',
      'src/pages/ArtistProfile/index.tsx',
      'src/pages/Profile/ProfilePage.tsx',
      'src/pages/ProfileScreen.tsx',
      'src/components/profile/UserProfileContent.tsx',
      'src/components/profile/ArtistProfileContent.tsx',
      'src/components/profile/MusicNftGallery.tsx',
      'src/components/analytics/ArtistAnalyticsDashboard.tsx',
      'src/components/BadgeSystem.tsx',
      'src/components/profile/ProfileStats.tsx',
      'src/components/profile/QuickActions.tsx',
      'src/components/profile/TonWalletVerification.tsx',
      'src/components/profile/OverviewTab.tsx',
      'src/components/profile/AboutTab.tsx',
      'src/components/profile/ActivityChart.tsx',
      'src/components/profile/TracksTab.tsx',
      'src/components/profile/NFTTab.tsx',
      'src/components/profile/PlaylistTab.tsx',
      'src/components/profile/ActivityTab.tsx',
      'src/components/profile/ArtistDashboardCard.tsx',
      'src/components/profile/ArtistAnalyticsSection.tsx',
      'src/pages/Profile/ProfileStats.tsx',
      'src/pages/Profile/ProfileTabs.tsx',
      'src/pages/Profile/artist/DashboardButton.tsx',
      'src/pages/Profile/artist/EarningsCard.tsx',
      'src/pages/Profile/artist/AnalyticsCard.tsx',
      'src/pages/Profile/artist/UploadTrackButton.tsx',
      'src/pages/Profile/artist/MintNFTButton.tsx',
      'src/pages/Profile/shared/PlaylistSection.tsx',
      'src/pages/Profile/shared/AlbumsSection.tsx',
      'src/pages/Profile/shared/TracksSection.tsx',
      'src/pages/Profile/shared/NFTSection.tsx',
      'src/pages/Profile/shared/AboutSection.tsx',
      'src/pages/Profile/shared/PostsSection.tsx',
      'src/pages/Profile/user/LibraryCard.tsx',
      'src/pages/Profile/user/ActivityCard.tsx',
      'src/pages/Profile/user/RewardsCard.tsx',
      'src/pages/Profile/visitor/VisitorActions.tsx',
      'src/pages/Profile/visitor/SupportArtist.tsx',
      'src/pages/ArtistProfile/sections/OverviewTab.tsx',
      'src/pages/ArtistProfile/sections/DiscographyTab.tsx',
    ];

    for (const relPath of backdropFreeProfileFiles) {
      const content = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');
      expect(content).not.toContain('bg-[#101A3B]');
      expect(content).not.toContain('bg-zinc-900/75');
      expect(content).not.toContain('bg-zinc-900/80');
      expect(content).not.toContain('bg-zinc-900/85');
      expect(content).not.toContain('bg-zinc-900/90');
      expect(content).not.toContain('blur-3xl');
      expect(content).not.toContain('blur-[140px]');
      expect(content).not.toContain('blur-[150px]');
    }
  });
});
