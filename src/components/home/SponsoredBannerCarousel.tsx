import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { getPlaceholderImage } from '@/lib/utils';
import LazyArtworkImage from '@/components/common/LazyArtworkImage';
import {
  sanitizeCampaignDestinationUrl,
  subscribeActiveCampaigns,
  trackCampaignEvent,
} from '@/services/campaignService';
import type { SponsoredCampaign } from '@/types';

export const SponsoredBannerCarousel: React.FC = () => {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<SponsoredCampaign[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const unsub = subscribeActiveCampaigns('home_carousel', (items) => {
      setCampaigns(items);
      setCurrentIndex(0);
    });
    return () => unsub();
  }, []);

  // Track impression for the active slide once per session
  useEffect(() => {
    const current = campaigns[currentIndex];
    if (current?.id) {
      trackCampaignEvent(current.id, 'impression', 'home_carousel');
    }
  }, [campaigns, currentIndex]);

  const scrollToIndex = useCallback((index: number) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const child = container.children[index] as HTMLElement | undefined;
    if (child && typeof container.scrollTo === 'function') {
      container.scrollTo({
        left: Math.max(0, child.offsetLeft - 12),
        behavior: 'smooth',
      });
    }
  }, []);

  useEffect(() => {
    if (isPaused || campaigns.length <= 1) return;
    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => {
        const next = (prev + 1) % campaigns.length;
        scrollToIndex(next);
        return next;
      });
    }, 4500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, campaigns.length, scrollToIndex]);

  if (campaigns.length === 0) {
    return null;
  }

  const handleCardClick = (campaign: SponsoredCampaign) => {
    const check = sanitizeCampaignDestinationUrl(campaign.destinationUrl || '');
    if (!check.isValid) return;

    trackCampaignEvent(campaign.id, 'click', 'home_carousel');

    if (check.destinationType === 'external') {
      window.open(check.normalizedUrl, '_blank', 'noopener,noreferrer');
    } else {
      navigate(check.normalizedUrl);
    }
  };

  return (
    <section
      className="w-full space-y-2.5 select-none text-left overflow-x-clip"
      aria-label="Sponsored Content Carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="flex items-center justify-between px-3">
        <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
          Sponsored
        </h2>
        {campaigns.length > 1 && (
          <div className="flex items-center gap-1.5">
            {campaigns.map((campaign, idx) => (
              <button
                key={`dot-${campaign.id}`}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  scrollToIndex(idx);
                }}
                aria-label={`Show slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer border-0 ${
                  idx === currentIndex
                    ? 'w-4 bg-[#00B4D8]'
                    : 'w-1.5 bg-white/25 hover:bg-white/50'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div
        ref={scrollContainerRef}
        className="flex gap-3 overflow-x-auto no-scrollbar px-3 pb-1 w-full snap-x snap-mandatory overscroll-x-contain touch-pan-x"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {campaigns.map((campaign) => {
          const isExternal = campaign.destinationType === 'external';
          return (
            <div
              key={campaign.id}
              role="button"
              tabIndex={0}
              onClick={() => handleCardClick(campaign)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleCardClick(campaign);
                }
              }}
              className="relative w-[88vw] max-w-[380px] sm:max-w-[440px] lg:max-w-[480px] aspect-[16/7] min-h-[140px] shrink-0 snap-start rounded-2xl bg-[#121620] overflow-hidden cursor-pointer group transition-transform active:scale-[0.99]"
            >
              <div className="absolute inset-0 z-0">
                <LazyArtworkImage
                  src={campaign.bannerUrl || getPlaceholderImage(campaign.title)}
                  alt={campaign.title}
                  className="w-full h-full object-cover opacity-75 group-hover:scale-[1.03] transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#080D1A]/95 via-[#080D1A]/65 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A]/75 via-transparent to-transparent" />
              </div>

              <div className="relative z-10 h-full p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-[#00B4D8]/20 text-[#00B4D8] text-[9px] font-bold uppercase tracking-wider shrink-0">
                    {campaign.badgeLabel || 'SPONSORED'}
                  </span>
                  <span className="text-[10px] font-medium text-white/70 truncate">
                    {campaign.advertiserName}
                  </span>
                </div>

                <div className="space-y-0.5 min-w-0 max-w-[85%]">
                  <h3 className="text-sm sm:text-base font-bold text-white truncate group-hover:text-[#00B4D8] transition-colors">
                    {campaign.title}
                  </h3>
                  {campaign.description && (
                    <p className="text-[11px] text-white/75 line-clamp-1">
                      {campaign.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-0.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00B4D8] group-hover:text-white transition-colors">
                    <span>{campaign.ctaLabel || 'Explore'}</span>
                    {isExternal ? (
                      <ExternalLink className="w-3 h-3" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5" />
                    )}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default SponsoredBannerCarousel;
