import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SpaceRoom } from '@/pages/SpaceRoom';

const mockNavigate = vi.fn();
const mockTerminateSpace = vi.fn().mockResolvedValue(undefined);
const mockDeleteSpace = vi.fn().mockResolvedValue(undefined);
const mockSendChat = vi.fn().mockResolvedValue(undefined);
const mockAddNotification = vi.fn();

let mockAuthState: {
  user: { uid: string; displayName: string; photoURL: string } | null;
  userProfile: { uid: string; name: string; username: string; avatar: string; role: string } | null;
  isAdmin: boolean;
} = {
  user: { uid: 'creator-1', displayName: 'Creator One', photoURL: '' },
  userProfile: { uid: 'creator-1', name: 'Creator One', username: 'creator1', avatar: '', role: 'artist' },
  isAdmin: false,
};

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

vi.mock('@/contexts/AudioContext', () => ({
  useAudio: () => ({
    addNotification: mockAddNotification,
    isPlaying: false,
    togglePlay: vi.fn(),
  }),
}));

vi.mock('@tonconnect/ui-react', () => ({
  useTonConnectUI: () => [{}, vi.fn()],
}));

vi.mock('@/components/LivestreamChat', () => ({
  default: () => <div data-testid="livestream-chat" />,
}));

vi.mock('@/services/spaceService', () => ({
  terminateSpaceInFirestore: (...args: any[]) => mockTerminateSpace(...args),
  deleteSpaceInFirestore: (...args: any[]) => mockDeleteSpace(...args),
}));

vi.mock('@/services/livestreamService', () => ({
  sendStreamChatMessage: (...args: any[]) => mockSendChat(...args),
  submitStreamSongRequest: vi.fn(),
}));

vi.mock('@/lib/firebase', () => ({
  db: {},
  auth: { currentUser: null },
  handleFirestoreError: vi.fn(),
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write',
  },
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  doc: vi.fn(() => ({})),
  getDocs: vi.fn().mockResolvedValue({ empty: true, docs: [] }),
  limit: vi.fn(),
  orderBy: vi.fn(),
  query: vi.fn(),
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  increment: vi.fn(),
  onSnapshot: vi.fn((_ref: any, onNext: (snap: any) => void) => {
    if (typeof onNext === 'function') {
      onNext({
        exists: () => true,
        id: 'room-123',
        docs: [],
        data: () => ({
          title: 'Night Bass Session',
          description: 'Live producer showcase',
          category: 'Afrobeats',
          status: 'live',
          isLive: true,
          ownerId: 'creator-1',
          artistId: 'creator-1',
          viewersCount: 14,
          host: {
            id: 'creator-1',
            name: 'Creator One',
            username: 'creator1',
            avatar: '',
            isMuted: false,
            isSpeaking: true,
          },
          speakers: [],
          listeners: [],
        }),
      });
    }
    return () => {};
  }),
}));

const renderSpaceRoom = () =>
  render(
    <MemoryRouter initialEntries={['/space/room-123']}>
      <Routes>
        <Route path="/space/:id" element={<SpaceRoom />} />
      </Routes>
    </MemoryRouter>
  );

describe('SpaceRoom creator & admin termination controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows the room creator to terminate their created room', async () => {
    mockAuthState = {
      user: { uid: 'creator-1', displayName: 'Creator One', photoURL: '' },
      userProfile: { uid: 'creator-1', name: 'Creator One', username: 'creator1', avatar: '', role: 'artist' },
      isAdmin: false,
    };

    renderSpaceRoom();

    const terminateBtn = await screen.findByRole('button', { name: /terminate room/i });
    fireEvent.click(terminateBtn);

    const dialog = await screen.findByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /^terminate room$/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockTerminateSpace).toHaveBeenCalledWith('room-123', 'creator-1');
    });
    expect(mockNavigate).toHaveBeenCalledWith('/jamspace');
  });

  it('allows an admin to terminate another creator room', async () => {
    mockAuthState = {
      user: { uid: 'admin-99', displayName: 'Platform Admin', photoURL: '' },
      userProfile: { uid: 'admin-99', name: 'Platform Admin', username: 'admin', avatar: '', role: 'admin' },
      isAdmin: true,
    };

    renderSpaceRoom();

    const terminateBtn = await screen.findByRole('button', { name: /terminate room/i });
    fireEvent.click(terminateBtn);

    const dialog = await screen.findByRole('dialog');
    const confirmBtn = within(dialog).getByRole('button', { name: /^terminate room$/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(mockTerminateSpace).toHaveBeenCalledWith('room-123', 'admin-99');
    });
    expect(mockNavigate).toHaveBeenCalledWith('/jamspace');
  });

  it('hides terminate control from non-creator non-admin listeners', async () => {
    mockAuthState = {
      user: { uid: 'listener-42', displayName: 'Fan Listener', photoURL: '' },
      userProfile: { uid: 'listener-42', name: 'Fan Listener', username: 'fan42', avatar: '', role: 'collector' },
      isAdmin: false,
    };

    renderSpaceRoom();

    await screen.findByText('Night Bass Session');
    expect(screen.queryByRole('button', { name: /terminate room/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /delete room/i })).toBeNull();
  });
});
