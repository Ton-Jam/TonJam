import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import Discover from '@/pages/Discover';
import { MarketplaceSectionHeader } from '@/components/marketplace/MarketplaceSectionHeader';
import { MarketplaceHeader } from '@/components/marketplace/MarketplaceHeader';
import { VerticalSectionListModal } from '@/components/common/VerticalSectionListModal';
import { TonJamHeader } from '@/components/unified/TonJamHeader';
import { BottomSheet } from '@/components/unified/BottomSheet';
import { ArtistLeaderboard } from '@/components/ArtistLeaderboard';
import { HomeHero } from '@/components/home/HomeHero';
import { TrendingMusicSection } from '@/components/home/TrendingMusicSection';
import { EarnTJSection } from '@/components/home/EarnTJSection';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: '/discover' }),
}));

vi.mock('@/contexts/AudioContext', () => ({
  useAudio: () => ({
    allTracks: [
      {
        id: 't-1',
        songId: 's-1',
        title: 'Horizon Beats',
        artist: 'Klara Synth',
        artistId: 'a-1',
        coverUrl: 'https://example.com/c.jpg',
        audioUrl: 'https://example.com/a.mp3',
        duration: 180,
        genre: 'Electronic',
        playCount: 100,
        createdAt: '2026-01-01',
      },
    ],
    allNFTs: [],
    artists: [],
    playlists: [],
    playTrack: vi.fn(),
    currentTrack: null,
    isPlaying: false,
    likedTrackIds: [],
    toggleLikeTrack: vi.fn(),
    followedUserIds: [],
    toggleFollowUser: vi.fn(),
    setOptionsTrack: vi.fn(),
    addNotification: vi.fn(),
    jamTrack: vi.fn(),
    addToQueue: vi.fn(),
    setTrackToAddToPlaylist: vi.fn(),
    downloadTrackForOffline: vi.fn().mockResolvedValue(undefined),
    isTrackCached: vi.fn().mockResolvedValue(false),
    deleteCachedTrack: vi.fn().mockResolvedValue(undefined),
    recentlyPlayed: [],
    userProfile: { uid: 'u-1', name: 'Alex', jamBalance: 120 },
    tasks: [],
    isLoading: false,
  }),
}));

vi.mock('@/contexts/WalletContext', () => ({
  useOptionalWallet: () => ({
    address: '',
    isConnected: false,
    connectWallet: vi.fn(),
  }),
}));

vi.mock('@tonconnect/ui-react', () => ({
  useTonAddress: () => '',
  useTonConnectUI: () => [{ connected: false, openModal: vi.fn() }],
}));

vi.mock('@/components/NotificationBell', () => ({
  default: () => <button type="button" aria-label="Notifications" />,
}));

vi.mock('@/components/TonPriceChart', () => ({
  TonPriceChart: () => <div data-testid="ton-price-chart" />,
}));

vi.mock('@/components/FeaturedArtistCard', () => ({
  FeaturedArtistCard: () => <div data-testid="featured-artist-card" />,
}));

vi.mock('@/components/QRScanner', () => ({
  default: () => null,
}));

vi.mock('@/hooks/useSearchHistory', () => ({
  useSearchHistory: () => ({
    history: [],
    addSearch: vi.fn(),
    removeSearch: vi.fn(),
    clearHistory: vi.fn(),
  }),
}));

vi.mock('@/hooks/useTrendingSearches', () => ({
  useTrendingSearches: () => ({ trending: [] }),
}));

vi.mock('@/lib/firebase', () => ({
  db: {},
  auth: {},
  handleFirestoreError: vi.fn(),
  OperationType: { LIST: 'list' },
}));

vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  return {
    ...actual,
    collection: vi.fn(),
    query: vi.fn(),
    where: vi.fn(),
    getDocs: vi.fn().mockResolvedValue({ docs: [] }),
  };
});

describe('Discovery Header & Clean Global Section Headings', () => {
  it('renders Discover page without a back arrow button', () => {
    render(<Discover />);
    expect(screen.getByText('Discover Music')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Go back/i })).toBeNull();
  });

  it('omits subheadings across global section and header components', () => {
    render(
      <div>
        <MarketplaceHeader
          searchTerm=""
          onSearchChange={vi.fn()}
          onMintClick={vi.fn()}
        />
        <MarketplaceSectionHeader
          title="Featured Music NFTs"
          supportingLabel="Spotlight releases and verified editions on TON"
        />
        <VerticalSectionListModal
          isOpen={true}
          onClose={vi.fn()}
          title="Trending Music"
          subtitle="Top-streamed tracks across TonJam this week"
          items={[]}
          renderItem={() => null}
        />
        <TonJamHeader
          title="Earn TJ"
          subtitle="Complete tasks. Earn rewards."
        />
        <BottomSheet
          isOpen={true}
          onClose={vi.fn()}
          title="Task Details"
          subtitle="Daily · Reward Details"
        >
          <div>Body</div>
        </BottomSheet>
        <ArtistLeaderboard
          title="Artist Leaderboard"
          description="Top performing creators ranked by NFT sales volume"
          artists={[]}
        />
        <HomeHero />
        <TrendingMusicSection />
        <EarnTJSection />
      </div>
    );

    expect(screen.getByText('NFT Marketplace')).toBeInTheDocument();
    expect(screen.queryByText('Discover, collect and trade music NFTs on TON.')).toBeNull();

    expect(screen.getByText('Featured Music NFTs')).toBeInTheDocument();
    expect(screen.queryByText('Spotlight releases and verified editions on TON')).toBeNull();

    expect(screen.getByText('Trending Music')).toBeInTheDocument();
    expect(screen.queryByText('Top-streamed tracks across TonJam this week')).toBeNull();

    expect(screen.getByText('Earn TJ')).toBeInTheDocument();
    expect(screen.queryByText('Complete tasks. Earn rewards.')).toBeNull();

    expect(screen.getByText('Task Details')).toBeInTheDocument();
    expect(screen.queryByText('Daily · Reward Details')).toBeNull();

    expect(screen.getByText('Artist Leaderboard')).toBeInTheDocument();
    expect(screen.queryByText(/Top performing creators ranked by NFT sales volume/i)).toBeNull();

    expect(screen.getByText("What's up, Jammies?")).toBeInTheDocument();
    expect(screen.queryByText(/Welcome back, Alex/i)).toBeNull();

    expect(screen.getByText('Trending Tracks')).toBeInTheDocument();
    expect(screen.queryByText('Top-streamed music by the community this week')).toBeNull();

    expect(screen.getByText(/Earn up to .* TJ Today/i)).toBeInTheDocument();
    expect(screen.queryByText('Keep daily alignment rewards streaming')).toBeNull();
  });
});
