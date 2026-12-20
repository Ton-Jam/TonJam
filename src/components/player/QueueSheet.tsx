import React, { useState, useMemo, useRef, useEffect } from "react";
import { motion, AnimatePresence, Reorder } from "motion/react";
import { useNavigate } from "react-router-dom";
import {
  ListMusic,
  Trash2,
  ChevronUp,
  ChevronDown,
  Play,
  Sparkles,
  X,
  History,
  GripVertical,
  ArrowUpToLine,
  Heart,
  Plus,
  Flame,
  ArrowRight,
  Clock,
  MoreVertical,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { AnimatedHeart } from "@/components/common/AnimatedHeart";
import { Track } from "@/types";
import { getPlaceholderImage } from "@/lib/utils";
import { toast } from "sonner";
import { useAudio } from "@/contexts/AudioContext";

interface QueueSheetProps {
  queue: Track[];
  currentTrack: Track | null;
  recentlyPlayed: Track[];
  onPlayTrack: (track: Track) => void;
  onRemoveTrack: (index: number) => void;
  onMoveTrack: (index: number, direction: "up" | "down") => void;
  onReorderQueue?: (newQueue: Track[]) => void;
  onClearQueue: () => void;
  onClose?: () => void;
}

function formatTrackDuration(secs?: number): string {
  if (!secs || !Number.isFinite(secs) || secs <= 0) return "0:00";
  const mins = Math.floor(secs / 60);
  const rem = Math.floor(secs % 60);
  return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
}

function formatTotalQueueDuration(tracks: Track[]): string {
  const totalSecs = tracks.reduce((sum, t) => sum + (Number.isFinite(t.duration) ? t.duration : 0), 0);
  if (totalSecs <= 0) return "0m";
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
}

interface SwipeableQueueItemProps {
  track: Track;
  index: number;
  totalTracks: number;
  onPlayTrack: (track: Track) => void;
  onRemoveTrack: (index: number) => void;
  onMoveTrack: (index: number, direction: "up" | "down") => void;
  onPlayNext?: (index: number) => void;
}

const SwipeableQueueItem: React.FC<SwipeableQueueItemProps> = React.memo(({
  track,
  index,
  totalTracks,
  onPlayTrack,
  onRemoveTrack,
  onMoveTrack,
  onPlayNext,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isRemoving, setIsRemoving] = useState(false);
  const removeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (removeTimerRef.current) clearTimeout(removeTimerRef.current);
    };
  }, []);

  const handleDragEnd = (_: unknown, info: { offset: { x: number } }) => {
    if (Math.abs(info.offset.x) > 90) {
      setIsRemoving(true);
      removeTimerRef.current = setTimeout(() => {
        onRemoveTrack(index);
      }, 180);
    } else {
      setDragX(0);
    }
  };

  if (isRemoving) {
    return null;
  }

  return (
    <Reorder.Item
      value={track}
      id={`${track.id}-${index}`}
      className="relative select-none touch-none mb-1.5"
      whileDrag={{ scale: 1.01, zIndex: 30 }}
    >
      {/* Background Remove Indicator for Swipe-to-Remove */}
      <div className="absolute inset-0 bg-red-500/20 rounded-xl flex items-center justify-between px-4 text-red-400 text-xs font-semibold pointer-events-none">
        <div className="flex items-center gap-1.5">
          <Trash2 className="w-4 h-4" />
          <span>Remove</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span>Remove</span>
          <Trash2 className="w-4 h-4" />
        </div>
      </div>

      {/* Foreground Swipeable Row */}
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.55}
        onDrag={(_, info) => setDragX(info.offset.x)}
        onDragEnd={handleDragEnd}
        animate={{ x: 0 }}
        style={{ x: dragX }}
        className="relative z-10 flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/85 transition-colors group border-none active:cursor-grabbing"
      >
        <div
          className="text-zinc-500 group-hover:text-[#00A3FF] cursor-grab active:cursor-grabbing p-1.5 rounded-lg hover:bg-zinc-800 shrink-0"
          aria-label={`Drag to reorder ${track.title}`}
        >
          <GripVertical className="w-4 h-4" />
        </div>

        <div
          className="relative w-11 h-11 rounded-lg overflow-hidden bg-zinc-950 shrink-0 cursor-pointer"
          onClick={() => onPlayTrack(track)}
        >
          <img
            src={track.coverUrl || getPlaceholderImage("cover")}
            alt={track.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover group-hover:opacity-75 transition-opacity"
            onError={(e) => {
              (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/40 transition-opacity">
            <Play className="w-4 h-4 text-white fill-current" />
          </div>
        </div>

        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => onPlayTrack(track)}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-mono text-zinc-500 tabular-nums shrink-0">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h5 className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-[#00A3FF] transition-colors">
              {track.title}
            </h5>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 truncate mt-0.5">
            <span className="truncate">{track.artist}</span>
            {track.duration ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums shrink-0">{formatTrackDuration(track.duration)}</span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onClick={(e) => e.stopPropagation()}
                aria-label={`More options for ${track.title}`}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 border-none bg-transparent cursor-pointer transition-colors outline-none"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={6}
              className="w-44 rounded-xl bg-[#101828]/95 backdrop-blur-xl p-1.5 shadow-2xl border-0 ring-0 text-slate-100 z-[120]"
              onClick={(e) => e.stopPropagation()}
            >
              {index > 0 && onPlayNext && (
                <DropdownMenuItem
                  onSelect={() => onPlayNext(index)}
                  className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-slate-100 focus:bg-white/10 focus:text-white cursor-pointer"
                >
                  <ArrowUpToLine className="w-4 h-4 text-[#00A3FF]" />
                  <span>Play Next</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                disabled={index === 0}
                onSelect={() => onMoveTrack(index, "up")}
                className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-slate-100 focus:bg-white/10 focus:text-white cursor-pointer"
              >
                <ChevronUp className="w-4 h-4 text-[#00A3FF]" />
                <span>Move Up</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={index === totalTracks - 1}
                onSelect={() => onMoveTrack(index, "down")}
                className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-slate-100 focus:bg-white/10 focus:text-white cursor-pointer"
              >
                <ChevronDown className="w-4 h-4 text-[#00A3FF]" />
                <span>Move Down</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => onRemoveTrack(index)}
                className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-rose-400 focus:bg-rose-500/15 focus:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </motion.div>
    </Reorder.Item>
  );
});

SwipeableQueueItem.displayName = "SwipeableQueueItem";

export const QueueSheet: React.FC<QueueSheetProps> = React.memo(({
  queue,
  currentTrack,
  recentlyPlayed,
  onPlayTrack,
  onRemoveTrack,
  onMoveTrack,
  onReorderQueue,
  onClearQueue,
  onClose,
}) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"queue" | "favorites" | "history">("queue");

  const {
    likedTrackIds = [],
    allTracks = [],
    addToQueue,
    toggleLikeTrack,
    playAll,
    setFullPlayerOpen,
    isSmartRadio,
    toggleSmartRadio,
  } = useAudio();

  const handleReturnToTrending = () => {
    if (setFullPlayerOpen) {
      setFullPlayerOpen(false);
    }
    if (onClose) {
      onClose();
    }
    navigate("/discover");
  };

  const favoriteTracks = useMemo(() => {
    const uniqueMap = new Map<string, Track>();
    (allTracks || []).forEach((t) => {
      if (t && t.id) uniqueMap.set(t.id, t);
    });
    return Array.from(uniqueMap.values()).filter((t) => likedTrackIds.includes(t.id));
  }, [allTracks, likedTrackIds]);

  const queueTotalDuration = useMemo(() => formatTotalQueueDuration(queue), [queue]);

  const handleReorder = (newQueue: Track[]) => {
    if (onReorderQueue) {
      onReorderQueue(newQueue);
    }
  };

  const handlePlayNext = (index: number) => {
    if (index <= 0 || index >= queue.length) return;
    if (onReorderQueue) {
      const next = [...queue];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      onReorderQueue(next);
      toast.success(`"${picked.title}" moved to Play Next`);
    } else {
      onMoveTrack(index, "up");
    }
  };

  const handlePlayAllFavorites = () => {
    if (favoriteTracks.length === 0) return;
    if (playAll) {
      playAll(favoriteTracks);
    } else {
      onPlayTrack(favoriteTracks[0]);
      favoriteTracks.slice(1).forEach((track) => addToQueue(track));
    }
    toast.success(`Playing ${favoriteTracks.length} favorite tracks`);
  };

  return (
    <div className="w-full flex flex-col bg-zinc-950/90 backdrop-blur-xl text-white select-none rounded-none px-4 sm:px-6 py-4 border-none">
      {/* Header & Tabs */}
      <div className="flex items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-zinc-900/90 p-1 rounded-full">
          <button
            type="button"
            onClick={() => setActiveTab("queue")}
            className={`min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 border-none cursor-pointer ${
              activeTab === "queue"
                ? "bg-[#00A3FF] text-white"
                : "bg-transparent text-zinc-400 hover:text-white"
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Up Next ({queue.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("favorites")}
            className={`min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 border-none cursor-pointer ${
              activeTab === "favorites"
                ? "bg-[#00A3FF] text-white"
                : "bg-transparent text-zinc-400 hover:text-white"
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${activeTab === "favorites" ? "fill-white text-white" : "fill-rose-400 text-rose-400"}`} />
            <span>Favorites ({favoriteTracks.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className={`min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 border-none cursor-pointer ${
              activeTab === "history"
                ? "bg-[#00A3FF] text-white"
                : "bg-transparent text-zinc-400 hover:text-white"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>History ({recentlyPlayed.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeTab === "queue" && queue.length > 0 && (
            <button
              type="button"
              onClick={onClearQueue}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-full transition-colors border-none bg-transparent cursor-pointer"
              title="Clear Queue"
              aria-label="Clear Queue"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}

          {activeTab === "favorites" && favoriteTracks.length > 0 && (
            <button
              type="button"
              onClick={handlePlayAllFavorites}
              className="min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#00A3FF] text-white hover:bg-[#24B8FF] transition-colors border-none cursor-pointer"
              title="Play all favorite tracks"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play All</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Queue"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-900 rounded-full border-none bg-transparent cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Content Area */}
      <div className="space-y-4 pt-1">
        {activeTab === "queue" ? (
          <>
            {currentTrack && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#00A3FF] uppercase tracking-wider">
                    Now Playing
                  </span>
                  <button
                    type="button"
                    onClick={toggleSmartRadio}
                    className={`min-h-[32px] flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold transition-colors border-none cursor-pointer ${
                      isSmartRadio
                        ? "text-[#00A3FF] bg-[#00A3FF]/15"
                        : "text-zinc-400 bg-zinc-900 hover:text-white"
                    }`}
                    title="Smart Radio: Auto-queues similar tracks when selection finishes"
                  >
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    <span>Autoplay {isSmartRadio ? "ON" : "OFF"}</span>
                  </button>
                </div>

                <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-900/90 border-none">
                  <img
                    src={currentTrack.coverUrl || getPlaceholderImage("cover")}
                    alt={currentTrack.title}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-cover rounded-lg shrink-0"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-semibold text-white truncate">
                      {currentTrack.title}
                    </h4>
                    <p className="text-xs text-zinc-400 truncate">
                      {currentTrack.artist}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div aria-hidden="true" className="flex items-end gap-[2px] h-3.5">
                      <span className="w-[2.5px] h-2 bg-[#00A3FF] rounded-full animate-pulse" />
                      <span className="w-[2.5px] h-3.5 bg-[#00A3FF] rounded-full animate-pulse delay-75" />
                      <span className="w-[2.5px] h-2.5 bg-[#00A3FF] rounded-full animate-pulse delay-150" />
                    </div>
                    <span className="text-[11px] font-semibold text-[#00A3FF]">Playing</span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                  Up Next ({queue.length})
                </span>
                {queue.length > 0 && (
                  <span className="text-[11px] text-zinc-500 inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3" />
                    {queueTotalDuration}
                  </span>
                )}
              </div>
              {queue.length > 0 && (
                <span className="text-[11px] text-zinc-500 hidden sm:inline">
                  Drag to reorder · Swipe to remove
                </span>
              )}
            </div>

            {queue.length === 0 ? (
              <div className="text-center py-8 px-4 bg-zinc-900/60 rounded-xl space-y-2 border-none">
                <ListMusic className="w-7 h-7 text-zinc-600 mx-auto" />
                <p className="text-xs font-medium text-zinc-300">Your queue is empty</p>
                <p className="text-[11px] text-zinc-500">
                  Add tracks from Discover, playlists, or turn on Autoplay above.
                </p>
              </div>
            ) : (
              <Reorder.Group
                axis="y"
                values={queue}
                onReorder={handleReorder}
                className="space-y-1"
              >
                <AnimatePresence initial={false}>
                  {queue.map((track, idx) => (
                    <SwipeableQueueItem
                      key={`${track.id}-${idx}`}
                      track={track}
                      index={idx}
                      totalTracks={queue.length}
                      onPlayTrack={onPlayTrack}
                      onRemoveTrack={onRemoveTrack}
                      onMoveTrack={onMoveTrack}
                      onPlayNext={handlePlayNext}
                    />
                  ))}
                </AnimatePresence>
              </Reorder.Group>
            )}
          </>
        ) : activeTab === "favorites" ? (
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">
              Saved Favorites ({favoriteTracks.length})
            </span>

            {favoriteTracks.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-9 px-5 bg-zinc-900/65 rounded-xl flex flex-col items-center justify-center space-y-3 border-none"
              >
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 flex items-center justify-center">
                  <Heart className="w-6 h-6 text-rose-400" />
                </div>

                <div className="space-y-1 max-w-xs">
                  <h4 className="text-xs font-semibold text-white uppercase tracking-wider">
                    No Favorite Tracks Saved
                  </h4>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Tap the heart icon on any track across TonJam to save it here for instant playback.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleReturnToTrending}
                  className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#00A3FF] hover:bg-[#24B8FF] text-white text-xs font-semibold transition-colors cursor-pointer border-none"
                >
                  <Flame className="w-4 h-4" />
                  <span>Explore Discover</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            ) : (
              <div className="space-y-1.5">
                {favoriteTracks.map((track) => (
                  <div
                    key={track.id}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/85 transition-colors group border-none"
                  >
                    <img
                      src={track.coverUrl || getPlaceholderImage("cover")}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 object-cover rounded-lg shrink-0 cursor-pointer"
                      onClick={() => onPlayTrack(track)}
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
                      }}
                    />
                    <div
                      className="flex-1 min-w-0 cursor-pointer"
                      onClick={() => onPlayTrack(track)}
                    >
                      <h5 className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-[#00A3FF] transition-colors">
                        {track.title}
                      </h5>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {track.artist}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track)}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#00A3FF] rounded-full bg-[#00A3FF]/15 hover:bg-[#00A3FF]/25 transition-colors border-none cursor-pointer"
                        title="Play track"
                        aria-label={`Play ${track.title}`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          addToQueue(track);
                          toast.success(`Added "${track.title}" to queue`);
                        }}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-zinc-400 hover:text-white rounded-full hover:bg-zinc-800 transition-colors border-none bg-transparent cursor-pointer"
                        title="Add to Queue"
                        aria-label={`Add ${track.title} to queue`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          toggleLikeTrack(track.id);
                          toast.info(`Removed "${track.title}" from favorites`);
                        }}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-rose-400 hover:text-rose-300 rounded-full hover:bg-rose-500/15 transition-colors border-none bg-transparent cursor-pointer"
                        title="Remove from favorites"
                        aria-label={`Remove ${track.title} from favorites`}
                      >
                        <AnimatedHeart liked={true} className="w-3.5 h-3.5 fill-current" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider block">
              Recently Played ({recentlyPlayed.length})
            </span>
            {recentlyPlayed.length === 0 ? (
              <div className="text-center py-8 bg-zinc-900/60 rounded-xl text-zinc-400 text-xs border-none">
                No listening history recorded yet.
              </div>
            ) : (
              <div className="space-y-1.5">
                {recentlyPlayed.map((track, idx) => (
                  <div
                    key={`${track.id}-${idx}`}
                    onClick={() => onPlayTrack(track)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/85 transition-colors cursor-pointer group border-none"
                  >
                    <img
                      src={track.coverUrl || getPlaceholderImage("cover")}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 object-cover rounded-lg shrink-0"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <h5 className="text-xs sm:text-sm font-semibold text-white truncate group-hover:text-[#00A3FF] transition-colors">
                        {track.title}
                      </h5>
                      <p className="text-[11px] text-zinc-400 truncate">
                        {track.artist}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addToQueue(track);
                          toast.success(`Added "${track.title}" to queue`);
                        }}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-zinc-400 hover:text-white rounded-full hover:bg-zinc-800 border-none bg-transparent cursor-pointer"
                        aria-label={`Add ${track.title} to queue`}
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <span className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#00A3FF]">
                        <Play className="w-4 h-4 fill-current" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

QueueSheet.displayName = "QueueSheet";

export default QueueSheet;
