import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import LazyArtworkImage from "@/components/common/LazyArtworkImage";
import {
  sanitizeCampaignDestinationUrl,
  subscribeActiveCampaigns,
  trackCampaignEvent,
} from "@/services/campaignService";

export interface SponsoredPromo {
  id: string;
  title: string;
  description: string;
  artwork: string;
  badge: string;
  ctaText: string;
  link?: string;
}

export const SponsoredPromoCarousel: React.FC<{ promos?: SponsoredPromo[] }> = ({ promos }) => {
  const navigate = useNavigate();
  const [livePromos, setLivePromos] = useState<SponsoredPromo[]>([]);
  const [currentPromoIndex, setCurrentPromoIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (promos !== undefined) return;
    const unsub = subscribeActiveCampaigns("home_carousel", (campaigns) => {
      setLivePromos(
        campaigns.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description || "",
          artwork: c.bannerUrl || "",
          badge: c.badgeLabel || "SPONSORED",
          ctaText: c.ctaLabel || "Explore",
          link: c.destinationUrl,
        }))
      );
    });
    return () => unsub();
  }, [promos]);

  const activePromos = promos !== undefined ? promos : livePromos;

  useEffect(() => {
    if (isPaused || activePromos.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentPromoIndex((prev) => (prev + 1) % activePromos.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [activePromos.length, isPaused]);

  const safeIndex = activePromos.length > 0 ? currentPromoIndex % activePromos.length : 0;

  useEffect(() => {
    const active = activePromos[safeIndex];
    if (active?.id && promos === undefined) {
      trackCampaignEvent(active.id, "impression", "home_carousel");
    }
  }, [activePromos, safeIndex, promos]);

  if (activePromos.length === 0) return null;

  const handleCta = (item: SponsoredPromo) => {
    if (promos === undefined) {
      trackCampaignEvent(item.id, "click", "home_carousel");
    }
    const check = sanitizeCampaignDestinationUrl(item.link || "/marketplace");
    if (!check.isValid) return;
    if (check.destinationType === "external") {
      window.open(check.normalizedUrl, "_blank", "noopener,noreferrer");
    } else {
      navigate(check.normalizedUrl);
    }
  };

  return (
    <section className="space-y-3 text-left w-full overflow-x-clip">
      <div className="flex items-center justify-between px-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-white/60">
          Featured Spotlights &amp; Launches
        </h2>
        <span className="text-[10px] font-semibold text-[#00B4D8] tracking-wider uppercase">
          Sponsored
        </span>
      </div>

      <div className="w-full px-3">
        <div
          className="relative rounded-2xl overflow-hidden bg-[#121620] aspect-[16/7] min-h-[168px] sm:max-h-[220px] w-full"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          <AnimatePresence mode="wait">
            {activePromos.map((item, idx) => {
              if (idx !== safeIndex) return null;
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  className="absolute inset-0 flex flex-col justify-end p-4 sm:p-6 pr-16 sm:pr-24"
                >
                  {item.artwork && (
                    <LazyArtworkImage
                      src={item.artwork}
                      alt={item.title}
                      className="absolute inset-0 w-full h-full object-cover opacity-50 transition-transform duration-700"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#080D1A] via-[#080D1A]/70 to-transparent" />

                  <div className="relative z-10 space-y-1 min-w-0">
                    <span className="inline-block text-[9px] uppercase tracking-widest bg-[#00B4D8]/20 text-[#00B4D8] font-bold px-2 py-0.5 rounded-md">
                      {item.badge}
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-white leading-tight truncate">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-white/75 line-clamp-1 max-w-md">
                        {item.description}
                      </p>
                    )}

                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => handleCta(item)}
                        className="h-8 text-[10px] font-bold uppercase tracking-wider px-4 rounded-xl bg-[#00B4D8] text-[#080D1A] cursor-pointer transition-transform active:scale-95"
                      >
                        {item.ctaText}
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {activePromos.length > 1 && (
            <div className="absolute bottom-3.5 right-4 z-10 flex gap-1.5 items-center">
              {activePromos.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentPromoIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer border-0 p-0 outline-none ${
                    idx === safeIndex ? "bg-[#00B4D8] w-5" : "bg-white/25 w-1.5"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default SponsoredPromoCarousel;
