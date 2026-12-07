import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  MessageSquare,
  Send,
  Heart,
  Clock,
  Play,
  X,
  Sparkles,
  Flame,
  Filter,
  User,
  Zap,
  MapPin,
  Smile,
  ChevronDown,
  Volume2
} from "lucide-react";
import { Track } from "@/types";
import { useAudio } from "@/contexts/AudioContext";
import { getPlaceholderImage } from "@/lib/utils";
import { toast } from "sonner";

export interface TimestampComment {
  id: string;
  trackId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  content: string;
  timeInSeconds: number; // Position in track
  formattedTime: string; // e.g. "0:42"
  createdAt: string; // e.g. "2 mins ago"
  likes: number;
  isLiked?: boolean;
  badge?: string; // e.g. "NFT Holder", "Pro Producer"
}

interface TrackCommentsProps {
  track: Track | null;
  onClose?: () => void;
  className?: string;
  isSidebar?: boolean;
}

const STORAGE_KEY_PREFIX = "tonjam_track_comments_v2_";

// Format seconds into MM:SS
export function formatSecondsToTimestamp(totalSeconds: number): string {
  if (isNaN(totalSeconds) || totalSeconds < 0) return "0:00";
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export const TrackComments: React.FC<TrackCommentsProps> = React.memo(({
  track,
  onClose,
  className = "",
  isSidebar: _isSidebar = true
}) => {
  const { progress, seek, userProfile, isPlaying, togglePlay } = useAudio();

  const trackDuration = track?.duration || 0;
  const currentPlaybackSeconds = Math.floor((progress / 100) * trackDuration);
  const formattedCurrentTime = formatSecondsToTimestamp(currentPlaybackSeconds);

  const [comments, setComments] = useState<TimestampComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [attachTimestamp, setAttachTimestamp] = useState<boolean>(true);
  const [customTimeSeconds, setCustomTimeSeconds] = useState<number>(currentPlaybackSeconds);
  const [sortMode, setSortMode] = useState<"chronological" | "newest" | "top">("chronological");

  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!track) return;
    const storageKey = `${STORAGE_KEY_PREFIX}${track.id}`;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        setComments(JSON.parse(raw));
      } else {
        setComments([]);
      }
    } catch {
      setComments([]);
    }
  }, [track?.id]);

  // Keep custom time in sync when attachTimestamp is active and user hasn't modified it manually
  useEffect(() => {
    if (attachTimestamp) {
      setCustomTimeSeconds(currentPlaybackSeconds);
    }
  }, [currentPlaybackSeconds, attachTimestamp]);

  const saveComments = (newComments: TimestampComment[]) => {
    setComments(newComments);
    if (track) {
      try {
        localStorage.setItem(`${STORAGE_KEY_PREFIX}${track.id}`, JSON.stringify(newComments));
        window.dispatchEvent(
          new CustomEvent("tonjam:track-comments-updated", {
            detail: { trackId: track.id, count: newComments.length },
          })
        );
      } catch (e) {
        console.error("Failed to save comments:", e);
      }
    }
  };

  // Jump audio directly to comment timestamp
  const handleJumpToTime = (timeInSecs: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!trackDuration || trackDuration <= 0) return;
    const pct = Math.min(100, Math.max(0, (timeInSecs / trackDuration) * 100));
    seek(pct);
    if (!isPlaying) {
      togglePlay();
    }
    toast.success(`Jumped to ${formatSecondsToTimestamp(timeInSecs)}`, {
      icon: "⏱️",
      duration: 1800
    });
  };

  // Submit comment
  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || !track) return;

    const timeSecs = attachTimestamp ? currentPlaybackSeconds : customTimeSeconds;

    const newComment: TimestampComment = {
      id: `tc-${Date.now()}`,
      trackId: track.id,
      userId: userProfile?.uid || "current-user",
      userName: userProfile?.name || "You (Listener)",
      userAvatar: userProfile?.avatar || getPlaceholderImage("avatar"),
      content: commentText.trim(),
      timeInSeconds: timeSecs,
      formattedTime: formatSecondsToTimestamp(timeSecs),
      createdAt: "Just now",
      likes: 0,
      badge: userProfile?.isVerifiedArtist ? "Artist" : undefined
    };

    const updated = [newComment, ...comments];
    saveComments(updated);
    setCommentText("");
    toast.success(`Comment pinned at ${newComment.formattedTime}!`);
  };

  // Toggle Like
  const toggleLike = (commentId: string) => {
    const updated = comments.map((c) => {
      if (c.id === commentId) {
        const isLiked = !c.isLiked;
        return {
          ...c,
          isLiked,
          likes: isLiked ? c.likes + 1 : c.likes - 1
        };
      }
      return c;
    });
    saveComments(updated);
  };

  // Sort and Filter Comments
  const sortedComments = useMemo(() => {
    let result = [...comments];

    if (sortMode === "chronological") {
      // Timeline order: 0:00 -> Track End
      result.sort((a, b) => a.timeInSeconds - b.timeInSeconds);
    } else if (sortMode === "newest") {
      result.reverse();
    } else if (sortMode === "top") {
      result.sort((a, b) => b.likes - a.likes);
    }

    return result;
  }, [comments, sortMode]);

  // Quick Emoji Insertion
  const handleAddEmoji = (emoji: string) => {
    setCommentText((prev) => `${prev} ${emoji}`.trim());
  };

  return (
    <div
      className={`w-full h-full flex flex-col bg-zinc-950/90 backdrop-blur-xl text-white select-none rounded-none border-none overflow-hidden ${className}`}
    >
      {/* Header Bar */}
      <div className="px-4 sm:px-6 py-3.5 bg-zinc-900/75 border-none flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#00A3FF]/15 border-none flex items-center justify-center text-[#00A3FF]">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white flex items-center gap-1.5">
              Live Track Comments
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[#00A3FF]/20 text-[#00A3FF] border-none">
                {comments.length}
              </span>
            </h3>
            <p className="text-[11px] text-zinc-400">
              Time-stamped commentary for <span className="text-zinc-200 font-semibold">{track?.title || "Track"}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white bg-zinc-800/70 hover:bg-zinc-800 rounded-full transition-colors border-none cursor-pointer"
              title="Close Comments"
              aria-label="Close Comments"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Visual Timeline Waveform Scrubber Pins */}
      <div className="px-4 sm:px-6 py-2.5 bg-zinc-900/50 border-none flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px] text-zinc-400">
          <span className="font-mono font-semibold text-amber-400 flex items-center gap-1 tabular-nums">
            <Volume2 className="w-3 h-3" />
            Now playing: {formattedCurrentTime}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">
            Tap pin to jump
          </span>
        </div>

        {/* Timeline bar with marker pins */}
        <div className="relative w-full h-3 bg-zinc-950 rounded-full overflow-hidden border-none flex items-center px-1">
          <div
            className="absolute left-0 top-0 bottom-0 bg-[#00A3FF]/35"
            style={{ width: `${progress}%` }}
          />

          {comments.map((cmt) => {
            const posPct = trackDuration > 0 ? (cmt.timeInSeconds / trackDuration) * 100 : 0;
            const isNearCurrent = Math.abs(currentPlaybackSeconds - cmt.timeInSeconds) <= 3;

            return (
              <button
                key={`pin-${cmt.id}`}
                type="button"
                onClick={(e) => handleJumpToTime(cmt.timeInSeconds, e)}
                title={`Jump to ${cmt.formattedTime}: "${cmt.content.slice(0, 30)}..."`}
                className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full -ml-1.25 transition-transform hover:scale-150 z-10 border-none cursor-pointer ${
                  isNearCurrent
                    ? "bg-amber-400 scale-125"
                    : "bg-[#00A3FF] hover:bg-white"
                }`}
                style={{ left: `${Math.min(96, Math.max(2, posPct))}%` }}
              />
            );
          })}
        </div>
      </div>

      {/* Sort & Filter Controls */}
      <div className="px-4 sm:px-6 py-2 bg-zinc-900/35 border-none flex items-center justify-between gap-2 text-[11px]">
        <span className="text-zinc-400 uppercase tracking-wider font-semibold">Sort:</span>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setSortMode("chronological")}
            className={`min-h-[32px] px-3 py-1 rounded-full font-semibold transition-colors flex items-center gap-1 border-none cursor-pointer ${
              sortMode === "chronological"
                ? "bg-[#00A3FF] text-white"
                : "bg-zinc-900 text-zinc-400 hover:text-white"
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>Timeline</span>
          </button>

          <button
            type="button"
            onClick={() => setSortMode("newest")}
            className={`min-h-[32px] px-3 py-1 rounded-full font-semibold transition-colors border-none cursor-pointer ${
              sortMode === "newest"
                ? "bg-[#00A3FF] text-white"
                : "bg-zinc-900 text-zinc-400 hover:text-white"
            }`}
          >
            Newest
          </button>

          <button
            type="button"
            onClick={() => setSortMode("top")}
            className={`min-h-[32px] px-3 py-1 rounded-full font-semibold transition-colors flex items-center gap-1 border-none cursor-pointer ${
              sortMode === "top"
                ? "bg-[#00A3FF] text-white"
                : "bg-zinc-900 text-zinc-400 hover:text-white"
            }`}
          >
            <Flame className="w-3 h-3 text-amber-400" />
            <span>Top</span>
          </button>
        </div>
      </div>

      {/* Chronological Comment List */}
      <div
        ref={listRef}
        className="px-4 sm:px-6 py-3 space-y-2.5"
      >
        {sortedComments.length === 0 ? (
          <div className="text-center py-8 space-y-2 bg-zinc-900/50 rounded-xl">
            <MessageSquare className="w-7 h-7 text-zinc-600 mx-auto" />
            <p className="text-xs text-zinc-300">No timestamped comments yet.</p>
            <p className="text-[11px] text-zinc-500">Be the first to drop a comment at {formattedCurrentTime}!</p>
          </div>
        ) : (
          sortedComments.map((comment, idx) => {
            const isCurrentActiveTime = Math.abs(currentPlaybackSeconds - comment.timeInSeconds) <= 3;

            return (
              <motion.div
                key={comment.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: Math.min(idx * 0.03, 0.2) }}
                className={`p-3 rounded-xl border-none transition-colors relative group flex flex-col gap-2 ${
                  isCurrentActiveTime
                    ? "bg-zinc-800/95"
                    : "bg-zinc-900/80 hover:bg-zinc-800/80"
                }`}
              >
                {isCurrentActiveTime && (
                  <div className="inline-flex self-start px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-wider bg-amber-400 text-zinc-950 items-center gap-1">
                    <Zap className="w-2.5 h-2.5 fill-current" />
                    Playing Now
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={comment.userAvatar}
                      alt={comment.userName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getPlaceholderImage("avatar");
                      }}
                    />
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="text-xs font-semibold text-white truncate">{comment.userName}</span>
                      {comment.badge && (
                        <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 bg-[#00A3FF]/20 text-[#00A3FF] rounded border-none">
                          {comment.badge}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleJumpToTime(comment.timeInSeconds, e)}
                    className="px-2.5 py-1 rounded-full bg-[#00A3FF]/15 hover:bg-[#00A3FF]/25 border-none text-[#00A3FF] hover:text-white font-mono font-semibold text-[11px] flex items-center gap-1 active:scale-95 transition-all cursor-pointer shrink-0 tabular-nums"
                    title={`Jump to ${comment.formattedTime}`}
                  >
                    <Play className="w-2.5 h-2.5 fill-current" />
                    <span>{comment.formattedTime}</span>
                  </button>
                </div>

                <p className="text-xs text-zinc-200 leading-relaxed pl-9 font-normal">
                  {comment.content}
                </p>

                <div className="flex items-center justify-between text-[11px] text-zinc-400 pl-9 pt-0.5">
                  <span className="text-zinc-500">{comment.createdAt}</span>

                  <button
                    type="button"
                    onClick={() => toggleLike(comment.id)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-full transition-colors border-none cursor-pointer ${
                      comment.isLiked
                        ? "text-[#00A3FF] bg-[#00A3FF]/15 font-semibold"
                        : "text-zinc-400 hover:text-white hover:bg-zinc-800"
                    }`}
                  >
                    <Heart
                      className={`w-3 h-3 ${
                        comment.isLiked ? "fill-[#00A3FF] text-[#00A3FF]" : ""
                      }`}
                    />
                    <span className="tabular-nums">{comment.likes}</span>
                  </button>
                </div>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Comment Input Footer */}
      <div className="px-4 sm:px-6 py-3 bg-zinc-900/75 border-none space-y-2.5">
        <div className="flex items-center justify-between text-[11px] gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setAttachTimestamp(!attachTimestamp)}
            className={`px-3 py-1 rounded-full border-none text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              attachTimestamp
                ? "bg-amber-400/20 text-amber-300"
                : "bg-zinc-800 text-zinc-400 hover:text-white"
            }`}
          >
            <MapPin className="w-3 h-3 text-amber-400" />
            <span>
              {attachTimestamp
                ? `Timestamp: ${formattedCurrentTime}`
                : "No Timestamp"}
            </span>
          </button>

          <div className="flex items-center gap-1">
            {["🔥", "💎", "🎧", "❤️", "⚡"].map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleAddEmoji(emoji)}
                className="w-7 h-7 rounded-lg bg-zinc-800/80 hover:bg-zinc-700 text-xs flex items-center justify-center transition-transform hover:scale-110 border-none cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSendComment} className="flex gap-2">
          <input
            type="text"
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder={`Add a comment at ${attachTimestamp ? formattedCurrentTime : 'this track'}...`}
            className="flex-1 min-h-[44px] bg-zinc-950 border-none rounded-full px-4 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!commentText.trim()}
            title="Post comment"
            aria-label="Post comment"
            className="min-w-[44px] min-h-[44px] bg-[#00A3FF] hover:bg-[#24B8FF] disabled:opacity-40 text-white rounded-full flex items-center justify-center transition-colors border-none cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
});

TrackComments.displayName = "TrackComments";

export default TrackComments;
