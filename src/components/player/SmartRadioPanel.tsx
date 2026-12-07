import React from "react";
import { Radio, Sparkles, Play, Plus, Zap } from "lucide-react";
import { useAudio } from "@/contexts/AudioContext";
import { Track } from "@/types";
import { getPlaceholderImage } from "@/lib/utils";

interface SmartRadioPanelProps {
  onClose?: () => void;
}

export const SmartRadioPanel: React.FC<SmartRadioPanelProps> = React.memo(() => {
  const {
    currentTrack,
    isSmartRadio,
    toggleSmartRadio,
    startSmartRadio,
    getSmartRadioTracks,
    addToQueue,
    playTrack,
    userProfile,
    likedTrackIds = [],
    recentlyPlayed = [],
  } = useAudio();

  const [seedTrack, setSeedTrack] = React.useState<Track | null>(currentTrack);

  React.useEffect(() => {
    if (currentTrack) {
      setSeedTrack(currentTrack);
    }
  }, [currentTrack]);

  const recommendedTracks = React.useMemo(() => {
    if (!seedTrack) return [];
    return getSmartRadioTracks(seedTrack, new Set([seedTrack.id]), 5);
  }, [seedTrack, getSmartRadioTracks]);

  const handleStartRadio = () => {
    if (seedTrack) {
      startSmartRadio(seedTrack);
    }
  };

  const handleAddAll = () => {
    recommendedTracks.forEach((t) => addToQueue(t));
  };

  return (
    <div className="w-full bg-zinc-950/90 backdrop-blur-xl rounded-none px-4 sm:px-6 py-4 text-white space-y-4 border-none">
      <div className="flex items-center justify-between pb-1">
        <div className="flex items-center gap-2.5">
          <div className={`p-2 rounded-xl transition-all ${isSmartRadio ? "bg-[#00A3FF] text-white" : "bg-zinc-900 text-zinc-400"}`}>
            <Radio className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-white">Smart Radio Engine</h3>
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${isSmartRadio ? "bg-emerald-500/20 text-emerald-400" : "bg-zinc-800 text-zinc-400"}`}>
                {isSmartRadio ? "AUTOPLAY ON" : "OFF"}
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">Automatically queues similar tracks using preferences & metadata</p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleSmartRadio}
          className={`min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors border-none cursor-pointer ${
            isSmartRadio
              ? "bg-[#00A3FF] text-white hover:bg-[#24B8FF]"
              : "bg-zinc-900 text-zinc-300 hover:text-white hover:bg-zinc-800"
          }`}
        >
          {isSmartRadio ? "Disable" : "Enable"}
        </button>
      </div>

      {seedTrack && (
        <div className="bg-zinc-900/85 rounded-xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={seedTrack.coverUrl || getPlaceholderImage("track")}
              alt={seedTrack.title}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-lg object-cover shrink-0"
              onError={(e) => {
                (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
              }}
            />
            <div className="min-w-0">
              <div className="text-[10px] text-[#00A3FF] font-semibold uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Radio Seed
              </div>
              <div className="text-xs font-semibold text-white truncate">{seedTrack.title}</div>
              <div className="text-[11px] text-zinc-400 truncate">
                {seedTrack.artist} {seedTrack.genre ? `· ${seedTrack.genre}` : ''} {seedTrack.bpm ? `· ${seedTrack.bpm} BPM` : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartRadio}
            className="shrink-0 min-h-[38px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#00A3FF] text-white hover:bg-[#24B8FF] transition-colors border-none cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            Start Radio
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-zinc-900/85 p-2.5 rounded-xl text-center">
          <div className="text-[10px] text-zinc-400">Preferred Genres</div>
          <div className="text-xs font-semibold text-[#00A3FF] truncate mt-0.5">
            {userProfile?.favoriteGenres?.[0] || seedTrack?.genre || "All Genres"}
          </div>
        </div>
        <div className="bg-zinc-900/85 p-2.5 rounded-xl text-center">
          <div className="text-[10px] text-zinc-400">Liked Tracks</div>
          <div className="text-xs font-semibold text-rose-400 mt-0.5 tabular-nums">
            {likedTrackIds.length} Saved
          </div>
        </div>
        <div className="bg-zinc-900/85 p-2.5 rounded-xl text-center">
          <div className="text-[10px] text-zinc-400">Recent History</div>
          <div className="text-xs font-semibold text-cyan-400 mt-0.5 tabular-nums">
            {recentlyPlayed.length} Tracks
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold text-white flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            Upcoming Smart Queue ({recommendedTracks.length})
          </div>
          {recommendedTracks.length > 0 && (
            <button
              type="button"
              onClick={handleAddAll}
              className="text-[11px] font-semibold text-[#00A3FF] hover:text-white transition-colors flex items-center gap-1 bg-transparent border-none cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add All
            </button>
          )}
        </div>

        {recommendedTracks.length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-400">
            No similar tracks found for this seed.
          </div>
        ) : (
          <div className="space-y-1.5">
            {recommendedTracks.map((track, idx) => (
              <div
                key={track.id || idx}
                className="group bg-zinc-900/75 hover:bg-zinc-800/85 p-2.5 rounded-xl flex items-center justify-between transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={track.coverUrl || getPlaceholderImage("track")}
                    alt={track.title}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-lg object-cover shrink-0"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
                    }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate group-hover:text-[#00A3FF] transition-colors">
                      {track.title}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate flex items-center gap-1">
                      <span>{track.artist}</span>
                      {track.recommendationReason && (
                        <>
                          <span>·</span>
                          <span className="text-emerald-400">{track.recommendationReason}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => playTrack(track)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-full transition-colors border-none cursor-pointer"
                    title="Play Now"
                    aria-label={`Play ${track.title}`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() => addToQueue(track)}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-[#00A3FF] hover:bg-zinc-800 rounded-full transition-colors border-none cursor-pointer"
                    title="Add to Queue"
                    aria-label={`Add ${track.title} to queue`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

SmartRadioPanel.displayName = "SmartRadioPanel";

export default SmartRadioPanel;
