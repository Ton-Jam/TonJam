import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ExploreList from '@/pages/ExploreList';
import { VerticalSectionListModal } from '@/components/common/VerticalSectionListModal';
import { JamSpaceMain } from '@/pages/JamSpace';

const mockNavigate = vi.fn();
const mockRefreshFeed = vi.fn();
const mockSetActiveTab = vi.fn();
const mockPlayTrack = vi.fn();
const mockTogglePlay = vi.fn();

const sampleTracks = [
  {
    id: 'tr-1',
    songId: 'tr-1',
    title: 'Neon Drift',
    artist: 'Luna Wave',
    genre: 'Electronic',
    playCount: 520,
    createdAt: '2026-04-02T10:00:00Z',
    coverUrl: 'https://example.com/1.jpg',
    audioUrl: 'https://example.com/1.mp3',
  },
  {
    id: 'tr-2',
    songId: 'tr-2',
    title: 'Midnight Bass',
    artist: 'Kairo',
    genre: 'Hip Hop',
    playCount: 910,
    createdAt: '2026-04-05T10:00:00Z',
    coverUrl: 'https://example.com/2.jpg',
    audioUrl: 'https://example.com/2.mp3',
  },
  {
    id: 'tr-3',
    songId: 'tr-3',
    title: 'Ambient Tide',
    artist: 'Sora',
    genre: 'Ambient',
    playCount: 150,
    createdAt: '2026-04-01T10:00:00Z',
    coverUrl: 'https://example.com/3.jpg',
    audioUrl: 'https://example.com/3.mp3',
  },
];

const sampleCollections = [
  {
    id: 'col-1',
    name: 'TON Genesis Series',
    nftIds: ['n1', 'n2', 'n3'],
    coverUrl: 'https://example.com/col1.jpg',
  },
];

const samplePosts = [
  {
    id: 'post-1',
    authorId: 'u-2',
    author: {
      uid: 'u-2',
      name: 'Klara Synth',
      username: '@klara',
      avatar: 'https://example.com/a1.jpg',
      isVerified: true,
      role: 'artist' as const,
    },
    text: 'Dropping a new synthwave EP tonight! #synthwave',
    attachments: [{ type: 'track' as const, id: 'tr-1', title: 'Neon Drift', artist: 'Luna Wave' }],
    createdAt: new Date().toISOString(),
    likeCount: 12,
    replyCount: 2,
    repostCount: 1,
    bookmarkCount: 0,
    isLiked: false,
    isReposted: false,
    isBookmarked: false,
  },
  {
    id: 'post-2',
    authorId: 'u-3',
    author: {
      uid: 'u-3',
      name: 'DJ Echo',
      username: '@echo',
      avatar: 'https://example.com/a2.jpg',
      isVerified: false,
      role: 'fan' as const,
    },
    text: 'Collecting rare audio editions #tonmusic',
    attachments: [],
    createdAt: new Date().toISOString(),
    likeCount: 5,
    replyCount: 0,
    repostCount: 0,
    bookmarkCount: 0,
    isLiked: false,
    isReposted: false,
    isBookmarked: false,
  },
];

let mockFeedState: any = {};

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'u-1', displayName: 'Alex', photoURL: '' },
    userProfile: { uid: 'u-1', name: 'Alex', username: '@alex', avatar: '' },
    isAdmin: false,
  }),
}));

vi.mock('@/contexts/AudioContext', () => ({
  useAudio: () => ({
    userTracks: [],
    userNFTs: [],
    artists: [
      { uid: 'u-2', name: 'Klara Synth', genre: 'Electronic', followers: 100, verified: true },
    ],
    allPlaylists: [],
    playlists: [],
    collections: sampleCollections,
    recentlyPlayed: [sampleTracks[0]],
    likedTrackIds: ['tr-1'],
    followedUserIds: [],
    toggleFollowUser: vi.fn(),
    userProfile: { uid: 'u-1', name: 'Alex', friends: [] },
    getTrendingTracks: () => [...sampleTracks].sort((a, b) => b.playCount - a.playCount),
    getRecommendations: () => ({ recommendedTracks: [sampleTracks[2]], recommendedNFTs: [] }),
    allTracks: sampleTracks,
    allNFTs: [],
    currentTrack: null,
    isPlaying: false,
    playTrack: mockPlayTrack,
    togglePlay: mockTogglePlay,
    addNotification: vi.fn(),
    setOptionsTrack: vi.fn(),
    jamTrack: vi.fn(),
    addToQueue: vi.fn(),
    setTrackToAddToPlaylist: vi.fn(),
    downloadTrackForOffline: vi.fn().mockResolvedValue(undefined),
    isTrackCached: vi.fn().mockResolvedValue(false),
    deleteCachedTrack: vi.fn().mockResolvedValue(undefined),
    toggleLikeTrack: vi.fn(),
  }),
}));

vi.mock('@/contexts/NFTContext', () => ({
  useNFT: () => ({
    nfts: [],
  }),
}));

vi.mock('@/hooks/useJamSpaceFeed', () => ({
  useJamSpaceFeed: () => mockFeedState,
}));

vi.mock('@/hooks/usePostActions', () => ({
  usePostActions: () => ({
    handleToggleLike: vi.fn(),
    handleToggleRepost: vi.fn(),
    handleToggleBookmark: vi.fn(),
    handleShare: vi.fn(),
    handleDelete: vi.fn(),
    handleReport: vi.fn(),
    currentUserAuthor: {
      uid: 'u-1',
      name: 'Alex',
      username: '@alex',
      avatar: '',
      isVerified: false,
      role: 'fan',
    },
  }),
}));

vi.mock('@/hooks/useInfiniteScroll', () => ({
  useInfiniteScroll: () => React.createRef<HTMLDivElement>(),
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
    orderBy: vi.fn(),
    limit: vi.fn(),
    onSnapshot: vi.fn((_q, onNext) => {
      onNext({ docs: [] });
      return () => {};
    }),
    getDocs: vi.fn().mockResolvedValue({ docs: [] }),
  };
});

describe('Global View More (ExploreList & VerticalSectionListModal) and JamSpace Upgrades', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFeedState = {
      activeTab: 'for-you',
      setActiveTab: mockSetActiveTab,
      posts: samplePosts,
      isLoading: false,
      isRefreshing: false,
      isLoadingMore: false,
      hasMore: false,
      hasNewPosts: false,
      error: null,
      refreshFeed: mockRefreshFeed,
      loadMore: vi.fn(),
      prependPost: vi.fn(),
      incrementReplyCount: vi.fn(),
      removePostFromFeed: vi.fn(),
      updatePostInFeed: vi.fn(),
    };
  });

  it('supports history filter, search, and grid/list toggle in ExploreList', () => {
    render(
      <MemoryRouter initialEntries={['/explore/tracks?title=Listening+History&filter=history']}>
        <Routes>
          <Route path="/explore/:type" element={<ExploreList />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Listening History')).toBeInTheDocument();
    expect(screen.getByText('Neon Drift')).toBeInTheDocument();
    expect(screen.queryByText('Midnight Bass')).toBeNull();

    const listBtn = screen.getByRole('button', { name: 'List view' });
    fireEvent.click(listBtn);
    expect(listBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('reads ?genre= query param and renders collections route in ExploreList', () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={['/explore/tracks?title=Genre&genre=Electronic']}>
        <Routes>
          <Route path="/explore/:type" element={<ExploreList />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Neon Drift')).toBeInTheDocument();
    expect(screen.queryByText('Midnight Bass')).toBeNull();

    fireEvent.change(screen.getByLabelText('Search Genre'), { target: { value: 'Neon' } });
    expect(screen.getByText('Neon Drift')).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/explore/collections?title=Top+Collections']}>
        <Routes>
          <Route path="/explore/:type" element={<ExploreList />} />
        </Routes>
      </MemoryRouter>
    );

    expect(screen.getByText('Top Collections')).toBeInTheDocument();
    expect(screen.getByText('TON Genesis Series')).toBeInTheDocument();
  });

  it('filters items, triggers onOpenFullView, and closes on Escape in VerticalSectionListModal', () => {
    const onClose = vi.fn();
    const onOpenFullView = vi.fn();
    const manyItems = [
      { id: '1', title: 'Alpha Track' },
      { id: '2', title: 'Beta Track' },
      { id: '3', title: 'Gamma Track' },
      { id: '4', title: 'Delta Track' },
      { id: '5', title: 'Epsilon Track' },
    ];

    render(
      <VerticalSectionListModal
        isOpen={true}
        onClose={onClose}
        title="Trending Tracks"
        items={manyItems}
        onOpenFullView={onOpenFullView}
        renderItem={(item) => <div>{item.title}</div>}
      />
    );

    const searchInput = screen.getByLabelText('Filter Trending Tracks');
    fireEvent.change(searchInput, { target: { value: 'Gamma' } });
    expect(screen.getByText('Gamma Track')).toBeInTheDocument();
    expect(screen.queryByText('Alpha Track')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /View Page/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onOpenFullView).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('renders JamSpace with clean labels, active filter banner, mobile compose reset, and clean error retry', async () => {
    const { rerender } = render(
      <MemoryRouter>
        <JamSpaceMain />
      </MemoryRouter>
    );

    // Clean filter copy ("All Posts", not "All Signals")
    expect(screen.getByRole('button', { name: 'All Posts' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'All Signals' })).toBeNull();

    // Filter by Tracks chip -> active filter banner appears and Clear resets it
    fireEvent.click(screen.getByRole('button', { name: 'Tracks' }));
    expect(screen.getByText(/Showing/i)).toBeInTheDocument();
    expect(screen.getByText(/Dropping a new synthwave EP tonight!/i)).toBeInTheDocument();
    expect(screen.queryByText(/Collecting rare audio editions/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByText(/Showing/i)).toBeNull();
    expect(screen.getByText(/Collecting rare audio editions/i)).toBeInTheDocument();

    // Open mobile quick-compose modal, then close it cleanly
    fireEvent.click(screen.getByRole('button', { name: 'Open post composer' }));
    expect(screen.getByText('New Post')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close composer' }));
    await waitFor(() => {
      expect(screen.queryByText('New Post')).toBeNull();
    });

    // Error state renders clean "Retry" label
    mockFeedState = {
      ...mockFeedState,
      posts: [],
      error: 'Unable to load posts',
    };
    rerender(
      <MemoryRouter>
        <JamSpaceMain />
      </MemoryRouter>
    );
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry Signal' })).toBeNull();
  });
});
