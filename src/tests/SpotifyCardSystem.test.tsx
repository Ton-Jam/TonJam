import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MusicCard } from '@/components/common/MusicCard';
import { HorizontalShelf } from '@/components/common/HorizontalShelf';
import { RecommendedForYouSection } from '@/components/home/RecommendedForYouSection';
import HomePage from '@/pages/HomePage';
import { Track, Artist, Playlist, NFTItem } from '@/types';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: '/' }),
  NavLink: ({ children, to }: any) => <a href={to}>{children}</a>,
  Link: ({ children, to }: any) => <a href={to}>{children}</a>,
}));

const mockPlayTrack = vi.fn();
const mockTogglePlay = vi.fn();
const mockRecordListeningActivity = vi.fn();

const sampleTracks: Track[] = [
  {
    id: 'track-1',
    songId: 'song-1',
    title: 'Neon Horizon',
    artist: 'Aria Nova',
    artistId: 'artist-1',
    artistVerified: true,
    coverUrl: 'https://example.com/track-1.jpg',
    audioUrl: 'https://example.com/track-1.mp3',
    duration: 195,
    genre: 'Electronic',
    playCount: 320,
    isNFT: false,
    createdAt: 1700000000000,
  },
  {
    id: 'track-2',
    songId: 'song-2',
    title: 'Velvet Pulse',
    artist: 'Klara Synth',
    artistId: 'artist-2',
    artistVerified: true,
    coverUrl: 'https://example.com/track-2.jpg',
    audioUrl: 'https://example.com/track-2.mp3',
    duration: 210,
    genre: 'Pop',
    playCount: 280,
    isNFT: true,
    price: '4.5 TON',
    createdAt: 1700000001000,
  },
];

const sampleNFT: NFTItem = {
  id: 'nft-1',
  trackId: 'track-2',
  title: 'Velvet Pulse Edition',
  creator: 'Klara Synth',
  artist: 'Klara Synth',
  artistId: 'artist-2',
  artistVerified: true,
  owner: 'UQ_OWNER',
  price: '4.5 TON',
  imageUrl: 'https://example.com/nft-1.jpg',
  audioUrl: 'https://example.com/track-2.mp3',
  edition: '1/10',
  supply: 10,
  listingType: 'fixed',
};

const sampleArtists: Artist[] = [
  {
    uid: 'artist-1',
    name: 'Aria Nova',
    avatarUrl: 'https://example.com/artist-1.jpg',
    verified: true,
    followers: 1200,
    monthlyListeners: 4500,
    genre: 'Electronic',
  },
];

const samplePlaylists: Playlist[] = [
  {
    id: 'pl-1',
    title: 'Night Drive TON',
    creator: 'TonJam Editorial',
    coverUrl: 'https://example.com/pl-1.jpg',
    trackCount: 12,
    trackIds: ['track-1', 'track-2'],
  },
];

let mockSmartRecTracks: Track[] = [sampleTracks[0]];

vi.mock('@/hooks/useSmartRecommendations', () => ({
  useSmartRecommendations: () => ({
    recommendedTracks: mockSmartRecTracks,
    recommendedArtists: sampleArtists,
    isLoading: false,
    recordListeningActivity: mockRecordListeningActivity,
  }),
}));

vi.mock('@/services/recommendationService', () => ({
  recordListeningActivity: (...args: any[]) => mockRecordListeningActivity(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'user-1', displayName: 'Alex' },
    userProfile: { uid: 'user-1', name: 'Alex' },
    role: 'listener',
  }),
}));

vi.mock('@/contexts/AudioContext', () => ({
  useAudio: () => ({
    playTrack: mockPlayTrack,
    togglePlay: mockTogglePlay,
    currentTrack: null,
    isPlaying: false,
    allTracks: sampleTracks,
    allNFTs: [sampleNFT],
    artists: sampleArtists,
    playlists: samplePlaylists,
    recentlyPlayed: [sampleTracks[0]],
    likedTrackIds: [],
    followedUserIds: [],
    userProfile: { uid: 'user-1', name: 'Alex' },
    playlistFolders: [],
    movePlaylistToFolder: vi.fn(),
    deletePlaylist: vi.fn(),
    toggleLikeTrack: vi.fn(),
    toggleFollowUser: vi.fn(),
    setOptionsTrack: vi.fn(),
  }),
}));

vi.mock('@/components/home/SponsoredBannerCarousel', () => ({
  SponsoredBannerCarousel: () => (
    <section aria-label="Sponsored Music">
      <h2>Sponsored Music</h2>
    </section>
  ),
}));

describe('Spotify-Inspired Free-Floating Card System & Home Shelves', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSmartRecTracks = [sampleTracks[0]];
  });

  it('renders MusicCard with borderless outer card, subtle 1px outline on cover art, inner padding, zero backdrop-blur, and zero shadows', () => {
    const onPlay = vi.fn();
    const onClick = vi.fn();
    const { container } = render(
      <MusicCard
        id="track-1"
        title="Neon Horizon"
        artist="Aria Nova"
        artistVerified={true}
        imageUrl="https://example.com/track-1.jpg"
        type="track"
        layout="shelf"
        onPlay={onPlay}
        onClick={onClick}
      />
    );

    const card = container.firstElementChild as HTMLElement;
    expect(card.className).toContain('bg-transparent');
    expect(card.className).toContain('border-0');
    expect(card.className).not.toContain('border-white/10');
    expect(card.className).toContain('p-2');
    expect(card.className).toContain('shadow-none');
    expect(card.className).not.toContain('backdrop-blur');
    expect(card.className).not.toContain('border-2');

    const artwork = card.querySelector('.aspect-square') as HTMLElement;
    expect(artwork).not.toBeNull();
    expect(artwork.className).toContain('border');
    expect(artwork.className).toContain('border-white/10');
    expect(artwork.className).not.toContain('border-2');

    const playBtn = screen.getByRole('button', { name: 'Play' });
    expect(playBtn.querySelector('svg')?.getAttribute('class')).toContain('h-[14px] w-[14px]');
    fireEvent.click(playBtn);
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders MusicCard Buy button as a borderless 27px pill and stops propagation to card click', () => {
    const onPlay = vi.fn();
    const onAction = vi.fn();
    render(
      <MusicCard
        id="nft-1"
        title="Velvet Pulse Edition"
        artist="Klara Synth"
        price="4.5"
        type="nft"
        layout="shelf"
        onClick={onPlay}
        onPlay={onPlay}
        onAction={onAction}
        actionLabel="Buy"
      />
    );

    const buyBtn = screen.getByRole('button', { name: 'Buy' });
    expect(buyBtn.className).toContain('rounded-full');
    expect(buyBtn.className).toContain('h-[27px]');
    expect(buyBtn.className).toContain('min-h-[27px]');
    expect(buyBtn.className).toContain('border-0');

    fireEvent.click(buyBtn);
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onPlay).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Velvet Pulse Edition'));
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('renders HorizontalShelf free-floating with heading, optional subtitle, hidden scrollbar, and See All action', () => {
    const onSeeAll = vi.fn();
    const { container } = render(
      <HorizontalShelf
        title="Recommended for You"
        subtitle="Music picked for your next vibe."
        onSeeAll={onSeeAll}
      >
        <MusicCard
          id="track-1"
          title="Neon Horizon"
          artist="Aria Nova"
          type="track"
          layout="shelf"
        />
      </HorizontalShelf>
    );

    const section = container.firstElementChild as HTMLElement;
    expect(section.className).toContain('bg-transparent');
    expect(section.className).toContain('border-0');
    expect(screen.getByText('Recommended for You')).toBeInTheDocument();
    expect(screen.getByText('Music picked for your next vibe.')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /See All Recommended for You/i }));
    expect(onSeeAll).toHaveBeenCalledTimes(1);
  });

  it('renders RecommendedForYouSection using recommendations and falls back to available tracks when recommendations are empty', () => {
    const { rerender } = render(<RecommendedForYouSection />);
    expect(screen.getByText('Recommended for You')).toBeInTheDocument();
    expect(screen.getByText('Music picked for your next vibe.')).toBeInTheDocument();
    expect(screen.getByText('Neon Horizon')).toBeInTheDocument();

    mockSmartRecTracks = [];
    rerender(<RecommendedForYouSection />);
    expect(screen.getByText('Velvet Pulse')).toBeInTheDocument();

    const playButtons = screen.getAllByRole('button', { name: 'Play' });
    fireEvent.click(playButtons[1]);
    expect(mockPlayTrack).toHaveBeenCalledWith(sampleTracks[1]);
    expect(mockRecordListeningActivity).toHaveBeenCalledWith('user-1', sampleTracks[1]);

    fireEvent.click(screen.getByText('Velvet Pulse'));
    expect(mockPlayTrack).toHaveBeenCalledTimes(2);
    expect(mockPlayTrack).toHaveBeenLastCalledWith(sampleTracks[1]);
    expect(mockRecordListeningActivity).toHaveBeenLastCalledWith('user-1', sampleTracks[1]);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('renders all 7 independent free-floating shelves on HomePage in order', () => {
    render(<HomePage />);

    const expectedHeadings = [
      'Sponsored Music',
      'Recommended for You',
      'Recently Played',
      'Trending Tracks',
      'Trending Music NFTs',
      'Popular Artists',
      'Recommended Playlists',
    ];

    const headingElements = expectedHeadings.map((heading) => screen.getByText(heading));
    headingElements.forEach((el) => {
      expect(el).toBeInTheDocument();
    });

    for (let i = 0; i < headingElements.length - 1; i++) {
      expect(
        headingElements[i].compareDocumentPosition(headingElements[i + 1]) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    }
  });
});
