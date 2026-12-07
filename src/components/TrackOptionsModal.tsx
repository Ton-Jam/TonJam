import React, { useState, useEffect } from 'react';
import {
  Play,
  Pause,
  ListMusic,
  Plus,
  Heart,
  Share2,
  Copy,
  Check,
  Info,
  User,
  Coins,
  Gem,
  SlidersHorizontal,
  Trash2,
  Flag,
  ChevronRight,
  X,
  BadgeCheck,
} from 'lucide-react';
import { TonJamBackArrow } from '@/components/icons/TonJamBackArrow';
import { Track } from '@/types';
import { useAudio } from '@/contexts/AudioContext';
import { useNavigate } from 'react-router-dom';
import { cn, getPlaceholderImage } from '@/lib/utils';
import AddToPlaylistModal from './AddToPlaylistModal';
import TrackMonetizationModal from './TrackMonetizationModal';
import TipArtistModal from './TipArtistModal';
import { Button } from '@/components/ui/button';

interface TrackOptionsModalProps {
  track: Track;
  onClose: () => void;
  onRemove?: () => void;
}

interface ActionItem {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  color: string;
  iconColor: string;
  action: () => void;
}

const TrackOptionsModal: React.FC<TrackOptionsModalProps> = ({ track, onClose, onRemove }) => {
  const navigate = useNavigate();
  const {
    addNotification,
    addToQueue,
    likedTrackIds,
    toggleLikeTrack,
    userProfile,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    artists = [],
  } = useAudio();

  const [showAddToPlaylistModal, setShowAddToPlaylistModal] = useState(false);
  const [showMonetizationModal, setShowMonetizationModal] = useState(false);
  const [showTipModal, setShowTipModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Escape key handler for fast keyboard dismissal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const isLiked = likedTrackIds.includes(track.id);
  const isArtist = userProfile?.uid === track.artistId;
  const isCurrentPlaying = currentTrack?.id === track.id && isPlaying;

  const artistData = artists.find((a) => a.uid === track.artistId || a.name === track.artist);
  const isVerified = Boolean(
    track.artistVerified || artistData?.verified || artistData?.isVerifiedArtist
  );

  const trackShareUrl = `${window.location.origin}/#/track/${track.id}`;

  const handleCopyLink = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(trackShareUrl);
      }
      setCopiedLink(true);
      addNotification('Track link copied to clipboard', 'success');
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      addNotification('Could not copy track link', 'error');
    }
  };

  const handleAction = async (action: string) => {
    switch (action) {
      case 'playback':
        if (currentTrack?.id === track.id) {
          togglePlay();
        } else {
          playTrack(track);
        }
        onClose();
        break;
      case 'queue':
        addToQueue(track);
        addNotification(`"${track.title}" added to queue`, 'info');
        onClose();
        break;
      case 'playlist':
        setShowAddToPlaylistModal(true);
        break;
      case 'like':
        toggleLikeTrack(track.id);
        onClose();
        break;
      case 'details':
        navigate(`/track/${track.id}`);
        onClose();
        break;
      case 'artist':
        if (track.artistId) {
          navigate(`/artist/${track.artistId}`);
        } else if (artistData?.uid) {
          navigate(`/artist/${artistData.uid}`);
        } else {
          navigate('/discover');
        }
        onClose();
        break;
      case 'tip':
        setShowTipModal(true);
        break;
      case 'mint':
        if (track.isNFT) {
          navigate('/marketplace');
        } else {
          navigate('/mint', { state: { track } });
        }
        onClose();
        break;
      case 'monetize':
        setShowMonetizationModal(true);
        break;
      case 'share': {
        const shareData = {
          title: track.title,
          text: `Check out "${track.title}" by ${track.artist} on TonJam!`,
          url: trackShareUrl,
        };

        if (navigator.share) {
          navigator.share(shareData).catch((err) => {
            if (err.name !== 'AbortError') {
              console.error('Error sharing:', err);
            }
          });
        } else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(trackShareUrl);
          addNotification('Track link copied to clipboard', 'success');
        }
        onClose();
        break;
      }
      case 'report':
        addNotification('Thank you. Track has been reported for review.', 'info');
        onClose();
        break;
    }
  };

  if (showAddToPlaylistModal) {
    return (
      <AddToPlaylistModal
        track={track}
        onClose={() => {
          setShowAddToPlaylistModal(false);
          onClose();
        }}
      />
    );
  }

  if (showMonetizationModal) {
    return (
      <TrackMonetizationModal
        track={track}
        isOpen={true}
        onClose={() => {
          setShowMonetizationModal(false);
          onClose();
        }}
      />
    );
  }

  if (showTipModal) {
    return (
      <TipArtistModal
        track={track}
        onClose={() => {
          setShowTipModal(false);
          onClose();
        }}
      />
    );
  }

  const quickActions = [
    {
      id: 'playback',
      icon: isCurrentPlaying ? Pause : Play,
      label: isCurrentPlaying ? 'Pause Track' : 'Play Track',
      active: isCurrentPlaying,
      accentClass: isCurrentPlaying ? 'bg-[#00B4D8]/15 text-[#00B4D8]' : 'bg-[#0D1628] text-white',
      iconClass: isCurrentPlaying ? 'text-[#00B4D8]' : 'text-[#00B4D8]',
      action: () => handleAction('playback'),
    },
    {
      id: 'like',
      icon: Heart,
      label: isLiked ? 'Remove from Liked' : 'Like Track',
      active: isLiked,
      accentClass: isLiked ? 'bg-red-500/12 text-red-300' : 'bg-[#0D1628] text-white',
      iconClass: isLiked ? 'text-red-500 fill-current' : 'text-slate-300',
      action: () => handleAction('like'),
    },
    {
      id: 'queue',
      icon: ListMusic,
      label: 'Add to Queue',
      active: false,
      accentClass: 'bg-[#0D1628] text-white',
      iconClass: 'text-slate-300',
      action: () => handleAction('queue'),
    },
    {
      id: 'share',
      icon: Share2,
      label: 'Share Track',
      active: false,
      accentClass: 'bg-[#0D1628] text-white',
      iconClass: 'text-slate-300',
      action: () => handleAction('share'),
    },
  ];

  const libraryActions: ActionItem[] = [
    {
      id: 'playlist',
      icon: Plus,
      label: 'Add to Playlist',
      color: 'text-white',
      iconColor: 'text-slate-300 group-hover:text-white',
      action: () => handleAction('playlist'),
    },
    {
      id: 'copy-link',
      icon: copiedLink ? Check : Copy,
      label: copiedLink ? 'Link Copied' : 'Copy Track Link',
      color: copiedLink ? 'text-[#00B4D8]' : 'text-white',
      iconColor: copiedLink ? 'text-[#00B4D8]' : 'text-slate-300 group-hover:text-white',
      action: () => {
        void handleCopyLink();
      },
    },
  ];

  const detailActions: ActionItem[] = [
    {
      id: 'details',
      icon: Info,
      label: 'View Track Details',
      color: 'text-white',
      iconColor: 'text-slate-300 group-hover:text-white',
      action: () => handleAction('details'),
    },
    {
      id: 'artist',
      icon: User,
      label: `View Artist (${track.artist})`,
      color: 'text-white',
      iconColor: 'text-slate-300 group-hover:text-white',
      action: () => handleAction('artist'),
    },
  ];

  const monetizationActions: ActionItem[] = [
    {
      id: 'tip',
      icon: Coins,
      label: 'Tip Artist (TON / GRAM)',
      color: 'text-white',
      iconColor: 'text-amber-400',
      action: () => handleAction('tip'),
    },
    {
      id: 'mint',
      icon: Gem,
      label: track.isNFT ? 'View on NFT Marketplace' : 'Mint Track as Music NFT',
      color: 'text-white',
      iconColor: 'text-purple-400',
      action: () => handleAction('mint'),
    },
    ...(isArtist
      ? [
          {
            id: 'monetize',
            icon: SlidersHorizontal,
            label: 'Configure Monetization',
            color: 'text-white',
            iconColor: 'text-cyan-400',
            action: () => handleAction('monetize'),
          },
        ]
      : []),
  ];

  const managementActions: ActionItem[] = [
    ...(onRemove
      ? [
          {
            id: 'remove',
            icon: Trash2,
            label: 'Remove from List',
            color: 'text-red-400',
            iconColor: 'text-red-400',
            action: () => {
              onRemove();
              onClose();
            },
          },
        ]
      : []),
    {
      id: 'report',
      icon: Flag,
      label: 'Report Track',
      color: 'text-slate-300',
      iconColor: 'text-slate-400 group-hover:text-amber-400',
      action: () => handleAction('report'),
    },
  ];

  const actionGroups = [
    { title: 'Library & Link', items: libraryActions },
    { title: 'Track & Artist', items: detailActions },
    { title: 'Support & Web3', items: monetizationActions },
    { title: 'Manage', items: managementActions },
  ];

  const coverSrc = track.coverUrl || getPlaceholderImage(`track-${track.id}`);
  const durationLabel = track.duration
    ? `${Math.floor(track.duration / 60)}:${String(track.duration % 60).padStart(2, '0')}`
    : null;

  return (
    <div
      data-tonjam-modal="true"
      className="fixed inset-0 z-[100] bg-[var(--tj-color-bg-primary,#080D1A)] text-white flex flex-col overflow-y-auto overflow-x-clip animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Track options screen"
    >
      {/* Static Scroll-Away Header */}
      <header
        style={{
          background: 'var(--tj-header-bg, transparent)',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
        }}
        className="relative z-20 w-full h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between translate-y-0 bg-transparent backdrop-blur-none backdrop-filter-none border-none shadow-none select-none shrink-0"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close track options"
            className="w-11 h-11 min-w-[44px] min-h-[44px] -ml-2 rounded-full text-white hover:bg-white/10 active:scale-95 transition-all flex items-center justify-center cursor-pointer border-0 outline-none shrink-0 bg-transparent"
          >
            <TonJamBackArrow size="md" />
          </button>

          <h2 className="text-[18px] sm:text-[20px] font-bold text-white tracking-tight truncate">
            Track Options
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all cursor-pointer border-0 bg-transparent shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      <div className="w-full max-w-xl mx-auto px-4 sm:px-6 pt-1 pb-[calc(env(safe-area-inset-bottom,16px)+32px)] space-y-5">
        {/* Track Hero Banner (borderless surface, outline strictly on cover art) */}
        <div className="flex flex-row items-center gap-4 p-4 rounded-[10px] bg-[var(--tj-color-surface-default,#0D1628)] border-0 shadow-none">
          <div className="relative w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-[8px] overflow-hidden bg-[var(--tj-color-surface-elevated,#111F36)] border border-white/10 shrink-0">
            <img
              src={coverSrc}
              className="w-full h-full object-cover"
              alt={track.title}
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getPlaceholderImage(`track-${track.id}`);
              }}
              loading="eager"
            />
          </div>

          <div className="flex-1 min-w-0 space-y-1 text-left">
            <h1 className="text-base sm:text-lg font-bold text-white truncate tracking-tight">
              {track.title}
            </h1>

            <div className="flex items-center gap-1.5 min-w-0">
              <p className="text-xs sm:text-sm font-medium text-slate-300 truncate">
                {track.artist}
              </p>
              {isVerified && (
                <BadgeCheck
                  className="w-3.5 h-3.5 text-[#00A3FF] shrink-0 fill-[#00A3FF]/20"
                  aria-label="Verified Artist"
                />
              )}
            </div>

            {(track.genre || durationLabel || track.isNFT) && (
              <div className="flex items-center gap-2 pt-0.5 flex-wrap text-xs font-mono tabular-nums text-[var(--tj-color-text-secondary,#C2C7CD)]">
                {track.genre && (
                  <span className="font-sans text-slate-300">{track.genre}</span>
                )}
                {track.genre && durationLabel && (
                  <span className="text-slate-500" aria-hidden="true">·</span>
                )}
                {durationLabel && <span>{durationLabel}</span>}
                {track.isNFT && (
                  <>
                    {(track.genre || durationLabel) && (
                      <span className="text-slate-500" aria-hidden="true">·</span>
                    )}
                    <span className="text-[var(--tj-color-brand-primary,#00B4D8)] font-semibold">
                      {track.price ? `NFT · ${track.price} GRAM` : 'NFT'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions Grid */}
        <div
          className="grid grid-cols-2 gap-2"
          role="group"
          aria-label="Quick track actions"
        >
          {quickActions.map((qa) => (
            <button
              key={qa.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                qa.action();
              }}
              aria-label={qa.label}
              aria-pressed={qa.id === 'playback' || qa.id === 'like' ? qa.active : undefined}
              className={cn(
                'min-h-[48px] px-3.5 py-2.5 rounded-[10px] flex items-center gap-2.5 text-left transition-colors active:scale-[0.98] cursor-pointer border-0 shadow-none hover:bg-[#111F36]',
                qa.accentClass
              )}
            >
              <qa.icon className={cn('w-4 h-4 shrink-0', qa.iconClass)} />
              <span className="text-xs sm:text-sm font-medium whitespace-nowrap truncate">
                {qa.label}
              </span>
            </button>
          ))}
        </div>

        {/* Grouped Action Sections */}
        <div className="space-y-4" role="menu" aria-label="Track actions">
          {actionGroups.map((group) => (
            <section key={group.title} className="space-y-1.5">
              <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <div className="rounded-[10px] bg-[var(--tj-color-surface-default,#0D1628)] p-1.5 space-y-0.5 border-0 shadow-none">
                {group.items.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="menuitem"
                    onClick={(e) => {
                      e.stopPropagation();
                      opt.action();
                    }}
                    aria-label={opt.label}
                    className="w-full min-h-[48px] flex items-center justify-between px-3.5 py-2.5 rounded-[8px] hover:bg-[var(--tj-color-surface-elevated,#111F36)] active:bg-[var(--tj-color-surface-hover,#132B49)] transition-colors text-left group cursor-pointer border-0 bg-transparent"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <opt.icon className={cn('h-4 w-4 shrink-0', opt.iconColor)} />
                      <span className={cn('text-xs sm:text-sm font-medium truncate', opt.color)}>
                        {opt.label}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-slate-200 transition-colors shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>

        {/* Bottom Done / Cancel CTA */}
        <div className="pt-1">
          <Button
            type="button"
            onClick={onClose}
            aria-label="Cancel and close options"
            className="w-full rounded-[8px] h-12 text-xs sm:text-sm font-bold bg-[var(--tj-color-surface-elevated,#111F36)] hover:bg-[var(--tj-color-surface-hover,#132B49)] text-white transition-all cursor-pointer border-0 shadow-none"
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );
};

export default TrackOptionsModal;
