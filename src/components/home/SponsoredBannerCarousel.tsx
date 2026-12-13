import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getPlaceholderImage } from '@/lib/utils';
import LazyArtworkImage from '@/components/common/LazyArtworkImage';
import { SponsoredContent } from '@/types';

interface SponsoredCardItem {
  id: string;
  tag: string;
  artistName: string;
  title: string;
  description: string;
  imageUrl?: string;
  ctaLabel: string;
  link: string;
}

const PARTNER_INVITE_CARDS: SponsoredCardItem[] = [
  {
    id: 'partner-spotlight-1',
    tag: 'Sponsored Slot',
    artistName: 'TonJam Partners',
    title: 'Promote Music & NFT Drops',
    description: 'Feature verified releases across global listeners and TON collectors.',
    ctaLabel: 'Apply Now',
    link: '/partnerships',
  },
  {
    id: 'partner-spotlight-2',
    tag: 'Creator Program',
    artistName: 'TonJam Studio',
    title: 'Launch Verified Audio NFTs',
    description: 'Upload studio tracks, configure royalty splits, and mint on TON.',
    ctaLabel: 'Open Studio',
    link: '/studio',
  },
  {
    id: 'partner-spotlight-3',
    tag: 'Community',
    artistName: 'TonJam Global',
    title: 'Host Live Listening Rooms',
    description: 'Engage fans worldwide with live audio spaces and reaction feeds.',
    ctaLabel: 'Explore JamSpace',
    link: '/jamspace',
  },
];

export const SponsoredBannerCarousel: React.FC = () => {
  const navigate = useNavigate();
  const [campaigns, setCampaigns] = useState<SponsoredContent[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function fetchCampaigns() {
      try {
        const q = query(
          collection(db, 'sponsoredContent'),
          where('status', '==', 'approved')
        );
        const snap = await getDocs(q);
        if (isMounted) {
          if (!snap.empty) {
            const fetched: SponsoredContent[] = [];
            const now = new Date().toISOString();
            snap.forEach((docSnap) => {
              const data = docSnap.data() as SponsoredContent;
              const isAfterStart = !data.startDate || data.startDate <= now;
              const isBeforeEnd = !data.endDate || data.endDate >= now;
              if (isAfterStart && isBeforeEnd) {
                fetched.push({ ...data, id: docSnap.id });
              }
            });
            setCampaigns(fetched);
          } else {
            setCampaigns([]);
          }
          setIsLoading(false);
        }
      } catch (err) {
        console.warn('[SponsoredBannerCarousel] Failed to load sponsoredContent:', err);
        if (isMounted) {
          setCampaigns([]);
          setIsLoading(false);
        }
      }
    }
    fetchCampaigns();
    return () => {
      isMounted = false;
    };
  }, []);

  const cards: SponsoredCardItem[] = React.useMemo(() => {
    if (campaigns.length > 0) {
      return campaigns.map((c) => ({
        id: c.id,
        tag: 'Sponsored',
        artistName: c.artistName,
        title: c.title,
        description: c.description || 'Featured release on TonJam',
        imageUrl: c.imageUrl,
        ctaLabel: 'View Release',
        link: c.link || (c.targetId ? `/track/${c.targetId}` : '/marketplace'),
      }));
    }
    return isLoading ? [] : PARTNER_INVITE_CARDS;
  }, [campaigns, isLoading]);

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
    if (isPaused || cards.length <= 1) return;
    timerRef.current = setInterval(() => {
      setCurrentIndex((prev) => {
        const next = (prev + 1) % cards.length;
        scrollToIndex(next);
        return next;
      });
    }, 4500);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPaused, cards.length, scrollToIndex]);

  if (cards.length === 0) {
    return null;
  }

  const handleCardClick = (link: string) => {
    if (link.startsWith('http')) {
      window.open(link, '_blank', 'noopener,noreferrer');
    } else {
      navigate(link);
    }
  };

  return (
    <section
      className="w-full space-y-2.5 select-none text-left"
      aria-label="Sponsored Content Carousel"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
    >
      <div className="flex items-center justify-between px-3">
        <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
          Sponsored Music
        </h2>
        {cards.length > 1 && (
          <div className="flex items-center gap-1.5">
            {cards.map((card, idx) => (
              <button
                key={`dot-${card.id}`}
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
        {cards.map((card) => (
          <div
            key={card.id}
            role="button"
            tabIndex={0}
            onClick={() => handleCardClick(card.link)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleCardClick(card.link);
              }
            }}
            className="relative w-[272px] min-[390px]:w-[300px] sm:w-[340px] h-[132px] sm:h-[144px] shrink-0 snap-start rounded-[4px] border border-white/10 hover:border-[#00B4D8]/35 overflow-hidden cursor-pointer group transition-all"
          >
            <div className="absolute inset-0 z-0">
              <LazyArtworkImage
                src={card.imageUrl || getPlaceholderImage(card.title)}
                alt={card.title}
                className="w-full h-full object-cover opacity-65 group-hover:scale-[1.03] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#061426]/95 via-[#061426]/75 to-transparent" />
            </div>

            <div className="relative z-10 h-full p-3.5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded-[2px] bg-[#00B4D8]/15 text-[#00B4D8] text-[9px] font-bold uppercase tracking-wider shrink-0">
                  {card.tag}
                </span>
                <span className="text-[10px] font-medium text-[#A8B7CC] truncate">
                  {card.artistName}
                </span>
              </div>

              <div className="space-y-0.5 min-w-0">
                <h3 className="text-sm font-bold text-white truncate group-hover:text-[#00B4D8] transition-colors">
                  {card.title}
                </h3>
                <p className="text-[11px] text-[#A8B7CC] line-clamp-1">
                  {card.description}
                </p>
              </div>

              <div className="flex items-center justify-between pt-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#00B4D8] group-hover:text-white transition-colors">
                  <span>{card.ctaLabel}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default SponsoredBannerCarousel;
