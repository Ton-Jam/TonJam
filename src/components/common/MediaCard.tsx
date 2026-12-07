import React from 'react';
import { motion, HTMLMotionProps } from 'motion/react';
import { cn } from '@/lib/utils';
import { cardTokens } from '@/design';

export interface MediaCardProps extends Omit<HTMLMotionProps<'div'>, 'title' | 'children'> {
  type?: 'track' | 'nft' | 'playlist' | 'collection' | 'album';
  artwork?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  className?: string;
  artworkClassName?: string;
  isActive?: boolean;
}

export const MediaCard = React.forwardRef<HTMLDivElement, MediaCardProps>(
  (
    {
      type = 'track',
      artwork,
      title,
      subtitle,
      badge,
      meta,
      action,
      onClick,
      className = '',
      artworkClassName = '',
      isActive = false,
      children,
      ...motionProps
    },
    ref
  ) => {
    return (
      <motion.div
        ref={ref}
        layout
        whileHover={{ y: -3, scale: 1.01 }}
        whileTap={{ scale: 0.98 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={onClick}
        className={cn(
          "group relative cursor-pointer flex flex-col shrink-0 select-none",
          "w-[138px] sm:w-[156px] md:w-[168px] p-2 rounded-[2px] bg-transparent border-0 shadow-none transition-colors duration-200",
          className
        )}
        style={{
          width: 'var(--card-width, 156px)',
          borderRadius: 'var(--card-radius, 2px)',
          padding: 'var(--card-padding, 8px)',
          ...motionProps.style,
        }}
        {...motionProps}
      >
        {/* 1:1 Aspect Ratio Artwork Container */}
        <div
          className={cn(
            "relative aspect-square w-full rounded-[2px] overflow-hidden bg-transparent border border-white/10 group-hover:border-white/20 transition-colors flex-shrink-0",
            artworkClassName
          )}
          style={{
            borderRadius: 'var(--card-image-radius, 2px)',
          }}
        >
          {artwork}

          {/* Optional Badge Overlay */}
          {badge && (
            <div className="absolute top-2 right-2 z-10 pointer-events-none">
              {badge}
            </div>
          )}
        </div>

        {/* Content Details */}
        <div
          className="flex flex-col w-full min-w-0 mt-[6px] text-left"
          style={{ marginTop: 'var(--card-content-gap, 6px)' }}
        >
          {/* Title */}
          {typeof title === 'string' ? (
            <h3
              className={cn(
                "text-[10px] leading-[14px] font-medium tracking-tight truncate w-full transition-colors",
                isActive ? "text-cyan-400 font-bold" : "text-white/95 group-hover:text-white"
              )}
              style={{
                fontSize: 'var(--card-title-size, 10px)',
                lineHeight: 'var(--card-title-line-height, 14px)',
              }}
            >
              {title}
            </h3>
          ) : (
            title
          )}

          {/* Subtitle / Artist */}
          {subtitle && (
            typeof subtitle === 'string' ? (
              <p
                className="text-[9px] leading-[12px] font-normal text-zinc-400 truncate w-full mt-0.5 hover:text-white transition-colors"
                style={{
                  fontSize: 'var(--card-meta-size, 9px)',
                  lineHeight: 'var(--card-meta-line-height, 12px)',
                }}
              >
                {subtitle}
              </p>
            ) : (
              subtitle
            )
          )}

          {/* Optional Extra Meta (e.g., Price, Count) */}
          {meta && <div className="mt-1">{meta}</div>}

          {/* Optional Action Button */}
          {action && (
            <div
              className="mt-2 w-full"
              style={{
                minHeight: 'var(--card-action-height, 34px)',
              }}
            >
              {action}
            </div>
          )}

          {/* Extra Children */}
          {children}
        </div>
      </motion.div>
    );
  }
);

MediaCard.displayName = 'MediaCard';
export default MediaCard;
