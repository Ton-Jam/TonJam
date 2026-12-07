import React from "react";
import { Info, Disc, Zap, Music, ShieldCheck, Hash, Clock } from "lucide-react";
import { Track } from "@/types";

interface AudioInfoCardProps {
  track: Track | null;
}

function formatDuration(secs: number): string {
  if (!Number.isFinite(secs) || secs <= 0) return "0:00";
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

export const AudioInfoCard: React.FC<AudioInfoCardProps> = React.memo(({ track }) => {
  if (!track) return null;

  const formatLabel = track.isHighFidelity ? "Lossless Audio" : track.bitrate ? `${track.bitrate}` : "Standard Audio";
  const codec = track.isHighFidelity ? "FLAC / PCM" : "MP3 / AAC";
  const genre = track.genre || "Music";
  const tempoOrKey = [
    track.bpm ? `${track.bpm} BPM` : null,
    track.key ? track.key : null,
  ]
    .filter(Boolean)
    .join(" • ") || "Not specified";
  const sizeOrStorage = track.fileSize
    ? track.fileSize
    : track.ipfsUrl || track.cid
    ? "IPFS Pinned"
    : "Cloud Stream";

  return (
    <div className="w-full bg-zinc-950/90 backdrop-blur-xl rounded-none px-4 sm:px-6 py-4 text-white select-none border border-white/10">
      {/* Card Header */}
      <div className="flex items-center justify-between pb-3 mb-3">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-[#00A3FF]" />
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
            Audio Specs & Metadata
          </h4>
        </div>
        <span className="text-[#00A3FF] text-[11px] font-semibold uppercase tracking-wide">
          {formatLabel}
        </span>
      </div>

      {/* Grid Specs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="bg-zinc-900/85 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[10px] text-zinc-400 font-semibold flex items-center gap-1">
            <Disc className="w-3 h-3 text-[#00A3FF]" /> Format
          </span>
          <span className="font-semibold text-white truncate">{codec}</span>
        </div>

        <div className="bg-zinc-900/85 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[10px] text-zinc-400 font-semibold flex items-center gap-1">
            <Zap className="w-3 h-3 text-emerald-400" /> Genre
          </span>
          <span className="font-semibold text-white truncate">{genre}</span>
        </div>

        <div className="bg-zinc-900/85 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[10px] text-zinc-400 font-semibold flex items-center gap-1">
            <Music className="w-3 h-3 text-white" /> Tempo / Key
          </span>
          <span className="font-semibold text-white truncate">{tempoOrKey}</span>
        </div>

        <div className="bg-zinc-900/85 rounded-xl p-3 flex flex-col gap-1">
          <span className="text-[10px] text-zinc-400 font-semibold flex items-center gap-1">
            <Hash className="w-3 h-3 text-amber-400" /> Delivery
          </span>
          <span className="font-semibold text-white truncate">{sizeOrStorage}</span>
        </div>
      </div>

      {/* Footer verification note */}
      <div className="mt-3 pt-2 flex items-center justify-between text-[10px] text-white/60">
        <span className="flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00A3FF]" />
          {track.isNFT ? "On-Chain Music NFT Metadata" : "Verified Track Metadata"}
        </span>
        <span className="flex items-center gap-1 tabular-nums">
          <Clock className="w-3.5 h-3.5" />
          {formatDuration(track.duration)}
        </span>
      </div>
    </div>
  );
});

AudioInfoCard.displayName = "AudioInfoCard";

export default AudioInfoCard;
