import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, PanInfo } from "motion/react";
import { Play, Pause, ListMusic, ChevronUp, Music2 } from "lucide-react";
import { useAudio } from "@/contexts/AudioContext";
import { getPlaceholderImage } from "@/lib/utils";
import { useCoverColor } from "@/lib/color-utils";
import VerifiedArtistBadge from "@/components/common/VerifiedArtistBadge";

interface MiniPlayerProps {
  onQueueClick?: () => void;
  isMobileNavHidden?: boolean;
}

interface ScrollingTextProps {
  text: string;
  className?: string;
  containerClassName?: string;
  id?: string;
  speed?: number; // pixels per second for readable scrolling
}

const ScrollingText: React.FC<ScrollingTextProps> = ({
  text,
  className = "",
  containerClassName = "",
  id,
  speed = 35,
}) => {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const measureRef = React.useRef<HTMLSpanElement>(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [duration, setDuration] = useState(10);

  useEffect(() => {
    const updateOverflow = () => {
      if (containerRef.current && measureRef.current) {
        const containerWidth = containerRef.current.clientWidth;
        const textWidth = measureRef.current.offsetWidth || measureRef.current.scrollWidth;
        const overflowing = textWidth > containerWidth + 2;
        setIsOverflowing(overflowing);
        if (overflowing) {
          const totalDistance = textWidth + 32;
          const calculatedDuration = Math.max(6, Math.min(30, totalDistance / speed));
          setDuration(calculatedDuration);
        }
      }
    };

    updateOverflow();

    const resizeObserver = new ResizeObserver(() => {
      updateOverflow();
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    window.addEventListener("resize", updateOverflow);

    if (document.fonts) {
      document.fonts.ready.then(updateOverflow).catch(() => {});
    }

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", updateOverflow);
    };
  }, [text, speed]);

  return (
    <div
      ref={containerRef}
      id={id}
      className={`overflow-hidden relative whitespace-nowrap ${containerClassName}`}
      style={{
        maskImage: isOverflowing
          ? "linear-gradient(to right, transparent 0%, black 8px, black calc(100% - 8px), transparent 100%)"
          : "none",
        WebkitMaskImage: isOverflowing
          ? "linear-gradient(to right, transparent 0%, black 8px, black calc(100% - 8px), transparent 100%)"
          : "none",
      }}
    >
      {/* Invisible measurement element to calculate natural unpadded text width */}
      <span
        ref={measureRef}
        className={`invisible absolute top-0 left-0 whitespace-nowrap pointer-events-none -z-50 select-none opacity-0 ${className}`}
        aria-hidden="true"
      >
        {text}
      </span>

      {isOverflowing ? (
        <div
          className="animate-mini-marquee inline-flex"
          style={{ animationDuration: `${duration}s`, willChange: "transform" }}
        >
          <span className={`pr-8 inline-block shrink-0 ${className}`}>
            {text}
          </span>
          <span className={`pr-8 inline-block shrink-0 ${className}`} aria-hidden="true">
            {text}
          </span>
        </div>
      ) : (
        <span className={`inline-block truncate max-w-full ${className}`}>
          {text}
        </span>
      )}
    </div>
  );
};

export const MiniPlayer: React.FC<MiniPlayerProps> = ({
  onQueueClick,
  isMobileNavHidden = false,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    progress,
    seek,
    setIsSeeking,
    setFullPlayerOpen,
    audioConnectionState
  } = useAudio();

  const [localProgress, setLocalProgress] = useState(progress);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [hoverPos, setHoverPos] = useState<number | null>(null);
  const progressBarRef = React.useRef<HTMLDivElement>(null);

  const duration = currentTrack?.duration || 0;

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds === Infinity || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  // Auto drop-down on pages like settings, notifications, profile, tasks, wallet
  const isDropdownPage = 
    location.pathname === '/settings' ||
    location.pathname === '/notifications' ||
    location.pathname === '/profile' ||
    location.pathname.startsWith('/profile/') ||
    location.pathname.startsWith('/user/') ||
    location.pathname.startsWith('/artist/') ||
    location.pathname === '/edit-profile' ||
    location.pathname === '/wallet' ||
    location.pathname === '/tasks';

  const [isDroppedDown, setIsDroppedDown] = useState(isDropdownPage);
  const [lastPath, setLastPath] = useState(location.pathname);

  useEffect(() => {
    if (!isScrubbing) {
      setLocalProgress(progress);
    }
  }, [progress, isScrubbing]);

  // When location changes to/from a dropdown page, update state
  useEffect(() => {
    if (location.pathname !== lastPath) {
      setLastPath(location.pathname);
      setIsDroppedDown(isDropdownPage);
    }
  }, [location.pathname, isDropdownPage, lastPath]);

  const getPercentageFromEvent = (clientX: number) => {
    const rect = progressBarRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    setIsScrubbing(true);
    if (typeof setIsSeeking === 'function') setIsSeeking(true);
    const pct = getPercentageFromEvent(e.clientX);
    setLocalProgress(pct);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const pct = getPercentageFromEvent(e.clientX);
    setHoverPos(pct);
    if (isScrubbing) {
      e.stopPropagation();
      setLocalProgress(pct);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    e.stopPropagation();
    setIsScrubbing(false);
    if (typeof setIsSeeking === 'function') setIsSeeking(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    const pct = getPercentageFromEvent(e.clientX);
    setLocalProgress(pct);
    if (typeof seek === 'function') {
      seek(pct);
    }
  };

  const handlePointerLeave = () => {
    if (!isScrubbing) {
      setHoverPos(null);
    }
  };

  const coverUrl = currentTrack?.coverUrl || getPlaceholderImage("cover");
  useCoverColor(coverUrl);

  if (!currentTrack) return null;

  // Drag handlers: Swipe Up to expand full player, Swipe Down to drop down mini player
  const handleDragEnd = (_: any, info: PanInfo) => {
    if (info.offset.y < -40) {
      setFullPlayerOpen(true);
    } else if (info.offset.y > 40) {
      setIsDroppedDown(true);
    }
  };

  // RENDER DROPPED-DOWN (COLLAPSED) FLOATING PILL
  if (isDroppedDown) {
    return (
      <motion.div
        initial={{ y: 40, opacity: 0, scale: 0.9 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 40, opacity: 0, scale: 0.9 }}
        transition={{ type: "spring", stiffness: 350, damping: 25 }}
        className={`fixed right-3 sm:right-6 z-40 transition-all duration-300 ease-in-out ${
          isMobileNavHidden
            ? "is-nav-hidden bottom-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] lg:bottom-6"
            : "bottom-[var(--tonjam-collapsed-player-bottom,calc(var(--tj-nav-height,64px)+env(safe-area-inset-bottom,0px)+12px))] lg:bottom-6"
        }`}
        id="tonjam-dropped-down-player"
      >
        <div 
          onClick={() => setIsDroppedDown(false)}
          className="group relative flex items-center gap-2 p-1.5 pr-2 text-white rounded-full tj-glass-panel tj-neon-border cursor-pointer transition-all hover:scale-105 active:scale-95 select-none overflow-hidden"
          style={{
            background: "linear-gradient(155deg, rgba(24, 28, 38, 0.82) 0%, rgba(12, 15, 22, 0.78) 100%)",
            backdropFilter: "blur(22px) saturate(165%)",
            WebkitBackdropFilter: "blur(22px) saturate(165%)",
          }}
          title="Click to expand Mini Player"
        >
          {/* Sleek top electric-blue neon progress indicator on collapsed pill */}
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-white/10 z-10">
            <div 
              className="h-full" 
              style={{
                width: `${localProgress}%`,
                background: "linear-gradient(90deg, #0066FF 0%, #00D4FF 100%)",
              }} 
            />
          </div>
          {/* Artwork thumbnail */}
          <div className="relative flex-shrink-0 z-10">
            <div className="w-9 h-9 rounded-full overflow-hidden ring-1 ring-[#00D4FF]/40">
              <img 
                src={coverUrl} 
                alt={currentTrack.title}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Track Info */}
          <div className="relative z-10 flex flex-col min-w-0 pr-1 max-w-[100px] sm:max-w-[130px]">
            <div className="flex items-center gap-1 min-w-0">
              <Music2 className="w-3 h-3 text-[#00D4FF] shrink-0" />
              <ScrollingText
                text={currentTrack.title}
                className="text-[11px] font-bold text-white"
                containerClassName="w-full"
              />
            </div>
            <ScrollingText
              text={currentTrack.artist}
              className="text-[9.5px] font-medium text-[#B4BECE]"
              containerClassName="w-full pl-4"
            />
          </div>

          {/* Play/Pause button (44x44px touch target) */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            aria-label={isPlaying ? "Pause track" : "Play track"}
            className="relative z-10 min-w-[44px] min-h-[44px] flex items-center justify-center shrink-0 cursor-pointer border-none bg-transparent active:scale-90 transition-transform"
            title={isPlaying ? "Pause" : "Play"}
          >
            <span className="w-8 h-8 rounded-full tj-neon-btn text-white flex items-center justify-center">
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
              )}
            </span>
          </button>

          {/* Expand / Drop-up icon button (44x44px touch target) */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsDroppedDown(false);
            }}
            aria-label="Expand Mini Player"
            className="relative z-10 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8A94A6] hover:text-white transition-colors shrink-0 cursor-pointer border-none bg-transparent"
            title="Expand Mini Player"
          >
            <ChevronUp className="w-4 h-4 text-[#00D4FF]" />
          </button>
        </div>

        {/* Streaming Health Indicator - Upward in the top-right angle */}
        <div 
          className="absolute top-1.5 right-2 z-30 flex items-center justify-center pointer-events-auto" 
          id="mini-pill-streaming-health-indicator"
          onClick={(e) => e.stopPropagation()}
        >
          <span 
            className={`w-1.5 h-1.5 rounded-full shrink-0 transition-all duration-300 ${
              audioConnectionState === 'connected' ? 'bg-emerald-400 shadow-[0_0_5px_#34d399]' :
              audioConnectionState === 'connecting' ? 'bg-amber-400 animate-pulse' :
              audioConnectionState === 'error' ? 'bg-rose-500' :
              'bg-slate-500'
            }`}
            title={
              audioConnectionState === 'connected' ? 'Streaming Health: Optimal' :
              audioConnectionState === 'connecting' ? 'Streaming Health: Connecting...' :
              audioConnectionState === 'error' ? 'Streaming Health: Error' :
              'Streaming Health: Idle'
            }
          />
        </div>
      </motion.div>
    );
  }
  // RENDER FULL MINI PLAYER BAR
  return (
    <motion.div
      layoutId="tonjam-player-container"
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.8, bottom: 0.2 }}
      onDragEnd={handleDragEnd}
      onClick={() => setFullPlayerOpen(true)}
      whileTap={{ scale: 0.995 }}
      className={`fixed left-0 right-0 lg:left-64 text-[#FFFFFF] font-sans tj-glass-panel border-t border-[#00A3FF]/30 select-none z-40 flex flex-col overflow-hidden transition-all duration-200 ease-in-out cursor-pointer ${
        isMobileNavHidden
          ? "is-nav-hidden bottom-0 pb-[env(safe-area-inset-bottom,0px)]"
          : "bottom-[var(--tonjam-mini-player-bottom,calc(var(--tj-nav-height,64px)+env(safe-area-inset-bottom,0px)))] lg:bottom-0"
      }`}
      style={{
        touchAction: "none",
        background: "linear-gradient(155deg, rgba(22, 26, 36, 0.82) 0%, rgba(11, 13, 18, 0.78) 100%)",
        backdropFilter: "blur(22px) saturate(165%)",
        WebkitBackdropFilter: "blur(22px) saturate(165%)",
      }}
      id="tonjam-mini-player"
    >
      {/* Interactive Flush Top Progress Bar / Scrubber */}
      <div 
        ref={progressBarRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onClick={(e) => e.stopPropagation()}
        role="slider"
        aria-label="Seek track progress"
        aria-valuenow={Math.round(localProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            e.stopPropagation();
            const next = Math.max(0, localProgress - 5);
            setLocalProgress(next);
            if (typeof seek === 'function') seek(next);
          } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            e.stopPropagation();
            const next = Math.min(100, localProgress + 5);
            setLocalProgress(next);
            if (typeof seek === 'function') seek(next);
          }
        }}
        className="relative w-full h-[3px] bg-white/12 group/seek cursor-pointer select-none z-30 touch-none outline-none border-none" 
        id="mini-progress-track"
        title="Click or drag to scrub playback position"
      >
        {/* Touch target expansion */}
        <div className="absolute -top-2 -bottom-2 left-0 right-0 z-10" />

        {/* Scrub tooltip */}
        {(isScrubbing || hoverPos !== null) && duration > 0 && (
          <div 
            className="absolute top-2.5 -translate-x-1/2 px-1.5 py-0.5 bg-[#0B0D12]/95 border border-[#00A3FF]/40 text-white text-[10px] font-mono font-bold rounded shadow-lg pointer-events-none z-40 transition-opacity"
            style={{ left: `${Math.max(5, Math.min(95, isScrubbing ? localProgress : (hoverPos ?? localProgress)))}%` }}
          >
            {formatTime(((isScrubbing ? localProgress : (hoverPos ?? localProgress)) / 100) * duration)}
          </div>
        )}

        {/* Electric Blue Neon Gradient Progress Fill */}
        <div
          className="h-full relative transition-all shadow-[0_0_10px_rgba(0,212,255,0.65)]"
          style={{
            width: `${localProgress}%`,
            background: "linear-gradient(90deg, #0066FF 0%, #00A3FF 50%, #00D4FF 100%)",
          }}
          id="mini-progress-indicator"
        >
          {/* Scrubber Thumb knob */}
          <div 
            className={`absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-2.5 h-2.5 bg-white rounded-full shadow-[0_0_8px_#00D4FF] transition-transform duration-100 ${
              isScrubbing ? 'scale-100' : 'scale-0 group-hover/seek:scale-100'
            }`} 
          />
        </div>
      </div>

      {/* Main Content Row */}
      <div className="relative z-10 flex items-center justify-between px-2.5 min-[360px]:px-3.5 py-2 sm:px-5 sm:py-2.5 gap-2 min-[360px]:gap-3">
        {/* Artwork + Title + Artist */}
        <div className="flex items-center gap-2.5 min-[360px]:gap-3 flex-1 min-w-0" id="mini-metadata-area">
          <div className="relative shrink-0 flex items-center justify-center">
            <img
              src={coverUrl}
              alt={currentTrack.title}
              className="w-10 h-10 sm:w-11 sm:h-11 object-cover rounded-[4px] shrink-0 bg-[#121620] ring-1 ring-white/10"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
              }}
              id="mini-artwork"
            />
          </div>

          <div className="flex flex-col min-w-0 justify-center flex-1 gap-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <ScrollingText
                text={currentTrack.title}
                className="text-xs sm:text-sm font-semibold text-[#FFFFFF]"
                containerClassName="min-w-0 flex-1"
                id="mini-track-title"
              />
              {currentTrack.isHighFidelity && (
                <span className="hidden min-[360px]:inline-block px-1.5 py-0.2 bg-[#00A3FF]/20 border border-[#00D4FF]/35 text-[#38BDF8] text-[8px] font-bold rounded-[3px] uppercase shrink-0">
                  Hi-Fi
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 min-w-0">
              <ScrollingText
                text={currentTrack.artist}
                className="text-[11px] sm:text-xs font-medium text-[#B4BECE]"
                containerClassName="min-w-0"
                id="mini-track-artist"
              />
              <VerifiedArtistBadge 
                artistName={currentTrack.artist}
                isVerified={currentTrack.artistVerified}
                size="xs"
              />
            </div>
          </div>
        </div>

        {/* Action Control Buttons (44x44px touch targets) */}
        <div className="flex items-center gap-0.5 min-[360px]:gap-1 sm:gap-1.5 shrink-0">
          {/* Play/Pause Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              togglePlay();
            }}
            aria-label={isPlaying ? "Pause track" : "Play track"}
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full tj-neon-btn text-white flex items-center justify-center transition-transform active:scale-90 cursor-pointer shrink-0"
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 sm:w-4.5 sm:h-4.5 fill-current" />
            ) : (
              <Play className="w-4 h-4 sm:w-4.5 sm:h-4.5 fill-current ml-0.5" />
            )}
          </button>

          {/* Queue Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (onQueueClick) {
                onQueueClick();
              } else {
                navigate('/queue');
              }
            }}
            aria-label="Track queue"
            className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-full text-[#9CA7B8] hover:text-white hover:bg-white/10 transition-colors flex items-center justify-center cursor-pointer border-none bg-transparent active:scale-90 shrink-0"
            title="Queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default MiniPlayer;
