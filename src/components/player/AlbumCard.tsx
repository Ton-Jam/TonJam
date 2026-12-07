import React, { useMemo } from "react";
import { Calendar, Music, ArrowRight } from "lucide-react";
import { Track } from "@/types";
import { useNavigate } from "react-router-dom";
import { useAudio } from "@/contexts/AudioContext";
import { getPlaceholderImage } from "@/lib/utils";

interface AlbumCardProps {
  track: Track | null;
  onClosePlayer?: () => void;
}

export const AlbumCard: React.FC<AlbumCardProps> = React.memo(({ track, onClosePlayer }) => {
  const navigate = useNavigate();
  const { allTracks = [] } = useAudio();

  const albumTracksCount = useMemo(() => {
    if (!track) return 0;
    if (track.albumId) {
      const byId = allTracks.filter((t) => t.albumId === track.albumId).length;
      if (byId > 0) return byId;
    }
    if (track.album) {
      const byTitle = allTracks.filter((t) => t.album === track.album).length;
      if (byTitle > 0) return byTitle;
    }
    return 1;
  }, [allTracks, track]);

  if (!track) return null;

  const albumTitle = track.album || `${track.title} - Single`;
  const albumId = track.albumId || track.id;
  const releaseDate = track.releaseDate ? track.releaseDate.slice(0, 4) : null;
  const coverUrl = track.coverUrl || getPlaceholderImage("cover");

  const handleGoToAlbum = () => {
    if (onClosePlayer) onClosePlayer();
    navigate(`/album/${albumId}`);
  };

  return (
    <div className="w-full bg-zinc-950/90 backdrop-blur-xl rounded-none px-4 sm:px-6 py-4 text-white select-none flex items-center justify-between gap-4 border border-white/10">
      <div className="flex items-center gap-3.5 min-w-0">
        <img
          src={coverUrl}
          alt={albumTitle}
          referrerPolicy="no-referrer"
          className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
          onError={(e) => {
            (e.target as HTMLImageElement).src = getPlaceholderImage("cover");
          }}
        />

        <div className="flex flex-col min-w-0">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-[#00A3FF]">
            {track.album ? "Album" : "Single Release"}
          </span>
          <h4 className="text-sm font-semibold text-white truncate">{albumTitle}</h4>
          <div className="flex items-center gap-3 text-[11px] text-zinc-400 mt-0.5">
            {releaseDate && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3 text-zinc-400" />
                {releaseDate}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Music className="w-3 h-3 text-zinc-400" />
              {albumTracksCount} {albumTracksCount === 1 ? "Track" : "Tracks"}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleGoToAlbum}
        className="min-h-[40px] flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-full text-xs font-semibold transition-all active:scale-95 flex-shrink-0 border-none cursor-pointer"
      >
        <span>Go To Album</span>
        <ArrowRight className="w-3.5 h-3.5 text-[#00A3FF]" />
      </button>
    </div>
  );
});

AlbumCard.displayName = "AlbumCard";

export default AlbumCard;
