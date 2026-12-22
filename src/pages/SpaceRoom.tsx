import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { TonJamBackArrow } from '@/components/icons/TonJamBackArrow';
import {
  Mic,
  MicOff,
  Hand,
  Volume2,
  VolumeX,
  Headphones,
  Clock,
  Timer,
  Share2,
  LogOut,
  MessageSquare,
  Send,
  Coins,
  Flame,
  Sparkles,
  Heart,
  Users,
  Radio,
  Music,
  Play,
  Pause,
  Pin,
  ExternalLink,
  Zap,
  Copy,
  MoreHorizontal,
  ShieldCheck,
  Award,
  RadioTower,
  SlidersHorizontal,
  Check,
  Search,
  Plus,
  RefreshCw,
  X,
  Signal,
  Crown,
  UserPlus,
  Activity,
  Wifi,
  WifiOff,
  UserCheck,
  AlertTriangle,
  ThumbsUp,
  ChevronUp,
  TrendingUp,
  ListMusic,
  PlusCircle,
  Power,
  Trash2
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useAudio } from '@/contexts/AudioContext';
import { toast } from 'sonner';
import LivestreamChat from '@/components/LivestreamChat';
import { getPlaceholderImage } from '@/lib/utils';
import { db, auth, handleFirestoreError, OperationType } from '@/lib/firebase';
import { collection, doc, getDocs, limit, onSnapshot, orderBy, query, setDoc, updateDoc, increment } from 'firebase/firestore';
import { sendStreamChatMessage, submitStreamSongRequest } from '@/services/livestreamService';
import { terminateSpaceInFirestore, deleteSpaceInFirestore } from '@/services/spaceService';
import { useTonConnectUI } from '@tonconnect/ui-react';
import { sendTransactionSafe, validateTonAddress, extractTxHashFromBoc } from '@/services/tonService';
import { toNano } from '@ton/ton';

// Floating Reaction Emoji interface
interface FloatingReaction {
  id: string;
  emoji: string;
  x: number;
}

// Room Speaker interface
interface RoomSpeaker {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  role: 'Host' | 'Co-Host' | 'Speaker' | 'Artist';
  walletAddress?: string;
  isMuted: boolean;
  isSpeaking: boolean;
  handRaised?: boolean;
  gramsEarned?: number;
}

// Room Listener interface
interface RoomListener {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  isVip?: boolean;
  handRaised?: boolean;
}

// Space Room Data
interface SpaceRoomData {
  id: string;
  title: string;
  description: string;
  category: string;
  isLive: boolean;
  status?: string;
  ownerId?: string;
  artistId?: string;
  endedAt?: string;
  endedBy?: string;
  startedAt: string;
  listenerCount: number;
  host: RoomSpeaker;
  speakers: RoomSpeaker[];
  listeners: RoomListener[];
  pinnedTrack?: {
    id: string;
    title: string;
    artist: string;
    cover: string;
    price: string;
  };
}

// Queue Track interface
interface QueueTrack {
  id: string;
  title: string;
  artist: string;
  cover: string;
  duration: string;
  upvotes: number;
  upvotedBy: string[];
  submittedBy: string;
  isPlaying?: boolean;
  genre?: string;
}

const STATIC_SPEAKING_BARS = [45, 80, 55, 90, 65, 75];

export const SpaceRoom: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, userProfile, isAdmin } = useAuth();
  const [tonConnectUI] = useTonConnectUI();
  const { addNotification, isPlaying, togglePlay } = useAudio();

  const [roomData, setRoomData] = useState<SpaceRoomData | null>(null);
  const [isRoomLoading, setIsRoomLoading] = useState<boolean>(true);

  // Audio Controls & Room States
  const [isJoined, setIsJoined] = useState(false);
  const [showLeaveConfirmModal, setShowLeaveConfirmModal] = useState(false);
  const [showTerminateConfirmModal, setShowTerminateConfirmModal] = useState(false);
  const [isTerminatingRoom, setIsTerminatingRoom] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [isHandRaised, setIsHandRaised] = useState(false);
  const [isRoomAudioMuted, setIsRoomAudioMuted] = useState(false);
  const [activeTab, setActiveTab] = useState<'stage' | 'chat' | 'listeners'>('stage');
  const [searchListener, setSearchListener] = useState('');

  // Participant Overlay / Side Panel States
  const [showParticipantsPanel, setShowParticipantsPanel] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const [participantFilter, setParticipantFilter] = useState<'all' | 'speakers' | 'vip'>('all');

  // Live Session Duration Timer State (derived from startedAt when live)
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);

  // Real-time Track Queue & Upvoting State
  const [queueTracks, setQueueTracks] = useState<QueueTrack[]>([]);
  const [showAddTrackModal, setShowAddTrackModal] = useState(false);
  const [newTrackTitle, setNewTrackTitle] = useState('');
  const [newTrackArtist, setNewTrackArtist] = useState('');
  const [newTrackGenre, setNewTrackGenre] = useState('Afrobeats');

  // Tipping Modal State
  const [showTipModal, setShowTipModal] = useState(false);
  const [selectedTipSpeaker, setSelectedTipSpeaker] = useState<RoomSpeaker | null>(null);
  const [customTipAmount, setCustomTipAmount] = useState('5');
  const [isSendingTip, setIsSendingTip] = useState(false);

  // Floating Reactions State
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [showReactionMenu, setShowReactionMenu] = useState(false);
  const [reactionCombo, setReactionCombo] = useState<{ emoji: string; count: number } | null>(null);

  // Bottom Navigation Bar Hide on Scroll Down State
  const [isBottomBarHidden, setIsBottomBarHidden] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);

  const [resolvedRoomId, setResolvedRoomId] = useState<string | null>(id ?? null);

  useEffect(() => {
    if (id) {
      setResolvedRoomId(id);
      return;
    }

    let cancelled = false;
    setIsRoomLoading(true);
    const findActiveRoom = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'liveStreams'), orderBy('createdAt', 'desc'), limit(10)));
        if (!cancelled) {
          const activeDoc = snap.docs.find((d) => {
            const data = d.data() as any;
            return data.status !== 'ended' && (data.isLive === true || data.status === 'live');
          });
          setResolvedRoomId(activeDoc ? activeDoc.id : null);
          if (!activeDoc) {
            setRoomData(null);
            setIsRoomLoading(false);
          }
        }
      } catch {
        if (!cancelled) {
          setResolvedRoomId(null);
          setRoomData(null);
          setIsRoomLoading(false);
        }
      }
    };
    findActiveRoom();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Subscribe to Firestore liveStreams/{resolvedRoomId}
  useEffect(() => {
    const activeId = resolvedRoomId;
    if (!activeId) {
      setRoomData(null);
      if (id) setIsRoomLoading(false);
      return;
    }

    setIsRoomLoading(true);
    const roomRef = doc(db, 'liveStreams', activeId);
    const unsubscribe = onSnapshot(
      roomRef,
      (snap) => {
        if (!snap.exists()) {
          setRoomData(null);
          setIsRoomLoading(false);
          return;
        }
        const raw = snap.data() as any;
        const startedAtIso =
          typeof raw.startedAt === 'string'
            ? raw.startedAt
            : raw.createdAt?.toDate
              ? raw.createdAt.toDate().toISOString()
              : new Date().toISOString();

        const hostObj: RoomSpeaker = raw.host && typeof raw.host === 'object'
          ? {
              id: raw.host.id || raw.ownerId || raw.artistId || 'host',
              name: raw.host.name || raw.artistName || 'Host',
              handle: (raw.host.handle || raw.host.username || raw.artistHandle || 'host').replace(/^@/, ''),
              avatar: raw.host.avatar || raw.artistAvatar || getPlaceholderImage(raw.host.name || 'host'),
              role: 'Host',
              walletAddress: raw.host.walletAddress || raw.artistAddress || '',
              isMuted: Boolean(raw.host.isMuted),
              isSpeaking: Boolean(raw.host.isSpeaking ?? true),
              gramsEarned: raw.host.gramsEarned || 0,
            }
          : {
              id: raw.artistId || raw.ownerId || 'host',
              name: raw.artistName || 'Host',
              handle: (raw.artistHandle || 'host').replace(/^@/, ''),
              avatar: raw.artistAvatar || getPlaceholderImage(raw.artistName || 'host'),
              role: 'Host',
              walletAddress: raw.artistAddress || '',
              isMuted: false,
              isSpeaking: raw.status === 'live' || raw.isLive === true,
              gramsEarned: 0,
            };

        const parsedSpeakers: RoomSpeaker[] = Array.isArray(raw.speakers)
          ? raw.speakers
              .map((sp: any, idx: number) =>
                typeof sp === 'string'
                  ? {
                      id: `sp-${idx}`,
                      name: sp,
                      handle: sp.toLowerCase().replace(/\s+/g, '_'),
                      avatar: getPlaceholderImage(sp),
                      role: 'Speaker' as const,
                      isMuted: false,
                      isSpeaking: false,
                    }
                  : {
                      id: sp.id || `sp-${idx}`,
                      name: sp.name || 'Speaker',
                      handle: (sp.handle || sp.username || 'speaker').replace(/^@/, ''),
                      avatar: sp.avatar || getPlaceholderImage(sp.name || 'speaker'),
                      role: (sp.role || 'Speaker') as RoomSpeaker['role'],
                      walletAddress: sp.walletAddress || '',
                      isMuted: Boolean(sp.isMuted),
                      isSpeaking: Boolean(sp.isSpeaking),
                      gramsEarned: sp.gramsEarned || 0,
                    }
              )
              .filter((sp: RoomSpeaker) => sp.id !== hostObj.id && sp.name !== hostObj.name)
          : [];

        const parsedListeners: RoomListener[] = Array.isArray(raw.listeners)
          ? raw.listeners.map((l: any, idx: number) => ({
              id: l.id || `l-${idx}`,
              name: l.name || 'Listener',
              handle: (l.handle || l.username || 'listener').replace(/^@/, ''),
              avatar: l.avatar || getPlaceholderImage(l.name || 'listener'),
              isVip: Boolean(l.isVip),
              handRaised: Boolean(l.handRaised),
            }))
          : [];

        setRoomData({
          id: snap.id,
          title: raw.title || raw.name || 'Live Audio Space',
          description: raw.description || '',
          category: raw.category || 'Live Space',
          isLive: raw.status !== 'ended' && Boolean(raw.isLive ?? raw.status === 'live'),
          status: raw.status || (raw.isLive ? 'live' : 'ended'),
          ownerId: raw.ownerId || raw.artistId || raw.host?.id || '',
          artistId: raw.artistId || raw.ownerId || raw.host?.id || '',
          endedAt: raw.endedAt,
          endedBy: raw.endedBy,
          startedAt: startedAtIso,
          listenerCount: raw.viewersCount ?? raw.viewerCount ?? raw.listenerCount ?? 0,
          host: hostObj,
          speakers: parsedSpeakers,
          listeners: parsedListeners,
          pinnedTrack: raw.pinnedTrack,
        });
        setIsRoomLoading(false);
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, `liveStreams/${activeId}`);
        setIsRoomLoading(false);
      }
    );

    const reqQuery = query(
      collection(db, `liveStreams/${activeId}/songRequests`),
      orderBy('createdAt', 'desc')
    );
    const unsubQueue = onSnapshot(
      reqQuery,
      (snap) => {
        const tracksFromDb: QueueTrack[] = snap.docs.map((d) => {
          const data = d.data() as any;
          return {
            id: d.id,
            title: data.songTitle || data.title || 'Untitled Track',
            artist: data.artistName || data.artist || 'Unknown Artist',
            cover: data.cover || getPlaceholderImage(data.songTitle || 'track'),
            duration: data.duration || '—',
            upvotes: data.upvotes || (data.tipAmount ? Number(data.tipAmount) : 1),
            upvotedBy: Array.isArray(data.upvotedBy) ? data.upvotedBy : [],
            submittedBy: data.requesterName || data.submittedBy || 'member',
            isPlaying: data.status === 'playing',
            genre: data.genre || 'Live Request',
          };
        });
        setQueueTracks(tracksFromDb);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `liveStreams/${activeId}/songRequests`);
      }
    );

    return () => {
      unsubscribe();
      unsubQueue();
    };
  }, [resolvedRoomId, id]);

  // Compute elapsed duration from room startedAt
  useEffect(() => {
    if (!roomData?.isLive) {
      setSessionSeconds(0);
      return;
    }
    const updateElapsed = () => {
      const startMs = Date.parse(roomData.startedAt);
      const elapsed = Number.isNaN(startMs) ? 0 : Math.max(0, Math.floor((Date.now() - startMs) / 1000));
      setSessionSeconds(elapsed);
    };
    updateElapsed();
    const timer = setInterval(updateElapsed, 1000);
    return () => clearInterval(timer);
  }, [roomData?.isLive, roomData?.startedAt]);

  const formatSessionDuration = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Handle Real-time Track Upvote
  const handleToggleUpvote = (trackId: string) => {
    const currentUserHandle = userProfile?.username || userProfile?.name || auth.currentUser?.uid || '';
    if (!currentUserHandle) {
      toast.error('Please sign in to upvote tracks.');
      return;
    }

    setQueueTracks(prevTracks => {
      const updated = prevTracks.map(track => {
        if (track.id !== trackId) return track;

        const hasUpvoted = track.upvotedBy.includes(currentUserHandle);
        const newUpvotedBy = hasUpvoted
          ? track.upvotedBy.filter(h => h !== currentUserHandle)
          : [...track.upvotedBy, currentUserHandle];
        const newUpvotes = hasUpvoted ? Math.max(0, track.upvotes - 1) : track.upvotes + 1;

        if (!hasUpvoted) {
          toast.success(`Upvoted "${track.title}"`);
        } else {
          toast.info(`Removed upvote for "${track.title}".`);
        }

        return {
          ...track,
          upvotes: newUpvotes,
          upvotedBy: newUpvotedBy
        };
      });

      const playing = updated.filter(t => t.isPlaying);
      const upcoming = updated.filter(t => !t.isPlaying).sort((a, b) => b.upvotes - a.upvotes);

      return [...playing, ...upcoming];
    });
  };

  // Handle Submit New Track to Queue
  const handleAddTrackToQueue = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeId = resolvedRoomId || roomData?.id;
    if (!activeId) return;
    if (!auth.currentUser) {
      toast.error('Please sign in to submit a track.');
      return;
    }
    if (!newTrackTitle.trim() || !newTrackArtist.trim()) {
      toast.error('Please enter both track title and artist.');
      return;
    }

    try {
      await submitStreamSongRequest(activeId, {
        streamId: activeId,
        requesterId: auth.currentUser.uid,
        requesterName: userProfile?.name || userProfile?.username || 'Member',
        requesterAvatar: userProfile?.avatar || getPlaceholderImage(userProfile?.name || 'member'),
        requesterTier: 'Listener',
        songTitle: newTrackTitle.trim(),
        artistName: newTrackArtist.trim(),
        isVipPriority: false,
      });

      toast.success(`Submitted "${newTrackTitle.trim()}" to the live session queue!`);
      setNewTrackTitle('');
      setNewTrackArtist('');
      setShowAddTrackModal(false);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to submit track request');
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY && currentScrollY > 40) {
        setIsBottomBarHidden(true);
      } else if (currentScrollY < lastScrollY || currentScrollY <= 20) {
        setIsBottomBarHidden(false);
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  // Handlers
  const handleJoinRoom = async () => {
    if (!roomData) return;
    if (isJoined) {
      toast.info('You are already connected to this live music session!');
      return;
    }

    const userName = userProfile?.name || 'Member';
    const userHandle = userProfile?.username || 'member';
    const userAvatar = userProfile?.avatar || getPlaceholderImage(userName);

    setIsJoined(true);
    setRoomData(prev =>
      prev
        ? {
            ...prev,
            listenerCount: prev.listenerCount + 1,
            listeners: [
              {
                id: userProfile?.uid || auth.currentUser?.uid || `l-${Date.now()}`,
                name: userName,
                handle: userHandle,
                avatar: userAvatar,
                isVip: false,
              },
              ...prev.listeners,
            ],
          }
        : null
    );

    const activeId = resolvedRoomId || roomData.id;
    if (auth.currentUser && activeId) {
      try {
        await updateDoc(doc(db, 'liveStreams', activeId), {
          viewersCount: increment(1),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `liveStreams/${activeId}`);
      }
    }

    toast.success(`Connected to Live Session: ${roomData.title}`);
  };

  const handleToggleMic = () => {
    const nextState = !isMuted;
    setIsMuted(nextState);
    toast(nextState ? 'Microphone Muted' : 'Microphone Active', {
      description: nextState ? 'Your microphone input is now muted.' : 'Microphone is active live on stage!'
    });
  };

  const handleToggleDeafen = () => {
    const nextState = !isRoomAudioMuted;
    setIsRoomAudioMuted(nextState);
    toast(nextState ? 'Audio Deafened' : 'Audio Active', {
      description: nextState ? 'Room audio output is deafened.' : 'Listening to live stage audio stream.'
    });
  };

  const handleToggleHandRaise = async () => {
    const nextState = !isHandRaised;
    setIsHandRaised(nextState);
    const userName = userProfile?.name || 'Member';
    const userAvatar = userProfile?.avatar || getPlaceholderImage(userName);
    const activeId = resolvedRoomId || roomData?.id;
    if (nextState) {
      addNotification('Hand raised. Host will receive your speaker request.', 'info');
      if (auth.currentUser && activeId) {
        await sendStreamChatMessage(activeId, {
          streamId: activeId,
          userId: auth.currentUser.uid,
          userName,
          userAvatar,
          text: `${userName} raised hand to request stage speaking access.`,
          type: 'system',
        });
      }
    } else {
      addNotification('Hand lowered.', 'info');
    }
  };

  const handleSendEmojiReaction = (emoji: string, burstCount = 1) => {
    for (let i = 0; i < burstCount; i++) {
      setTimeout(() => {
        const newReaction: FloatingReaction = {
          id: `react-${Date.now()}-${i}`,
          emoji,
          x: 20 + ((Date.now() + i * 17) % 60),
        };

        setFloatingReactions(prev => [...prev.slice(-25), newReaction]);

        setTimeout(() => {
          setFloatingReactions(prev => prev.filter(r => r.id !== newReaction.id));
        }, 2800);
      }, i * 90);
    }

    setReactionCombo(prev => {
      if (prev && prev.emoji === emoji) {
        return { emoji, count: prev.count + burstCount };
      }
      return { emoji, count: burstCount };
    });
  };

  const handleOpenTipModal = (speaker: RoomSpeaker) => {
    setSelectedTipSpeaker(speaker);
    setShowTipModal(true);
  };

  const handleConfirmTip = async () => {
    if (!selectedTipSpeaker || !roomData) return;
    const amount = parseFloat(customTipAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      toast.error('Please enter a valid positive tip amount.');
      return;
    }

    const recipientAddress = selectedTipSpeaker.walletAddress || roomData.host.walletAddress || '';
    if (!recipientAddress || !validateTonAddress(recipientAddress)) {
      toast.error('Speaker has not configured a valid TON payout wallet.');
      return;
    }

    setIsSendingTip(true);
    try {
      const txResult = await sendTransactionSafe(tonConnectUI, {
        validUntil: Math.floor(Date.now() / 1000) + 300,
        messages: [
          {
            address: recipientAddress,
            amount: toNano(amount.toString()).toString(),
          },
        ],
      });

      const txHash = extractTxHashFromBoc(txResult?.boc);
      const userName = userProfile?.name || 'Supporter';
      const userAvatar = userProfile?.avatar || getPlaceholderImage(userName);

      if (auth.currentUser) {
        const txId = `tip-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        await setDoc(doc(db, 'transactions', txId), {
          id: txId,
          userId: auth.currentUser.uid,
          participants: [auth.currentUser.uid, selectedTipSpeaker.id].filter(Boolean),
          type: 'tip',
          amount,
          currency: 'TON',
          platformFee: 0,
          artistShare: amount,
          recipientAddress,
          trackTitle: `Space Tip: ${selectedTipSpeaker.name}`,
          txHash,
          status: 'pending',
          timestamp: new Date().toISOString(),
        });

        await sendStreamChatMessage(roomData.id, {
          streamId: roomData.id,
          userId: auth.currentUser.uid,
          userName,
          userAvatar,
          text: `Sent ${amount} GRAM tip to ${selectedTipSpeaker.name}`,
          type: 'tip',
          tipAmount: amount,
          tipCurrency: 'TON',
        });
      }

      addNotification(`Tip submitted: ${amount} GRAM to ${selectedTipSpeaker.name}`, 'success');
      setShowTipModal(false);
    } catch (error: any) {
      toast.error(error?.message || 'Tip transaction could not be completed.');
    } finally {
      setIsSendingTip(false);
    }
  };

  const handlePlaySoundboardEffect = (effectName: string) => {
    addNotification(`Played sound effect: ${effectName}`, 'info');
    handleSendEmojiReaction('🔊');
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(300, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(800, audioCtx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    } catch (e) {
      // AudioContext unavailable
    }
  };

  const currentUid = user?.uid || userProfile?.uid || auth.currentUser?.uid || '';
  const isRoomCreator = Boolean(
    currentUid &&
      roomData &&
      (currentUid === roomData.ownerId ||
        currentUid === roomData.artistId ||
        currentUid === roomData.host.id)
  );
  const canManageRoom = Boolean(roomData && (isRoomCreator || isAdmin));

  const handleLeaveClick = () => {
    setShowLeaveConfirmModal(true);
  };

  const confirmLeaveRoom = () => {
    setShowLeaveConfirmModal(false);
    addNotification('Left Space Room.', 'info');
    navigate('/jamspace');
  };

  const handleConfirmTerminateRoom = async () => {
    if (!roomData || !canManageRoom || !currentUid || isTerminatingRoom) return;
    setIsTerminatingRoom(true);
    try {
      await terminateSpaceInFirestore(roomData.id, currentUid);
      try {
        const actorName = userProfile?.name || user?.displayName || (isRoomCreator ? 'Host' : 'Admin');
        await sendStreamChatMessage(roomData.id, {
          streamId: roomData.id,
          userId: currentUid,
          userName: actorName,
          userAvatar: userProfile?.avatar || user?.photoURL || getPlaceholderImage(actorName),
          text: `This room was terminated by ${isRoomCreator ? 'the room creator' : 'an administrator'}.`,
          type: 'system',
        });
      } catch {
        // Best-effort system chat notice
      }
      setShowTerminateConfirmModal(false);
      addNotification(`Terminated room "${roomData.title}".`, 'info');
      toast.success('Room terminated');
      navigate('/jamspace');
    } catch {
      toast.error('Could not terminate room. Only the room creator or an admin can terminate this room.');
    } finally {
      setIsTerminatingRoom(false);
    }
  };

  const handleConfirmDeleteRoom = async () => {
    if (!roomData || !canManageRoom || isTerminatingRoom) return;
    setIsTerminatingRoom(true);
    try {
      await deleteSpaceInFirestore(roomData.id);
      setShowTerminateConfirmModal(false);
      addNotification(`Deleted room "${roomData.title}".`, 'info');
      toast.success('Room permanently deleted');
      navigate('/jamspace');
    } catch {
      toast.error('Could not delete room. Only the room creator or an admin can delete this room.');
    } finally {
      setIsTerminatingRoom(false);
    }
  };

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success('Space Room link copied to clipboard!');
  };

  if (isRoomLoading) {
    return (
      <div className="min-h-screen bg-[#060D1C] text-white flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#00A3FF]/15 text-[#00A3FF] flex items-center justify-center">
            <Radio className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-slate-300">Connecting to Space Room...</p>
        </div>
      </div>
    );
  }

  if (!roomData) {
    return (
      <div className="min-h-screen bg-[#060D1C] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0B172E] rounded-2xl p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#00A3FF]/12 text-[#00A3FF] flex items-center justify-center mx-auto">
            <Radio className="w-7 h-7" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold tracking-tight text-white">
              {id ? 'Space Room Not Found' : 'No Live Space Rooms Active'}
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">
              {id
                ? 'This live audio space does not exist or has already ended.'
                : 'There are no live audio rooms streaming right now. Return to JamSpace to start a room or join the feed.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/jamspace')}
            className="w-full min-h-[44px] py-2.5 px-5 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-sm font-bold transition-colors cursor-pointer border-0"
          >
            Back to JamSpace
          </button>
        </div>
      </div>
    );
  }

  const allSpeakers = [roomData.host, ...roomData.speakers];
  const filteredListeners = roomData.listeners.filter(
    (l) =>
      l.name.toLowerCase().includes(searchListener.toLowerCase()) ||
      l.handle.toLowerCase().includes(searchListener.toLowerCase())
  );

  const allParticipantsList = [
    ...allSpeakers.map((sp) => ({
      id: sp.id,
      name: sp.name,
      handle: sp.handle,
      avatar: sp.avatar,
      role: sp.role,
      walletAddress: sp.walletAddress,
      isSpeaker: true,
      isHost: sp.role === 'Host',
      isMuted: sp.isMuted,
      isSpeaking: sp.isSpeaking,
      isVip: true,
      status: 'On Stage',
    })),
    ...roomData.listeners.map((l) => ({
      id: l.id,
      name: l.name,
      handle: l.handle,
      avatar: l.avatar,
      role: l.isVip ? 'VIP Listener' : 'Audience',
      walletAddress: '',
      isSpeaker: false,
      isHost: false,
      isMuted: true,
      isSpeaking: false,
      isVip: l.isVip || false,
      status: 'Listening',
    })),
  ];

  const filteredParticipantsList = allParticipantsList.filter((p) => {
    const matchesQuery =
      p.name.toLowerCase().includes(participantSearch.toLowerCase()) ||
      p.handle.toLowerCase().includes(participantSearch.toLowerCase());
    if (participantFilter === 'speakers') return matchesQuery && p.isSpeaker;
    if (participantFilter === 'vip') return matchesQuery && p.isVip;
    return matchesQuery;
  });

  return (
    <div className="min-h-screen bg-[#060D1C] text-white flex flex-col justify-between font-sans relative overflow-x-clip select-none pb-28">
      {/* Subtle Top Ambient Wash (No Neon Glow Blobs) */}
      <div
        className="absolute top-0 inset-x-0 h-80 pointer-events-none"
        style={{
          background: 'linear-gradient(180deg, rgba(0, 163, 255, 0.10) 0%, rgba(6, 13, 28, 0) 100%)',
        }}
      />

      {/* Floating Reactions Canvas Overlay */}
      <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
        <AnimatePresence>
          {floatingReactions.map((react) => (
            <motion.div
              key={react.id}
              initial={{ opacity: 1, y: '85vh', scale: 0.7, x: `${react.x}vw` }}
              animate={{ opacity: 0, y: '20vh', scale: 1.6, rotate: [0, 12, -12, 0] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.4, ease: 'easeOut' }}
              className="absolute text-4xl sm:text-5xl"
            >
              {react.emoji}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* TOP ROOM BAR HEADER (Borderless, Single-Row, Clean Metadata) */}
      <header className="sticky top-0 z-40 bg-[#060D1C]/85 backdrop-blur-md px-3 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={handleLeaveClick}
            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent hover:bg-white/[0.08] rounded-full text-white transition-colors cursor-pointer shrink-0 border-0"
            title="Back to JamSpace"
            aria-label="Back to JamSpace"
          >
            <TonJamBackArrow size="md" />
          </button>

          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-bold tracking-tight text-white truncate max-w-xl">
              {roomData.title}
            </h1>
            <div className="flex items-center gap-2 text-xs text-[#94A3B8] truncate mt-0.5">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${roomData.isLive ? 'text-[#00A3FF]' : 'text-rose-400'}`}>
                {roomData.isLive && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />}
                <span>{roomData.isLive ? 'Live' : 'Ended'}</span>
              </span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="truncate">{roomData.category}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="tabular-nums shrink-0">{roomData.listenerCount.toLocaleString()} listening</span>
              <span aria-hidden="true" className="hidden sm:inline text-white/25">·</span>
              <span className="hidden sm:inline font-mono tabular-nums text-white/80 shrink-0" title="Live Session Duration">
                {formatSessionDuration(sessionSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {roomData.isLive && !isJoined ? (
            <button
              type="button"
              onClick={handleJoinRoom}
              className="min-h-[44px] px-4 py-2 bg-[#00A3FF] hover:bg-[#24B8FF] text-white font-bold text-xs rounded-full transition-colors cursor-pointer flex items-center gap-1.5 border-0 whitespace-nowrap shrink-0"
            >
              <Radio className="w-4 h-4 shrink-0" />
              <span>Join Room</span>
            </button>
          ) : roomData.isLive && isJoined ? (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 px-2 whitespace-nowrap shrink-0">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
              <span>Connected</span>
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => setShowParticipantsPanel(true)}
            className="min-h-[44px] px-3 bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 hover:text-white rounded-full transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold border-0 whitespace-nowrap shrink-0"
            title="View Live Participants"
            aria-label="View Live Participants"
          >
            <Users className="w-4 h-4 text-[#00A3FF]" />
            <span className="hidden sm:inline">Participants</span>
            <span className="font-mono tabular-nums text-[#00A3FF]">{allParticipantsList.length}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="min-w-[44px] min-h-[44px] px-3 bg-white/[0.06] hover:bg-white/[0.11] text-slate-200 hover:text-white rounded-full transition-colors cursor-pointer flex items-center justify-center gap-1.5 text-xs font-semibold border-0 whitespace-nowrap shrink-0"
            title="Share Room"
            aria-label="Share Room"
          >
            <Share2 className="w-4 h-4 text-[#00A3FF]" />
            <span className="hidden sm:inline">Share</span>
          </button>

          {canManageRoom && (
            <button
              type="button"
              onClick={() => setShowTerminateConfirmModal(true)}
              className="min-h-[44px] px-3.5 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-full transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold border-0 whitespace-nowrap shrink-0"
              title={roomData.isLive ? 'Terminate Room' : 'Delete Room'}
              aria-label={roomData.isLive ? 'Terminate Room' : 'Delete Room'}
            >
              {roomData.isLive ? <Power className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
              <span className="hidden sm:inline">{roomData.isLive ? 'Terminate' : 'Delete'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleLeaveClick}
            className="min-h-[44px] px-3.5 bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 hover:text-white rounded-full transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-bold border-0 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Leave</span>
          </button>
        </div>
      </header>

      {/* MAIN SPACE ROOM CONTENT */}
      <div className="w-full max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
        {/* LEFT COLUMN: MAIN AUDIO STAGE, QUEUE & AUDIENCE (Col 8) */}
        <div className="lg:col-span-8 space-y-6 flex flex-col">
          {/* Mobile Tab Toggle (Stage / Live Chat / Audience) */}
          <div className="flex lg:hidden bg-[#0B172E] p-1 rounded-xl gap-1">
            {[
              { key: 'stage', label: 'Stage', icon: Radio },
              { key: 'chat', label: 'Live Chat', icon: MessageSquare },
              { key: 'listeners', label: `Audience (${roomData.listenerCount})`, icon: Users },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key as 'stage' | 'chat' | 'listeners')}
                aria-pressed={activeTab === tab.key}
                className={`flex-1 min-h-[44px] py-2 px-3 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-colors border-0 cursor-pointer whitespace-nowrap ${
                  activeTab === tab.key
                    ? 'bg-[#00A3FF] text-white'
                    : 'bg-transparent text-[#94A3B8] hover:text-white'
                }`}
              >
                <tab.icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* MAIN STAGE VIEW */}
          <div className={`space-y-6 ${activeTab !== 'stage' ? 'hidden lg:block' : ''}`}>
            {/* Terminated Room Banner OR Join Room Callout Banner */}
            {!roomData.isLive ? (
              <div className="bg-rose-500/10 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0">
                    <Power className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-white truncate">
                      This Room Has Ended
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      The live session was terminated by the room creator or an administrator.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate('/jamspace')}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#00A3FF] hover:bg-[#24B8FF] text-white font-bold text-xs rounded-full transition-colors cursor-pointer flex items-center justify-center gap-2 border-0 whitespace-nowrap shrink-0"
                >
                  <span>Back to JamSpace</span>
                </button>
              </div>
            ) : !isJoined ? (
              <div className="bg-[#0B172E] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-[#00A3FF]/15 text-[#00A3FF] flex items-center justify-center shrink-0">
                    <Radio className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold text-white truncate">
                      Join the Live Audio Stage
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Listen live with {roomData.listenerCount.toLocaleString()} fans, tip speakers, and vote on the track queue.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleJoinRoom}
                  className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 bg-[#00A3FF] hover:bg-[#24B8FF] text-white font-bold text-xs rounded-full transition-colors cursor-pointer flex items-center justify-center gap-2 border-0 whitespace-nowrap shrink-0"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>Join Room</span>
                </button>
              </div>
            ) : null}

            {/* LIVE SPEAKERS STAGE */}
            <section className="bg-[#0B172E] rounded-2xl p-4 sm:p-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Radio className="w-4 h-4 text-[#00A3FF]" />
                  <h2 className="text-base font-bold text-white tracking-tight">Live Stage</h2>
                  <span className="text-xs text-[#94A3B8] tabular-nums">
                    · {allSpeakers.length} {allSpeakers.length === 1 ? 'speaker' : 'speakers'}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono tabular-nums text-[#94A3B8] flex items-center gap-1.5" title="Live Session Duration">
                    <Clock className="w-3.5 h-3.5 text-[#00A3FF]" />
                    <span>{formatSessionDuration(sessionSeconds)}</span>
                  </span>

                  <button
                    type="button"
                    onClick={handleToggleDeafen}
                    className={`min-h-[40px] px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border-0 whitespace-nowrap ${
                      isRoomAudioMuted
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-white/[0.06] hover:bg-white/[0.11] text-slate-200'
                    }`}
                    title={isRoomAudioMuted ? 'Undeafen Audio Output' : 'Deafen Audio Output'}
                  >
                    {isRoomAudioMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#00A3FF]" />
                    )}
                    <span>{isRoomAudioMuted ? 'Muted' : 'Audio Live'}</span>
                  </button>
                </div>
              </div>

              {/* HOST & SPEAKERS GRID */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {allSpeakers.map((sp) => {
                  const isHost = sp.role === 'Host';
                  return (
                    <motion.div
                      key={sp.id}
                      whileHover={{ y: -2 }}
                      className={`relative rounded-2xl p-4 flex flex-col items-center justify-between text-center gap-3 transition-colors ${
                        sp.isSpeaking
                          ? 'bg-[#00A3FF]/16'
                          : 'bg-[#102242]/65 hover:bg-[#102242]'
                      }`}
                    >
                      {/* Avatar */}
                      <div className="relative mt-1">
                        <div
                          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full p-0.5 transition-colors ${
                            sp.isSpeaking ? 'bg-[#00A3FF]' : 'bg-white/10'
                          }`}
                        >
                          <img
                            src={sp.avatar}
                            alt={sp.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full rounded-full object-cover bg-[#060D1C]"
                          />
                        </div>

                        {/* Mic Indicator Badge */}
                        <div
                          className={`absolute bottom-0 right-0 w-6 h-6 rounded-full flex items-center justify-center text-white ${
                            sp.isMuted ? 'bg-rose-500' : 'bg-[#00A3FF]'
                          }`}
                          title={sp.isMuted ? 'Muted' : 'Mic Active'}
                        >
                          {sp.isMuted ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                        </div>
                      </div>

                      {/* Speaker Identity & Unboxed Role Metadata */}
                      <div className="space-y-0.5 w-full min-w-0">
                        <div className="flex items-center justify-center gap-1 min-w-0">
                          <h3 className="text-sm font-bold text-white truncate">{sp.name}</h3>
                          {isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        </div>
                        <p className="text-xs text-[#94A3B8] truncate">
                          <span className={isHost ? 'text-amber-300 font-semibold' : 'text-[#00A3FF] font-semibold'}>
                            {sp.role}
                          </span>
                          <span aria-hidden="true" className="mx-1 text-white/25">·</span>
                          <span className="font-mono">@{sp.handle}</span>
                        </p>
                      </div>

                      {/* Speaking Equalizer Bars */}
                      {sp.isSpeaking && !sp.isMuted && (
                        <div className="flex items-end justify-center gap-1 h-3" aria-hidden="true">
                          {STATIC_SPEAKING_BARS.map((lvl, i) => (
                            <div
                              key={i}
                              className="w-1 bg-[#00A3FF] rounded-full animate-pulse"
                              style={{ height: `${lvl}%` }}
                            />
                          ))}
                        </div>
                      )}

                      {/* Quick Tip Action */}
                      <button
                        type="button"
                        onClick={() => handleOpenTipModal(sp)}
                        className="min-h-[36px] px-3.5 py-1.5 bg-white/[0.06] hover:bg-[#00A3FF]/20 text-amber-300 hover:text-white rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border-0"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Tip</span>
                      </button>
                    </motion.div>
                  );
                })}
              </div>

              {/* PINNED TRACK / NFT DISCUSSION */}
              {roomData.pinnedTrack && (
                <div className="bg-[#102242]/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative group shrink-0 w-14 h-14 rounded-lg overflow-hidden bg-[#060D1C]">
                      <img
                        src={roomData.pinnedTrack.cover}
                        alt={roomData.pinnedTrack.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => togglePlay()}
                        aria-label={isPlaying ? 'Pause pinned track' : 'Play pinned track'}
                        className="absolute inset-0 bg-black/50 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer border-0"
                      >
                        {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                      </button>
                    </div>

                    <div className="min-w-0 space-y-0.5">
                      <p className="text-[11px] font-semibold text-[#00A3FF] flex items-center gap-1">
                        <Pin className="w-3 h-3" />
                        <span>Pinned Track</span>
                      </p>
                      <h3 className="text-sm font-bold text-white truncate">
                        {roomData.pinnedTrack.title}
                      </h3>
                      <p className="text-xs text-[#94A3B8] truncate">{roomData.pinnedTrack.artist}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="sm:text-right">
                      <p className="text-[11px] text-[#94A3B8]">Edition Price</p>
                      <p className="text-sm font-bold font-mono tabular-nums text-white">
                        {roomData.pinnedTrack.price}
                      </p>
                    </div>

                    <Link
                      to={`/nft/${roomData.pinnedTrack.id}`}
                      className="min-h-[40px] px-4 py-2 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>Collect</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </section>

            {/* LIVE SESSION PLAYLIST QUEUE & UPVOTE SYSTEM */}
            <section className="bg-[#0B172E] rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#00A3FF]/15 text-[#00A3FF] flex items-center justify-center shrink-0">
                    <ListMusic className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white tracking-tight">Session Track Queue</h2>
                    <p className="text-xs text-[#94A3B8]">
                      Upvote tracks to move them up next in the room rotation.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddTrackModal(true)}
                  className="min-h-[44px] px-4 py-2 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 shrink-0 border-0 whitespace-nowrap"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Submit Track</span>
                </button>
              </div>

              <div className="space-y-1.5">
                {queueTracks.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#94A3B8] bg-white/[0.02] rounded-xl">
                    No tracks queued yet. Submit a track for the session!
                  </div>
                ) : (
                  queueTracks.map((track, idx) => {
                    const currentUserHandle =
                      userProfile?.username || userProfile?.name || auth.currentUser?.uid || '';
                    const hasUpvoted = Boolean(currentUserHandle) && track.upvotedBy.includes(currentUserHandle);

                    return (
                      <motion.div
                        key={track.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2 }}
                        className={`px-3 py-2.5 rounded-xl transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          track.isPlaying
                            ? 'bg-[#00A3FF]/15'
                            : 'bg-transparent hover:bg-white/[0.05]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="shrink-0 text-center w-7">
                            {track.isPlaying ? (
                              <Music className="w-4 h-4 text-[#00A3FF] mx-auto" />
                            ) : (
                              <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                                {idx + 1}
                              </span>
                            )}
                          </div>

                          <div className="relative group shrink-0 w-12 h-12 rounded-lg overflow-hidden bg-[#060D1C]">
                            <img
                              src={track.cover}
                              alt={track.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => togglePlay()}
                              aria-label={track.isPlaying && isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                              className="absolute inset-0 bg-black/50 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center text-white transition-opacity cursor-pointer border-0"
                            >
                              {track.isPlaying && isPlaying ? (
                                <Pause className="w-4 h-4" />
                              ) : (
                                <Play className="w-4 h-4 ml-0.5" />
                              )}
                            </button>
                          </div>

                          <div className="min-w-0">
                            <h3
                              className={`text-sm font-bold truncate ${
                                track.isPlaying ? 'text-[#00A3FF]' : 'text-white'
                              }`}
                            >
                              {track.title}
                            </h3>
                            <p className="text-xs text-[#94A3B8] truncate">
                              <span>{track.artist}</span>
                              {track.genre && (
                                <>
                                  <span aria-hidden="true" className="mx-1.5 text-white/25">·</span>
                                  <span>{track.genre}</span>
                                </>
                              )}
                              <span aria-hidden="true" className="mx-1.5 text-white/25">·</span>
                              <span className="font-mono">@{track.submittedBy}</span>
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-10 sm:pl-0">
                          <span className="text-xs font-mono tabular-nums text-[#94A3B8]">
                            {track.duration}
                          </span>
                          {track.isPlaying ? (
                            <span className="text-xs font-semibold text-[#00A3FF] flex items-center gap-1.5 whitespace-nowrap">
                              <TrendingUp className="w-3.5 h-3.5" />
                              <span>Playing Now</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleUpvote(track.id)}
                              className={`min-h-[40px] px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5 border-0 whitespace-nowrap ${
                                hasUpvoted
                                  ? 'bg-[#00A3FF] text-white'
                                  : 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 hover:text-white'
                              }`}
                              title={hasUpvoted ? 'Remove upvote' : 'Upvote track'}
                            >
                              <ChevronUp className="w-4 h-4" />
                              <span className="font-mono tabular-nums">{track.upvotes}</span>
                              <span>{hasUpvoted ? 'Upvoted' : 'Upvote'}</span>
                            </button>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
              </div>
            </section>

            {/* AUDIENCE LISTENERS GRID SECTION */}
            <section className="bg-[#0B172E] rounded-2xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#00A3FF]" />
                  <h2 className="text-base font-bold text-white tracking-tight">Audience</h2>
                  <span className="text-xs text-[#94A3B8] font-mono tabular-nums">
                    · {roomData.listenerCount.toLocaleString()}
                  </span>
                </div>

                <div className="relative w-full sm:w-56">
                  <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Find listener..."
                    value={searchListener}
                    onChange={(e) => setSearchListener(e.target.value)}
                    className="w-full bg-white/[0.05] rounded-full pl-9 pr-4 py-2 text-xs text-white placeholder-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-[#00A3FF] border-0"
                  />
                </div>
              </div>

              {filteredListeners.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-4 text-center">
                  {roomData.listeners.length === 0
                    ? 'Be the first listener in the audience.'
                    : 'No listeners match your search.'}
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                  {filteredListeners.map((listener) => (
                    <div
                      key={listener.id}
                      className="bg-white/[0.03] hover:bg-white/[0.07] p-3 rounded-xl flex flex-col items-center text-center gap-2 transition-colors"
                    >
                      <div className="relative">
                        <img
                          src={listener.avatar}
                          alt={listener.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover bg-[#060D1C]"
                        />
                        {listener.isVip && (
                          <div
                            className="absolute -top-1 -right-1 bg-amber-400 text-[#060D1C] p-0.5 rounded-full"
                            title="VIP Listener"
                          >
                            <Sparkles className="w-2.5 h-2.5" />
                          </div>
                        )}
                      </div>
                      <div className="w-full min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{listener.name}</p>
                        <p className="text-[11px] text-[#94A3B8] truncate font-mono">@{listener.handle}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE CHAT & SOUNDBOARD (Col 4) */}
        <aside
          className={`lg:col-span-4 space-y-6 flex flex-col ${
            activeTab === 'chat' || activeTab === 'listeners' ? 'block' : 'hidden lg:flex'
          }`}
        >
          {/* REAL-TIME LIVESTREAM CHAT */}
          <div className="h-[520px] rounded-2xl overflow-hidden bg-[#0B172E]">
            <LivestreamChat
              roomId={roomData.id}
              roomTitle={roomData.title}
              hostName={roomData.host.name}
              hostId={roomData.host.id}
              currentUser={{
                uid: userProfile?.uid,
                name: userProfile?.name,
                username: userProfile?.username,
                avatar: userProfile?.avatar,
                isArtist: userProfile?.role === 'artist' || userProfile?.uid === roomData.host.id,
                isVip: true,
              }}
              onOpenTipModal={(amount) => {
                if (amount) setCustomTipAmount(amount.toString());
                setSelectedTipSpeaker(roomData.host);
                setShowTipModal(true);
              }}
              onOpenNFTDropModal={() => {
                toast.info('NFT Drop Launchpad opened for this live session');
              }}
            />
          </div>

          {/* QUICK SOUNDBOARD EFFECTS */}
          <section className="bg-[#0B172E] rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#00A3FF]" />
              <h3 className="text-sm font-bold text-white">Soundboard</h3>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { name: 'Airhorn', emoji: '📢' },
                { name: 'Vinyl Scratch', emoji: '🎛️' },
                { name: 'Crowd Cheer', emoji: '🎉' },
                { name: 'Bass Drop', emoji: '🔊' },
              ].map((fx) => (
                <button
                  key={fx.name}
                  type="button"
                  onClick={() => handlePlaySoundboardEffect(fx.name)}
                  className="min-h-[44px] px-3 py-2 bg-white/[0.05] hover:bg-white/[0.10] rounded-xl text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-2 transition-colors cursor-pointer border-0 whitespace-nowrap"
                >
                  <span className="text-base">{fx.emoji}</span>
                  <span className="truncate">{fx.name}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>

      {/* BOTTOM FLOATING AUDIO CONTROLS BAR (Borderless, Thumb-Ergonomic) */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-40 bg-[#081124]/95 backdrop-blur-xl px-3 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-2 sm:gap-4 transition-transform duration-300 ${
          isBottomBarHidden ? 'translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
        }`}
      >
        {/* Left: Mic, Audio Output, Raise Hand */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleToggleMic}
            className={`min-h-[44px] min-w-[44px] px-3 sm:px-4 rounded-full font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-0 whitespace-nowrap ${
              isMuted
                ? 'bg-white/[0.08] hover:bg-white/[0.14] text-slate-200'
                : 'bg-[#00A3FF] hover:bg-[#24B8FF] text-white'
            }`}
            title={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
            aria-label={isMuted ? 'Unmute Microphone' : 'Mute Microphone'}
          >
            {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Mic On'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleDeafen}
            className={`min-h-[44px] min-w-[44px] px-3 rounded-full font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-0 whitespace-nowrap ${
              isRoomAudioMuted
                ? 'bg-rose-500/20 text-rose-300'
                : 'bg-white/[0.08] hover:bg-white/[0.14] text-slate-200'
            }`}
            title={isRoomAudioMuted ? 'Undeafen Audio' : 'Deafen Audio'}
            aria-label={isRoomAudioMuted ? 'Undeafen Audio' : 'Deafen Audio'}
          >
            {isRoomAudioMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Headphones className="w-4 h-4 text-[#00A3FF]" />
            )}
            <span className="hidden md:inline">{isRoomAudioMuted ? 'Deafened' : 'Listen'}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleHandRaise}
            className={`min-h-[44px] min-w-[44px] px-3 rounded-full font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-0 whitespace-nowrap ${
              isHandRaised
                ? 'bg-amber-400 text-[#060D1C]'
                : 'bg-white/[0.08] hover:bg-white/[0.14] text-slate-200'
            }`}
            title={isHandRaised ? 'Lower Hand' : 'Raise Hand to Speak'}
            aria-label={isHandRaised ? 'Lower Hand' : 'Raise Hand to Speak'}
          >
            <Hand className="w-4 h-4" />
            <span className="hidden md:inline">{isHandRaised ? 'Hand Raised' : 'Raise Hand'}</span>
          </button>
        </div>

        {/* Center: Live Reactions Bar */}
        <div className="relative flex items-center gap-1 bg-white/[0.05] px-1.5 py-1 rounded-full">
          {['🔥', '🎵', '💎', '🚀', '👏'].map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleSendEmojiReaction(emoji)}
              className="w-9 h-9 hover:bg-white/[0.10] rounded-full text-lg flex items-center justify-center transition-transform cursor-pointer active:scale-110 border-0 bg-transparent"
              title={`React with ${emoji}`}
            >
              {emoji}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setShowReactionMenu(!showReactionMenu)}
            className={`min-h-[36px] px-2.5 rounded-full text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer border-0 ${
              showReactionMenu
                ? 'bg-[#00A3FF] text-white'
                : 'bg-white/[0.08] hover:bg-white/[0.14] text-slate-200'
            }`}
            title="More Reactions"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">More</span>
          </button>

          {/* FLOATING REACTION MENU POPOVER */}
          <AnimatePresence>
            {showReactionMenu && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                transition={{ duration: 0.18 }}
                className="absolute bottom-14 left-1/2 -translate-x-1/2 w-80 sm:w-96 bg-[#0B172E] rounded-2xl p-4 shadow-2xl z-50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-[#00A3FF]" />
                    <h4 className="text-xs font-bold text-white">Live Reactions</h4>
                  </div>

                  {reactionCombo && (
                    <span className="text-[11px] font-mono font-semibold text-[#00A3FF]">
                      {reactionCombo.emoji} x{reactionCombo.count}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowReactionMenu(false)}
                    className="p-1.5 rounded-full hover:bg-white/[0.08] text-[#94A3B8] hover:text-white transition-colors cursor-pointer border-0 bg-transparent"
                    aria-label="Close reactions menu"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-[#94A3B8]">Hype</span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {['🔥', '⚡', '💥', '💯', '💣', '📈'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleSendEmojiReaction(emoji)}
                          className="p-2 bg-white/[0.04] hover:bg-[#00A3FF]/20 rounded-xl text-xl flex items-center justify-center transition-colors cursor-pointer border-0"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-[#94A3B8]">Music</span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {['🎵', '🎶', '🎧', '🎷', '🎸', '🔊'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleSendEmojiReaction(emoji)}
                          className="p-2 bg-white/[0.04] hover:bg-[#00A3FF]/20 rounded-xl text-xl flex items-center justify-center transition-colors cursor-pointer border-0"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-[#94A3B8]">Support</span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {['❤️', '💖', '💎', '👏', '👑', '🚀'].map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleSendEmojiReaction(emoji)}
                          className="p-2 bg-white/[0.04] hover:bg-[#00A3FF]/20 rounded-xl text-xl flex items-center justify-center transition-colors cursor-pointer border-0"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#94A3B8]">Burst:</span>
                  <div className="flex items-center gap-1.5">
                    {['🔥', '🎵', '❤️'].map((emoji) => (
                      <button
                        key={`burst-${emoji}`}
                        type="button"
                        onClick={() => handleSendEmojiReaction(emoji, 5)}
                        className="px-2.5 py-1 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 border-0"
                      >
                        <span>{emoji}</span>
                        <span>x5</span>
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right: Tip Host */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenTipModal(roomData.host)}
            className="min-h-[44px] px-4 bg-[#00A3FF] hover:bg-[#24B8FF] text-white font-bold text-xs rounded-full flex items-center gap-1.5 transition-colors cursor-pointer border-0 whitespace-nowrap"
          >
            <Coins className="w-4 h-4" />
            <span className="hidden sm:inline">Tip Host</span>
          </button>
        </div>
      </div>

      {/* TIPPING MODAL OVERLAY */}
      <AnimatePresence>
        {showTipModal && selectedTipSpeaker && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="bg-[#0B172E] rounded-2xl p-6 sm:p-7 max-w-md w-full space-y-5 shadow-2xl relative"
            >
              <div className="text-center space-y-2.5">
                <div className="w-14 h-14 rounded-2xl bg-[#00A3FF]/15 text-[#00A3FF] flex items-center justify-center mx-auto">
                  <Coins className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-bold text-white tracking-tight">
                  Tip {selectedTipSpeaker.name}
                </h3>
                <p className="text-xs text-[#94A3B8]">
                  Send GRAM directly to <span className="font-semibold text-white">@{selectedTipSpeaker.handle}</span>.
                </p>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {['1', '5', '10', '25'].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setCustomTipAmount(amt)}
                    className={`min-h-[44px] py-2 rounded-xl font-bold text-xs transition-colors cursor-pointer border-0 ${
                      customTipAmount === amt
                        ? 'bg-[#00A3FF] text-white'
                        : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    {amt} GRAM
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#94A3B8] block">
                  Custom Amount
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={customTipAmount}
                    onChange={(e) => setCustomTipAmount(e.target.value)}
                    className="w-full bg-white/[0.05] rounded-xl px-4 py-3 text-sm text-white font-mono focus:outline-none focus:ring-1 focus:ring-[#00A3FF] border-0"
                    placeholder="Enter amount..."
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-[#00A3FF]">
                    GRAM
                  </span>
                </div>
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setShowTipModal(false)}
                  disabled={isSendingTip}
                  className="flex-1 min-h-[44px] py-2.5 bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-full font-bold text-xs cursor-pointer border-0"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirmTip}
                  disabled={isSendingTip}
                  className="flex-1 min-h-[44px] py-2.5 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full font-bold text-xs cursor-pointer disabled:opacity-50 border-0"
                >
                  {isSendingTip ? 'Sending...' : 'Send Tip'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PARTICIPANTS DRAWER PANEL */}
      <AnimatePresence>
        {showParticipantsPanel && (
          <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowParticipantsPanel(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-md"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 240 }}
              className="relative w-full max-w-md bg-[#081124] h-full flex flex-col z-10 shadow-2xl overflow-hidden"
            >
              <div className="p-4 sm:p-5 bg-[#060D1C] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#00A3FF]/15 text-[#00A3FF] flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white tracking-tight">
                      Participants ({allParticipantsList.length})
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      {roomData.isLive ? 'Live Session' : 'Session Inactive'} · {roomData.listenerCount.toLocaleString()} listening
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowParticipantsPanel(false)}
                  className="min-w-[44px] min-h-[44px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center justify-center border-0"
                  aria-label="Close Participants Panel"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 space-y-3 bg-[#0B172E]/50 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={participantSearch}
                    onChange={(e) => setParticipantSearch(e.target.value)}
                    placeholder="Search participants..."
                    className="w-full bg-white/[0.05] rounded-full pl-10 pr-12 py-2.5 text-xs text-white placeholder-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-[#00A3FF] border-0"
                  />
                  {participantSearch && (
                    <button
                      type="button"
                      onClick={() => setParticipantSearch('')}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white text-xs cursor-pointer border-0 bg-transparent"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1 bg-white/[0.05] p-1 rounded-xl text-xs font-bold">
                  {(['all', 'speakers', 'vip'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setParticipantFilter(f)}
                      aria-pressed={participantFilter === f}
                      className={`min-h-[38px] rounded-lg transition-colors cursor-pointer text-center border-0 ${
                        participantFilter === f
                          ? 'bg-[#00A3FF] text-white'
                          : 'bg-transparent text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {f === 'all'
                        ? `All (${allParticipantsList.length})`
                        : f === 'speakers'
                        ? `Stage (${allSpeakers.length})`
                        : `VIP (${allParticipantsList.filter((p) => p.isVip).length})`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-1.5">
                {filteredParticipantsList.length === 0 ? (
                  <div className="text-center py-12 space-y-2 text-[#94A3B8]">
                    <Users className="w-8 h-8 mx-auto text-slate-600" />
                    <p className="text-sm font-semibold text-white">No matching participants</p>
                    <p className="text-xs">Try searching for a different name or clear filters.</p>
                  </div>
                ) : (
                  filteredParticipantsList.map((participant) => (
                    <div
                      key={participant.id}
                      className={`p-3 rounded-xl transition-colors flex items-center justify-between gap-3 ${
                        participant.isSpeaking ? 'bg-[#00A3FF]/12' : 'bg-white/[0.03] hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={participant.avatar}
                            alt={participant.name}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover bg-[#060D1C]"
                          />
                          <div
                            className={`absolute -bottom-0.5 -right-0.5 p-1 rounded-full ${
                              participant.isSpeaker
                                ? participant.isMuted
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-[#00A3FF] text-white'
                                : 'bg-[#102242] text-slate-300'
                            }`}
                          >
                            {participant.isSpeaker ? (
                              participant.isMuted ? (
                                <MicOff className="w-2.5 h-2.5" />
                              ) : (
                                <Mic className="w-2.5 h-2.5" />
                              )
                            ) : (
                              <Headphones className="w-2.5 h-2.5" />
                            )}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-white truncate">
                              {participant.name}
                            </span>
                            {participant.isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                            {participant.isVip && !participant.isHost && (
                              <Award className="w-3.5 h-3.5 text-[#00A3FF] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#94A3B8] truncate">
                            <span>{participant.role}</span>
                            <span aria-hidden="true" className="mx-1 text-white/25">·</span>
                            <span className="font-mono">@{participant.handle}</span>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {participant.isSpeaker ? (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedTipSpeaker({
                                id: participant.id,
                                name: participant.name,
                                handle: participant.handle,
                                avatar: participant.avatar,
                                role: participant.role as 'Artist' | 'Speaker' | 'Host' | 'Co-Host',
                                walletAddress: participant.walletAddress,
                                isMuted: participant.isMuted,
                                isSpeaking: participant.isSpeaking,
                                gramsEarned: 0,
                              });
                              setShowTipModal(true);
                            }}
                            className="min-h-[36px] px-3 py-1 bg-white/[0.06] hover:bg-[#00A3FF]/20 text-amber-300 hover:text-white rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 border-0"
                          >
                            <Coins className="w-3.5 h-3.5" />
                            <span>Tip</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              toast.success(`Invited @${participant.handle} to Stage!`);
                            }}
                            className="min-h-[36px] px-3 py-1 bg-white/[0.06] hover:bg-[#00A3FF] text-slate-200 hover:text-white rounded-full text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1 border-0"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Invite</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="p-3.5 bg-[#060D1C] flex items-center justify-between text-xs text-[#94A3B8] shrink-0">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#00A3FF]" />
                  <span>{roomData.category}</span>
                </span>
                <span className="font-semibold text-slate-200 tabular-nums">
                  {allParticipantsList.filter((p) => p.isSpeaker).length} Stage ·{' '}
                  {allParticipantsList.filter((p) => !p.isSpeaker).length} Audience
                </span>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* LEAVE ROOM CONFIRMATION DIALOG MODAL */}
      <AnimatePresence>
        {showLeaveConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLeaveConfirmModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="relative w-full max-w-md bg-[#0B172E] rounded-2xl p-6 shadow-2xl z-10 space-y-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white">Leave Space Room?</h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    You will disconnect from <span className="text-white font-semibold">{roomData.title}</span> and stop listening to the live audio stream.
                  </p>
                </div>
              </div>

              <div className="bg-white/[0.04] rounded-xl p-3 flex items-center justify-between text-xs text-slate-300">
                <span className="font-mono tabular-nums">Session · {formatSessionDuration(sessionSeconds)}</span>
                <span className="flex items-center gap-1.5 text-[#00A3FF] font-semibold tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  <span>{roomData.listenerCount.toLocaleString()} listening</span>
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowLeaveConfirmModal(false)}
                  className="flex-1 min-h-[44px] py-2.5 px-4 bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-full font-bold text-xs transition-colors cursor-pointer border-0"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={confirmLeaveRoom}
                  className="flex-1 min-h-[44px] py-2.5 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-full font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 border-0"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Leave Room</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* TERMINATE / DELETE ROOM CONFIRMATION MODAL (CREATOR OR ADMIN ONLY) */}
      <AnimatePresence>
        {showTerminateConfirmModal && canManageRoom && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isTerminatingRoom && setShowTerminateConfirmModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="terminate-room-title"
              className="relative w-full max-w-md bg-[#0B172E] rounded-2xl p-6 shadow-2xl z-10 space-y-5"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-rose-500/15 text-rose-400 flex items-center justify-center shrink-0">
                  {roomData.isLive ? <Power className="w-5 h-5" /> : <Trash2 className="w-5 h-5" />}
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 id="terminate-room-title" className="text-base font-bold text-white">
                    {roomData.isLive ? 'Terminate Created Room?' : 'Delete Ended Room?'}
                  </h3>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    {roomData.isLive ? (
                      <>
                        Terminating <span className="text-white font-semibold">{roomData.title}</span> will immediately end the live session for all participants and remove it from active JamSpaces.
                      </>
                    ) : (
                      <>
                        Permanently delete <span className="text-white font-semibold">{roomData.title}</span> from JamSpace history. This cannot be undone.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="bg-white/[0.04] rounded-xl p-3 flex items-center justify-between text-xs text-slate-300">
                <span>
                  {isRoomCreator ? 'Room Creator' : 'Administrator'}
                </span>
                <span className="flex items-center gap-1.5 text-[#00A3FF] font-semibold tabular-nums">
                  <Users className="w-3.5 h-3.5" />
                  <span>{roomData.listenerCount.toLocaleString()} listening</span>
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isTerminatingRoom}
                    onClick={() => setShowTerminateConfirmModal(false)}
                    className="flex-1 min-h-[44px] py-2.5 px-4 bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-full font-bold text-xs transition-colors cursor-pointer border-0 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  {roomData.isLive ? (
                    <button
                      type="button"
                      disabled={isTerminatingRoom}
                      onClick={handleConfirmTerminateRoom}
                      className="flex-1 min-h-[44px] py-2.5 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-full font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 border-0 disabled:opacity-50"
                    >
                      <Power className="w-4 h-4" />
                      <span>{isTerminatingRoom ? 'Terminating...' : 'Terminate Room'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isTerminatingRoom}
                      onClick={handleConfirmDeleteRoom}
                      className="flex-1 min-h-[44px] py-2.5 px-4 bg-rose-600 hover:bg-rose-500 text-white rounded-full font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 border-0 disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>{isTerminatingRoom ? 'Deleting...' : 'Delete Room'}</span>
                    </button>
                  )}
                </div>

                {roomData.isLive && (
                  <button
                    type="button"
                    disabled={isTerminatingRoom}
                    onClick={handleConfirmDeleteRoom}
                    className="w-full min-h-[40px] py-2 px-4 bg-transparent hover:bg-white/[0.05] text-rose-300 hover:text-rose-200 rounded-full font-semibold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5 border-0 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Or permanently delete room</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SUBMIT TRACK TO QUEUE MODAL */}
      <AnimatePresence>
        {showAddTrackModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddTrackModal(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-md"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              className="relative w-full max-w-lg bg-[#0B172E] rounded-2xl p-6 sm:p-7 shadow-2xl z-10 space-y-5"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#00A3FF]/15 text-[#00A3FF] flex items-center justify-center shrink-0">
                    <ListMusic className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Submit Track to Queue</h3>
                    <p className="text-xs text-[#94A3B8]">
                      Add a track for the room to upvote in real time
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddTrackModal(false)}
                  className="min-w-[40px] min-h-[40px] rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-colors cursor-pointer flex items-center justify-center border-0"
                  aria-label="Close submit track modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddTrackToQueue} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    Track Title <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newTrackTitle}
                    onChange={(e) => setNewTrackTitle(e.target.value)}
                    placeholder="e.g. Lagos City Lights (VIP Remix)"
                    className="w-full bg-white/[0.05] rounded-xl px-4 py-3 text-sm text-white placeholder-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-[#00A3FF] border-0"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">
                    Artist / Creator <span className="text-rose-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newTrackArtist}
                    onChange={(e) => setNewTrackArtist(e.target.value)}
                    placeholder="e.g. Amina Sound ft. Kofi Beats"
                    className="w-full bg-white/[0.05] rounded-xl px-4 py-3 text-sm text-white placeholder-[#94A3B8] focus:outline-none focus:ring-1 focus:ring-[#00A3FF] border-0"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-200 block">Genre</label>
                  <select
                    value={newTrackGenre}
                    onChange={(e) => setNewTrackGenre(e.target.value)}
                    className="w-full bg-[#102242] rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:ring-1 focus:ring-[#00A3FF] border-0"
                  >
                    <option value="Afrobeats">Afrobeats</option>
                    <option value="Amapiano">Amapiano</option>
                    <option value="Afro-Genesis">Afro-Genesis</option>
                    <option value="Electronic">Electronic / Synthwave</option>
                    <option value="Hip-Hop">Hip-Hop / Rap</option>
                    <option value="Chillhop">Chillhop / R&B</option>
                  </select>
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAddTrackModal(false)}
                    className="flex-1 min-h-[44px] py-2.5 bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 rounded-full text-xs font-bold transition-colors cursor-pointer border-0"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 min-h-[44px] py-2.5 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 border-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add to Queue</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default SpaceRoom;
