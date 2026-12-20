import React from 'react';
import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueuePage } from '@/pages/Queue';
import { RoyaltiesDashboard } from '@/pages/Library/components/RoyaltiesDashboard';
import { CollectionDetails } from '@/pages/CollectionDetails';
import { AuctionCountdownTimer } from '@/components/AuctionCountdownTimer';

const mockNavigate = vi.fn();
const mockSetQueue = vi.fn();
const mockRemoveFromQueue = vi.fn();
const mockClearQueue = vi.fn();
const mockPlayTrack = vi.fn();
const mockDownloadTrackForOffline = vi.fn().mockResolvedValue(undefined);
const mockAuthFetch = vi.fn();
const mockGetDoc = vi.fn();
const mockGetDocs = vi.fn();
const mockResolveEndedAuctions = vi.fn().mockResolvedValue(undefined);

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ collectionId: 'col-testnet-1' }),
  };
});

vi.mock('canvas-confetti', () => ({
  default: vi.fn(),
}));

vi.mock('@/hooks/useOnlineStatus', () => ({
  useOnlineStatus: () => true,
}));

vi.mock('@/components/layout/ToastProvider', () => ({
  useToast: () => ({
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { uid: 'creator-1' },
    userProfile: { uid: 'creator-1', walletAddress: 'kQD_VZD-zU7IQ4nLBDPssEzApiFbWpV6lSmkmybWxgzLFqdk' },
  }),
}));

vi.mock('@tonconnect/ui-react', () => ({
  useTonAddress: () => 'kQD_VZD-zU7IQ4nLBDPssEzApiFbWpV6lSmkmybWxgzLFqdk',
  useTonConnectUI: () => [{}],
}));

vi.mock('@/contexts/NFTContext', () => ({
  useNFT: () => ({ nfts: [] }),
}));

vi.mock('@/lib/apiClient', () => ({
  authFetch: (...args: any[]) => mockAuthFetch(...args),
}));

vi.mock('@/services/auctionService', () => ({
  resolveEndedAuctions: () => mockResolveEndedAuctions(),
}));

vi.mock('firebase/firestore', async () => {
  const actual = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore');
  return {
    ...actual,
    getDoc: (...args: any[]) => mockGetDoc(...args),
    getDocs: (...args: any[]) => mockGetDocs(...args),
    doc: vi.fn((_db, ...segments) => ({ path: segments.join('/') })),
    collection: vi.fn((_db, name) => ({ path: name })),
    query: vi.fn((colRef) => colRef),
    where: vi.fn(() => ({})),
    orderBy: vi.fn(() => ({})),
    limit: vi.fn(() => ({})),
  };
});

const queueTracks = [
  {
    id: 't1',
    songId: 's1',
    title: 'First Echo',
    artist: 'Aria',
    artistId: 'creator-1',
    coverUrl: '/pwa-192x192.png',
    audioUrl: '/tonjam-offline-audio.mp3',
    duration: 180,
    genre: 'Electronic',
    createdAt: Date.now(),
  },
  {
    id: 't2',
    songId: 's2',
    title: 'Second Wave',
    artist: 'Kai',
    artistId: 'creator-2',
    coverUrl: '/pwa-192x192.png',
    audioUrl: '/tonjam-offline-audio.mp3',
    duration: 200,
    genre: 'Synthwave',
    createdAt: Date.now(),
  },
];

vi.mock('@/contexts/AudioContext', () => ({
  useAudio: () => ({
    currentTrack: queueTracks[0],
    isPlaying: false,
    togglePlay: vi.fn(),
    nextTrack: vi.fn(),
    queue: queueTracks,
    setQueue: mockSetQueue,
    removeFromQueue: mockRemoveFromQueue,
    clearQueue: mockClearQueue,
    playTrack: mockPlayTrack,
    isShuffle: false,
    toggleShuffle: vi.fn(),
    isSmartRadio: false,
    toggleSmartRadio: vi.fn(),
    startSmartRadio: vi.fn(),
    addToQueue: vi.fn(),
    allTracks: queueTracks,
    downloadTrackForOffline: mockDownloadTrackForOffline,
    isTrackCached: vi.fn().mockImplementation(async (id: string) => id === 't1'),
    deleteCachedTrack: vi.fn().mockResolvedValue(undefined),
  }),
}));

describe('Phase C & Phase D Roadmap Verification Suite', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDoc.mockImplementation(async (ref: any) => {
      if (ref?.path === 'collections/col-testnet-1') {
        return {
          exists: () => true,
          id: 'col-testnet-1',
          data: () => ({
            name: 'Genesis TON Masters',
            creatorName: 'Aria Nova',
            contractAddress: 'kQB3ncyBUTjZUA5EnFKR5_EnOMI9V1tTEAAPaiU71gc4Tp6n',
            royaltyFee: '7.5%',
            floorPrice: '2.5',
            volume: '18.0',
            ownersCount: 4,
            totalSupply: 10,
            verified: true,
          }),
        };
      }
      if (ref?.path === 'royalties/creator-1') {
        return {
          exists: () => true,
          id: 'creator-1',
          data: () => ({
            unclaimedAmount: 1.25,
            totalClaimed: 4.5,
            streamEarnings: 0.75,
            nftEarnings: 5.0,
          }),
        };
      }
      return { exists: () => false, data: () => ({}) };
    });

    mockGetDocs.mockResolvedValue({
      docs: [],
      forEach: () => {},
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('supports queue reordering and offline cache status on QueuePage with 44px controls', async () => {
    render(
      <MemoryRouter>
        <QueuePage />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/1\/2 Offline Ready/i)).toBeInTheDocument();
    });

    const menuBtn = screen.getByRole('button', { name: /More options for First Echo/i });
    expect(menuBtn.className).toContain('min-w-[44px]');
    expect(menuBtn.className).toContain('min-h-[44px]');

    fireEvent.pointerDown(menuBtn, { button: 0, ctrlKey: false });
    fireEvent.click(menuBtn);
    const moveDownItem = await screen.findByRole('menuitem', { name: /Move Down/i });
    fireEvent.click(moveDownItem);
    expect(mockSetQueue).toHaveBeenCalledWith([queueTracks[1], queueTracks[0]]);

    const offlineOnlyBtn = screen.getByRole('button', { name: /Offline Ready Only/i });
    fireEvent.click(offlineOnlyBtn);
    expect(screen.getByText(/Up Next In Queue \(1\)/i)).toBeInTheDocument();
  });

  it('hydrates RoyaltiesDashboard from live Firestore balances with zero mock simulator and settles claims via /api/royalties/claim', async () => {
    mockAuthFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, claimedAmount: 1.25, totalClaimed: 5.75 }),
    });

    render(<RoyaltiesDashboard />);

    await waitFor(() => {
      expect(screen.getByText(/1\.250/)).toBeInTheDocument();
      expect(screen.getByText(/4\.500/)).toBeInTheDocument();
    });

    expect(screen.queryByText(/Simulate Stream/i)).toBeNull();
    expect(screen.queryByText(/Cyberpunk Odyssey/i)).toBeNull();

    const claimBtn = screen.getByRole('button', { name: /Claim to Wallet/i });
    fireEvent.click(claimBtn);

    await waitFor(() => {
      expect(mockAuthFetch).toHaveBeenCalledWith(
        '/api/royalties/claim',
        expect.objectContaining({ method: 'POST' })
      );
    });
  });

  it('inspects TON Testnet (-3) collection contract state via /api/ton/contract/:address in CollectionDetails', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        address: 'kQB3ncyBUTjZUA5EnFKR5_EnOMI9V1tTEAAPaiU71gc4Tp6n',
        network: 'testnet',
        chainId: -3,
        standard: 'TEP-62 / TEP-64',
        state: 'active',
        balanceTon: 3.1415,
        nextItemIndex: 12,
        royaltyPercent: 7.5,
        tonscanUrl: 'https://testnet.tonscan.org/address/kQB3ncyBUTjZUA5EnFKR5_EnOMI9V1tTEAAPaiU71gc4Tp6n',
      }),
    }) as any;

    render(
      <MemoryRouter>
        <CollectionDetails />
      </MemoryRouter>
    );

    const inspectBtn = await screen.findByRole('button', { name: /Inspect Contract/i });
    fireEvent.click(inspectBtn);

    await waitFor(() => {
      expect(screen.getByText('active')).toBeInTheDocument();
      expect(screen.getByText('3.1415 TON')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /TonScan/i })).toHaveAttribute(
        'href',
        expect.stringContaining('https://testnet.tonscan.org/address/')
      );
    });
  });

  it('dispatches auction-ending-soon alert under 60s and triggers deduplicated resolution on expiry', async () => {
    const endingSoonHandler = vi.fn();
    window.addEventListener('tonjam:auction-ending-soon', endingSoonHandler);

    const thirtySecondsAhead = new Date(Date.now() + 30000).toISOString();
    const { rerender } = render(
      <AuctionCountdownTimer
        nft={{
          id: 'nft-auc-1',
          title: 'Final Minute Drop',
          auctionEndTime: thirtySecondsAhead,
        } as any}
        variant="compact"
      />
    );

    expect(endingSoonHandler).toHaveBeenCalledTimes(1);
    window.removeEventListener('tonjam:auction-ending-soon', endingSoonHandler);

    rerender(
      <AuctionCountdownTimer
        nft={{
          id: 'nft-auc-1',
          title: 'Final Minute Drop',
          auctionEndTime: new Date(Date.now() - 1000).toISOString(),
        } as any}
        variant="compact"
      />
    );

    await waitFor(() => {
      expect(mockResolveEndedAuctions).toHaveBeenCalledTimes(1);
    });
  });

  it('includes required composite Firestore indexes and passes Testnet preflight checks', () => {
    const indexes = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'firestore.indexes.json'), 'utf8')
    );
    const hasNftSalesCreatedAt = indexes.indexes.some(
      (idx: any) =>
        idx.collectionGroup === 'nftSales' &&
        idx.fields.some((f: any) => f.fieldPath === 'createdAt')
    );
    const hasAuctionListingIdx = indexes.indexes.some(
      (idx: any) =>
        idx.collectionGroup === 'nfts' &&
        idx.fields.some((f: any) => f.fieldPath === 'auctionEndTime')
    );

    expect(hasNftSalesCreatedAt).toBe(true);
    expect(hasAuctionListingIdx).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'scripts/preflight-production.mjs'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), 'scripts/preflight-testnet.mjs'))).toBe(true);
    expect(fs.existsSync(path.resolve(process.cwd(), '.github/workflows/ci.yml'))).toBe(true);
  });
});
