import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAudio } from '@/contexts/AudioContext';
import { PageLayout } from '@/components/layout/PageLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  Play,
  Pause,
  Trash2,
  Shuffle,
  Sparkles,
  Compass,
  Radio,
  Plus,
  SkipForward,
  Library as LibraryIcon,
  ArrowUp,
  ArrowDown,
  DownloadCloud,
  CheckCircle2,
  WifiOff,
  Loader2,
  MoreVertical,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { motion, AnimatePresence } from 'motion/react';
import { getPlaceholderImage } from '@/lib/utils';
import emptyQueueIllustration from '@/assets/images/empty_queue_illustration_1791583279786.jpg';

export const QueuePage: React.FC = () => {
  const navigate = useNavigate();
  const isOnline = useOnlineStatus();
  const {
    currentTrack,
    isPlaying,
    togglePlay,
    nextTrack,
    queue,
    setQueue,
    removeFromQueue,
    clearQueue,
    playTrack,
    isShuffle,
    toggleShuffle,
    isSmartRadio,
    toggleSmartRadio,
    startSmartRadio,
    addToQueue,
    allTracks,
    downloadTrackForOffline,
    isTrackCached,
    deleteCachedTrack,
  } = useAudio();

  const [cachedIds, setCachedIds] = useState<Set<string>>(new Set());
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set());
  const [isCachingAll, setIsCachingAll] = useState(false);
  const [offlineOnlyFilter, setOfflineOnlyFilter] = useState(false);

  // Sync cached status for all tracks in queue + currentTrack
  useEffect(() => {
    let active = true;
    const checkCache = async () => {
      const targets = [
        ...(currentTrack ? [currentTrack] : []),
        ...queue,
      ];
      if (targets.length === 0) {
        if (active) setCachedIds(new Set());
        return;
      }
      const next = new Set<string>();
      await Promise.all(
        targets.map(async (track) => {
          try {
            if (isTrackCached && (await isTrackCached(track.id))) {
              next.add(track.id);
            }
          } catch {
            // Ignore individual cache lookup failures
          }
        })
      );
      if (active) setCachedIds(next);
    };
    checkCache();
    return () => {
      active = false;
    };
  }, [queue, currentTrack, isTrackCached]);

  const formatDuration = (seconds?: number) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const totalQueueSeconds = useMemo(
    () => queue.reduce((acc, t) => acc + (t.duration || 0), 0),
    [queue]
  );

  const formattedTotalRuntime = useMemo(() => {
    const mins = Math.floor(totalQueueSeconds / 60);
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return `${hrs}h ${remainMins}m`;
  }, [totalQueueSeconds]);

  const cachedQueueCount = useMemo(
    () => queue.filter((t) => cachedIds.has(t.id)).length,
    [queue, cachedIds]
  );

  const displayedQueue = useMemo(() => {
    if (!offlineOnlyFilter) return queue;
    return queue.filter((t) => cachedIds.has(t.id));
  }, [queue, offlineOnlyFilter, cachedIds]);

  const moveQueueTrack = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= queue.length) return;
    const next = [...queue];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setQueue(next);
  };

  const handleToggleOfflineCache = async (track: typeof queue[number]) => {
    if (downloadingIds.has(track.id)) return;
    const isCached = cachedIds.has(track.id);
    if (isCached && deleteCachedTrack) {
      await deleteCachedTrack(track.id);
      setCachedIds((prev) => {
        const next = new Set(prev);
        next.delete(track.id);
        return next;
      });
      return;
    }

    if (!downloadTrackForOffline || !track.audioUrl) return;
    setDownloadingIds((prev) => new Set(prev).add(track.id));
    try {
      await downloadTrackForOffline(track);
      setCachedIds((prev) => new Set(prev).add(track.id));
    } finally {
      setDownloadingIds((prev) => {
        const next = new Set(prev);
        next.delete(track.id);
        return next;
      });
    }
  };

  const handleCacheAllQueue = async () => {
    if (!downloadTrackForOffline || isCachingAll || !isOnline) return;
    const uncached = queue.filter((t) => !cachedIds.has(t.id) && Boolean(t.audioUrl));
    if (uncached.length === 0) return;
    setIsCachingAll(true);
    try {
      for (const track of uncached) {
        await downloadTrackForOffline(track);
        setCachedIds((prev) => new Set(prev).add(track.id));
      }
    } finally {
      setIsCachingAll(false);
    }
  };

  const recommendedTracks = useMemo(() => {
    const pool = allTracks || [];
    const existingIds = new Set(queue.map((t) => t.id));
    if (currentTrack) existingIds.add(currentTrack.id);
    return pool.filter((t) => !existingIds.has(t.id)).slice(0, 5);
  }, [allTracks, queue, currentTrack]);

  return (
    <PageLayout
      containerClassName="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6 pb-28"
      topSpacing="none"
    >
      <PageHeader
        title="Playing Queue"
        showBack={true}
        rightContent={
          <div className="flex items-center gap-1.5">
            {queue.length > 0 && (
              <button
                type="button"
                onClick={handleCacheAllQueue}
                disabled={!isOnline || isCachingAll || cachedQueueCount === queue.length}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border-0 ${
                  cachedQueueCount === queue.length
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-[#111F36] hover:bg-[#132B49] text-white disabled:opacity-50'
                }`}
                aria-label="Save queue for offline playback"
              >
                {isCachingAll ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : cachedQueueCount === queue.length ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <DownloadCloud className="w-4 h-4 text-[#00B4D8]" />
                )}
                <span className="hidden sm:inline">
                  {cachedQueueCount === queue.length ? 'All Offline Ready' : 'Cache Queue'}
                </span>
              </button>
            )}
            {queue.length > 0 && (
              <button
                type="button"
                onClick={clearQueue}
                className="min-h-[44px] min-w-[44px] px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border-0 transition-colors"
                aria-label="Clear queue"
              >
                <Trash2 className="w-4 h-4" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
          </div>
        }
      />

      {/* Offline Status + Queue Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-[var(--tj-radius-lg,10px)] bg-[var(--tj-color-surface-default,#0D1628)]">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-bold text-white">
              {queue.length} {queue.length === 1 ? 'Track' : 'Tracks'} Up Next
            </span>
            <span className="text-xs font-mono tabular-nums text-[var(--tj-color-text-secondary,#C2C7CD)]">
              · {formattedTotalRuntime}
            </span>
            <span className="text-xs font-mono tabular-nums text-emerald-400">
              · {cachedQueueCount}/{queue.length} Offline Ready
            </span>
          </div>
          {!isOnline && (
            <p className="text-xs text-amber-400 flex items-center gap-1.5 pt-1">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>Offline mode active — cached tracks play seamlessly.</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOfflineOnlyFilter((prev) => !prev)}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border-0 ${
              offlineOnlyFilter
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-[var(--tj-color-surface-elevated,#111F36)] text-slate-300 hover:text-white hover:bg-[var(--tj-color-surface-hover,#132B49)]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Offline Ready Only</span>
          </button>

          <button
            type="button"
            onClick={toggleSmartRadio}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer border-0 ${
              isSmartRadio
                ? 'bg-purple-600/30 text-purple-200'
                : 'bg-[var(--tj-color-surface-elevated,#111F36)] text-slate-300 hover:text-white hover:bg-[var(--tj-color-surface-hover,#132B49)]'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Smart Radio</span>
          </button>

          {queue.length > 1 && (
            <button
              type="button"
              onClick={toggleShuffle}
              className={`min-h-[44px] min-w-[44px] px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-0 ${
                isShuffle
                  ? 'bg-[#00B4D8]/20 text-[#00B4D8]'
                  : 'bg-[var(--tj-color-surface-elevated,#111F36)] text-slate-300 hover:text-white hover:bg-[var(--tj-color-surface-hover,#132B49)]'
              }`}
              aria-label="Shuffle queue"
            >
              <Shuffle className="w-4 h-4" />
              <span className="hidden sm:inline">Shuffle</span>
            </button>
          )}
        </div>
      </div>

      {/* NOW PLAYING CARD */}
      {currentTrack && (
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#00B4D8] flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00B4D8] animate-ping" />
              Now Playing
            </span>
            <span className="text-[11px] text-slate-400 font-mono tabular-nums">
              {formatDuration(currentTrack.duration)}
            </span>
          </div>

          <div className="flex items-center justify-between p-4 rounded-[var(--tj-radius-lg,10px)] bg-[var(--tj-color-surface-default,#0D1628)]">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="relative w-14 h-14 rounded-[var(--tj-radius-md,8px)] overflow-hidden bg-[var(--tj-color-surface-elevated,#111F36)] shrink-0 shadow-lg">
                <img
                  src={currentTrack.coverUrl || getPlaceholderImage(`track-${currentTrack.id}`)}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>

              <div className="min-w-0">
                <h3 className="text-sm sm:text-base font-bold text-white truncate">
                  {currentTrack.title}
                </h3>
                <p className="text-xs text-[var(--tj-color-text-secondary,#C2C7CD)] truncate mt-0.5">
                  {currentTrack.artist}
                  {cachedIds.has(currentTrack.id) ? ' · Offline Ready' : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-3">
              <button
                type="button"
                onClick={togglePlay}
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full bg-[#00B4D8] hover:bg-[#21C2E8] text-[#04101D] flex items-center justify-center cursor-pointer active:scale-95 transition-transform border-0"
                aria-label={isPlaying ? 'Pause current track' : 'Play current track'}
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={nextTrack}
                className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full text-slate-300 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer border-0 bg-transparent transition-colors"
                aria-label="Skip to next track"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* UP NEXT QUEUE LIST */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Up Next In Queue ({displayedQueue.length})
          </h2>
          {queue.length > 1 && !offlineOnlyFilter && (
            <span className="text-[11px] text-slate-400">
              Tap menu to reorder or manage
            </span>
          )}
        </div>

        {displayedQueue.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="p-6 sm:p-10 rounded-[var(--tj-radius-lg,10px)] bg-[var(--tj-color-surface-default,#0D1628)] text-center space-y-6"
          >
            <div className="relative mx-auto w-48 h-48 sm:w-56 sm:h-56">
              <img
                src={emptyQueueIllustration}
                alt="Empty Music Queue"
                className="w-full h-full object-cover rounded-[var(--tj-radius-lg,10px)] shadow-2xl"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="text-xl sm:text-2xl font-black text-white">
                {offlineOnlyFilter ? 'No Cached Tracks in Queue' : 'Your Music Queue Is Silent'}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--tj-color-text-secondary,#C2C7CD)] leading-relaxed">
                {offlineOnlyFilter
                  ? 'Disable the offline filter or cache tracks while online to play them anywhere.'
                  : 'Explore fresh Web3 drops, start smart radio, or add tracks from your library.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {offlineOnlyFilter ? (
                <button
                  type="button"
                  onClick={() => setOfflineOnlyFilter(false)}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#00B4D8] hover:bg-[#21C2E8] text-[#04101D] text-xs font-bold uppercase tracking-wider cursor-pointer border-0"
                >
                  Show All Queued Tracks
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => navigate('/discover')}
                    className="min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#00B4D8] hover:bg-[#21C2E8] text-[#04101D] text-xs font-bold uppercase tracking-wider cursor-pointer border-0"
                  >
                    <Compass className="w-4 h-4" />
                    <span>Explore Music</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const seed = currentTrack || recommendedTracks[0] || allTracks[0];
                      if (seed) startSmartRadio(seed);
                    }}
                    className="min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold uppercase tracking-wider cursor-pointer border-0"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Start Smart Radio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/library')}
                    className="min-h-[44px] flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--tj-color-surface-elevated,#111F36)] hover:bg-[var(--tj-color-surface-hover,#132B49)] text-white text-xs font-bold uppercase tracking-wider cursor-pointer border-0"
                  >
                    <LibraryIcon className="w-4 h-4" />
                    <span>My Library</span>
                  </button>
                </>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {displayedQueue.map((track) => {
                const fullIndex = queue.findIndex((q) => q.id === track.id);
                const isCached = cachedIds.has(track.id);
                const isDownloading = downloadingIds.has(track.id);
                const isUnavailableOffline = !isOnline && !isCached;

                return (
                  <motion.div
                    key={`${track.id}-${fullIndex}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.2 }}
                    className={`flex items-center justify-between gap-3 p-3 rounded-[var(--tj-radius-lg,10px)] bg-[var(--tj-color-surface-default,#0D1628)] hover:bg-[var(--tj-color-surface-elevated,#111F36)] transition-colors group ${
                      isUnavailableOffline ? 'opacity-55' : ''
                    }`}
                  >
                    <div
                      onClick={() => !isUnavailableOffline && playTrack(track)}
                      className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                    >
                      <span className="w-6 text-center font-mono text-xs font-bold text-slate-400 shrink-0 tabular-nums">
                        {fullIndex + 1}
                      </span>

                      <div className="w-11 h-11 rounded-[var(--tj-radius-md,8px)] overflow-hidden bg-[var(--tj-color-surface-elevated,#111F36)] shrink-0">
                        <img
                          src={track.coverUrl || getPlaceholderImage(`track-${track.id}`)}
                          alt={track.title}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-[#00B4D8] transition-colors">
                          {track.title}
                        </h4>
                        <p className="text-[11px] text-[var(--tj-color-text-secondary,#C2C7CD)] truncate">
                          {track.artist}
                          {isCached ? ' · Offline Ready' : !isOnline ? ' · Requires Connection' : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="hidden sm:inline text-xs text-slate-400 font-mono tabular-nums mr-1">
                        {formatDuration(track.duration)}
                      </span>

                      {isCached && (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-400 shrink-0"
                          aria-label="Offline Ready"
                        />
                      )}

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`More options for ${track.title}`}
                            className="w-11 h-11 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer border-0 bg-transparent transition-colors outline-none"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          sideOffset={6}
                          className="w-44 rounded-xl bg-[#101828]/95 backdrop-blur-xl p-1.5 shadow-2xl border-0 ring-0 text-slate-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {!offlineOnlyFilter && (
                            <>
                              <DropdownMenuItem
                                disabled={fullIndex <= 0}
                                onSelect={() => moveQueueTrack(fullIndex, 'up')}
                                className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-slate-100 focus:bg-white/10 focus:text-white cursor-pointer"
                              >
                                <ArrowUp className="w-4 h-4 text-[#00B4D8]" />
                                <span>Move Up</span>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={fullIndex < 0 || fullIndex >= queue.length - 1}
                                onSelect={() => moveQueueTrack(fullIndex, 'down')}
                                className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-slate-100 focus:bg-white/10 focus:text-white cursor-pointer"
                              >
                                <ArrowDown className="w-4 h-4 text-[#00B4D8]" />
                                <span>Move Down</span>
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuItem
                            disabled={isDownloading || (!isCached && !isOnline)}
                            onSelect={() => handleToggleOfflineCache(track)}
                            className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-slate-100 focus:bg-white/10 focus:text-white cursor-pointer"
                          >
                            {isDownloading ? (
                              <Loader2 className="w-4 h-4 animate-spin text-[#00B4D8]" />
                            ) : isCached ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <DownloadCloud className="w-4 h-4 text-slate-300" />
                            )}
                            <span>{isCached ? 'Remove Offline' : 'Save Offline'}</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            variant="destructive"
                            onSelect={() => removeFromQueue(track.id)}
                            className="min-h-[40px] px-3 rounded-lg gap-2.5 text-xs font-semibold text-rose-400 focus:bg-rose-500/15 focus:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Delete</span>
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* RECOMMENDED TRACKS */}
      {recommendedTracks.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Recommended For You
              </h3>
            </div>
            <button
              type="button"
              onClick={() => navigate('/discover')}
              className="min-h-[44px] px-2 text-xs font-bold text-[#00B4D8] hover:underline cursor-pointer border-0 bg-transparent"
            >
              Browse All
            </button>
          </div>

          <div className="space-y-1.5">
            {recommendedTracks.map((track) => (
              <div
                key={track.id}
                className="flex items-center justify-between p-3 rounded-[var(--tj-radius-lg,10px)] bg-[var(--tj-color-surface-default,#0D1628)] hover:bg-[var(--tj-color-surface-elevated,#111F36)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1 mr-3">
                  <div className="w-10 h-10 rounded-[var(--tj-radius-md,8px)] overflow-hidden bg-[var(--tj-color-surface-elevated,#111F36)] shrink-0">
                    <img
                      src={track.coverUrl || getPlaceholderImage(`track-${track.id}`)}
                      alt={track.title}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                      {track.title}
                    </h4>
                    <p className="text-[11px] text-[var(--tj-color-text-secondary,#C2C7CD)] truncate">
                      {track.artist}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => addToQueue(track)}
                  aria-label={`Add ${track.title} to queue`}
                  title="Add to queue"
                  className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-xl bg-[#00B4D8]/15 hover:bg-[#00B4D8] text-[#00B4D8] hover:text-[#04101D] flex items-center justify-center shrink-0 cursor-pointer border-0 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </PageLayout>
  );
};

export default QueuePage;
