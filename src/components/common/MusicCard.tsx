import React from 'react';
import { Play, Pause } from 'lucide-react';
import { cn, getPlaceholderImage } from '@/lib/utils';
import LazyArtworkImage from '@/components/common/LazyArtworkImage';
import { VerifiedBadge } from '@/components/VerifiedBadge';

export interface MusicCardProps {
  id: string;
  title: string;
  artist: string;
  artistVerified?: boolean;
  imageUrl?: string;
  price?: string | number;
  currency?: string;
  type?: 'track' | 'nft' | 'album' | 'playlist';
  edition?: string;
  badge?: React.ReactNode;
  isPlaying?: boolean;
  onPlay?: () => void;
  onClick?: () => void;
  onAction?: () => void;
  actionLabel?: string;
  layout?: 'grid' | 'shelf' | 'row';
  className?: string;
}

export const MusicCard: React.FC<MusicCardProps> = ({
  id,
  title,
  artist,
  artistVerified = false,
  imageUrl,
  price,
  currency = 'GRAM',
  type = 'track',
  edition,
  badge,
  isPlaying = false,
  onPlay,
  onClick,
  onAction,
  actionLabel,
  layout = 'grid',
  className = '',
}) => {
  const artwork = imageUrl || getPlaceholderImage(`${type}-${id}`);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.();
    }
  };

  if (layout === 'row') {
    return (
      <div
        onClick={onClick}
        onKeyDown={handleKeyDown}
        role="button"
        tabIndex={0}
        className={cn(
          "group flex items-center gap-3 py-2 px-2.5 rounded-[2px] bg-transparent border-0 shadow-none",
          "transition-colors cursor-pointer w-full select-none",
          className
        )}
      >
        <div className="relative w-12 h-12 rounded-[2px] overflow-hidden flex-shrink-0 bg-[#0B1424]/40 border border-white/10 group-hover:border-white/20 transition-colors">
          <LazyArtworkImage
            src={artwork}
            fallbackSrc={getPlaceholderImage(`${type}-${id}`)}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          {onPlay && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlay();
              }}
              className={cn(
                "absolute inset-0 flex items-center justify-center bg-black/50 transition-opacity cursor-pointer border-0",
                isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              )}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? (
                <Pause className="w-[14px] h-[14px] text-[#00A3FF] fill-current" />
              ) : (
                <Play className="w-[14px] h-[14px] text-white fill-current ml-0.5" />
              )}
            </button>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <h4
            className={cn(
              "text-xs font-semibold leading-tight truncate transition-colors",
              isPlaying ? "text-[#00A3FF]" : "text-white group-hover:text-[#38BDF8]"
            )}
          >
            {title}
          </h4>
          <div className="flex items-center gap-1 mt-0.5 text-[11px] text-[#A8B7CC] min-w-0">
            <span className="truncate">{artist}</span>
            <VerifiedBadge isVerified={artistVerified} size="sm" />
          </div>
        </div>

        {price !== undefined && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono font-semibold text-[#229ED9] tabular-nums">
              {price} {currency}
            </span>
            {onAction && actionLabel && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onAction();
                }}
                className="min-h-[27px] h-[27px] px-2.5 py-0 rounded-full bg-[#229ED9] hover:bg-[#21C2E8] text-white text-xs font-semibold cursor-pointer border-0 transition-colors"
              >
                {actionLabel}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      className={cn(
        "group relative flex flex-col justify-between bg-transparent border-0 p-2 shadow-none",
        "rounded-[2px] transition-colors duration-150 cursor-pointer select-none text-left",
        layout === 'shelf' ? "w-[138px] sm:w-[156px] md:w-[168px] shrink-0 snap-start" : "w-full min-w-0",
        className
      )}
    >
      <div className="min-w-0">
        {/* Square 1:1 Artwork */}
        <div className="relative aspect-square w-full rounded-[2px] overflow-hidden bg-[#0B1424]/40 border border-white/10 group-hover:border-white/20 transition-colors">
          <LazyArtworkImage
            src={artwork}
            fallbackSrc={getPlaceholderImage(`${type}-${id}`)}
            alt={title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />

          {edition && (
            <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-[2px] text-[9px] font-mono font-semibold uppercase tracking-wider bg-[#07182B]/85 text-[#CBD5E1]">
              {edition}
            </span>
          )}

          {badge && (
            <div className="absolute top-1.5 right-1.5 z-10 pointer-events-none">
              {badge}
            </div>
          )}

          {onPlay && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlay();
              }}
              aria-label={isPlaying ? "Pause" : "Play"}
              className={cn(
                "absolute bottom-2 right-2 z-10 w-9 h-9 rounded-full bg-[#00A3FF] hover:bg-[#24B8FF] text-white flex items-center justify-center cursor-pointer border-0 shadow-none transition-all duration-200",
                isPlaying
                  ? "opacity-100 translate-y-0"
                  : "opacity-90 sm:opacity-0 sm:translate-y-1 sm:group-hover:opacity-100 sm:group-hover:translate-y-0"
              )}
            >
              {isPlaying ? (
                <Pause className="h-[14px] w-[14px] fill-current" />
              ) : (
                <Play className="h-[14px] w-[14px] fill-current ml-0.5" />
              )}
            </button>
          )}
        </div>

        {/* Title & Artist */}
        <div className="mt-2 space-y-0.5 min-w-0">
          <h3
            className={cn(
              "text-[13px] font-semibold truncate leading-snug transition-colors",
              isPlaying ? "text-[#00A3FF]" : "text-white group-hover:text-[#38BDF8]"
            )}
          >
            {title}
          </h3>
          <div className="flex items-center gap-1 text-[11px] text-[#94A3B8] min-w-0">
            <span className="truncate">{artist}</span>
            <VerifiedBadge isVerified={artistVerified} size="sm" />
          </div>
        </div>
      </div>

      {/* Optional Price / Action Row (Free-floating, zero border lines) */}
      {(price !== undefined || (onAction && actionLabel)) && (
        <div className="mt-1.5 flex items-center justify-between gap-1.5 min-w-0">
          {price !== undefined ? (
            <span className="text-[11px] font-mono font-semibold text-[#229ED9] truncate tabular-nums">
              {price} {currency}
            </span>
          ) : (
            <span className="text-[10px] text-[#7F91AA] uppercase font-semibold">
              {type}
            </span>
          )}

          {onAction && actionLabel && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAction();
              }}
              className="min-h-[27px] h-[27px] px-2.5 py-0 rounded-full bg-[#229ED9] hover:bg-[#21C2E8] text-white text-[10px] font-semibold cursor-pointer border-0 transition-colors shrink-0 whitespace-nowrap"
            >
              {actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default MusicCard;
