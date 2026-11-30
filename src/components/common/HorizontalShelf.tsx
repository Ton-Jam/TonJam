import React from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useHorizontalDragScroll } from '@/hooks/useHorizontalDragScroll';

export interface HorizontalShelfProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  scrollClassName?: string;
  ariaLabel?: string;
}

export const HorizontalShelf: React.FC<HorizontalShelfProps> = ({
  title,
  subtitle,
  icon,
  onSeeAll,
  seeAllLabel = 'See All',
  headerRight,
  children,
  className,
  scrollClassName,
  ariaLabel,
}) => {
  const { scrollRef, handlers } = useHorizontalDragScroll<HTMLDivElement>();

  return (
    <section
      aria-label={ariaLabel || title}
      className={cn('space-y-3 text-left w-full bg-transparent border-0', className)}
    >
      <div className="flex items-end justify-between gap-3 px-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            {icon}
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate">{subtitle}</p>
          )}
        </div>

        {(headerRight || onSeeAll) && (
          <div className="flex items-center gap-2.5 shrink-0">
            {headerRight}
            {onSeeAll && (
              <button
                type="button"
                onClick={onSeeAll}
                className="text-xs font-semibold text-[#229ED9] hover:text-white flex items-center gap-0.5 outline-none cursor-pointer border-0 bg-transparent transition-colors shrink-0 whitespace-nowrap"
                aria-label={`${seeAllLabel} ${title}`}
              >
                <span>{seeAllLabel}</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div
        ref={scrollRef}
        {...handlers}
        className={cn(
          "flex gap-3 sm:gap-3.5 overflow-x-auto no-scrollbar scrollbar-none scroll-smooth pb-1 px-3 after:content-[''] after:shrink-0 after:w-1 w-full snap-x snap-mandatory overscroll-x-contain touch-pan-x select-none",
          scrollClassName
        )}
        style={{
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollBehavior: 'smooth',
          overscrollBehaviorX: 'contain',
          scrollSnapType: 'x mandatory',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        {children}
      </div>
    </section>
  );
};

export default HorizontalShelf;
