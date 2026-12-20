import React, { useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { PageLayout } from "@/components/layout/PageLayout";
import { HomePullToRefresh } from "@/components/home/HomePullToRefresh";
import { useAudio } from "@/contexts/AudioContext";
import { Play, Pause, Sparkles, Compass, ChevronRight } from "lucide-react";
import { TonPriceChart } from "@/components/TonPriceChart";
import LazyArtworkImage from "@/components/common/LazyArtworkImage";
import { getPlaceholderImage } from "@/lib/utils";
import { TJ_COIN_ICON } from "@/constants";

// Home Sections (Spotify-inspired 7 independent free-floating shelves)
import { HomeGenreFilterBar } from "@/components/home/HomeGenreFilterBar";
import { RecommendedForYouSection } from "@/components/home/RecommendedForYouSection";
import { RecentlyPlayedSection } from "@/components/home/RecentlyPlayedSection";
import { TrendingMusicSection } from "@/components/home/TrendingMusicSection";
import { TrendingNFTMusicSection } from "@/components/home/TrendingNFTMusicSection";
import { FeaturedArtistsSection } from "@/components/home/FeaturedArtistsSection";
import { HomePlaylistsSection } from "@/components/home/HomePlaylistsCollectionsSection";
import { SponsoredBannerCarousel } from "@/components/home/SponsoredBannerCarousel";
import { AnnouncementStrip } from "@/components/home/AnnouncementStrip";
import { HomeFooter } from "@/components/home/HomeFooter";

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { currentTrack, isPlaying, togglePlay, allTracks, playTrack } = useAudio();
  const [refreshKey, setRefreshKey] = useState(0);
  const [activeCategory, setActiveCategory] = useState("All");

  const handleRefresh = useCallback(async () => {
    window.dispatchEvent(
      new CustomEvent("tonjam:refresh-home", {
        detail: { timestamp: Date.now() },
      })
    );
    await new Promise((resolve) => setTimeout(resolve, 600));
    setRefreshKey((k) => k + 1);
  }, []);

  const spotlightTrack = useMemo(() => {
    if (currentTrack) return currentTrack;
    if (allTracks && allTracks.length > 0) {
      return [...allTracks].sort(
        (a, b) => (b.playCount || 0) - (a.playCount || 0)
      )[0];
    }
    return null;
  }, [currentTrack, allTracks]);

  return (
    <PageLayout
      animate={true}
      maxWidth="full"
      noPadding={true}
      className="bg-transparent relative selection:bg-[#0088CC]/30 select-none overflow-x-clip"
      containerClassName="w-full"
      topSpacing="none"
      bottomSpacing="player"
    >
      <HomePullToRefresh onRefresh={handleRefresh}>
        <div
          key={refreshKey}
          className="w-full max-w-full space-y-6 sm:space-y-7 pt-2"
        >
          {/* 1. TOP UTILITY & QUICK NAVIGATION STRIP */}
          <div className="px-3 pt-1 w-full">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => navigate("/tasks")}
                  className="tj-glass-pill flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full active:scale-95 text-white cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Tasks & Rewards"
                  title="Earn TonJam Coins"
                >
                  <img
                    src={TJ_COIN_ICON}
                    alt="TJ Coin"
                    className="w-5 h-5 object-contain shrink-0"
                  />
                  <span className="text-xs font-bold text-slate-100">Tasks</span>
                </button>
                <TonPriceChart />
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/marketplace")}
                  className="tj-glass-pill flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-full active:scale-95 text-xs font-bold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Compass className="w-3.5 h-3.5 text-[#00D4FF] shrink-0" />
                  <span>Marketplace</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/studio")}
                  className="tj-neon-btn flex items-center gap-1.5 px-3.5 py-1.5 min-h-[36px] rounded-full active:scale-95 text-xs font-bold text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Artist Studio</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2. HERO TITLE & FROSTED GLASS SPOTLIGHT TRACK PANEL */}
          <div className="px-3 w-full flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="text-left flex-1 min-w-0">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white leading-tight">
                Jam Up!
              </h1>
            </div>

            {spotlightTrack && (
              <div
                onClick={() =>
                  currentTrack ? togglePlay() : playTrack(spotlightTrack)
                }
                className="w-full lg:w-[350px] flex items-center justify-between px-3 py-2 rounded-2xl tj-glass-panel tj-neon-border transition-all cursor-pointer select-none active:scale-[0.99] shrink-0 group"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    currentTrack ? togglePlay() : playTrack(spotlightTrack);
                  }
                }}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
                  <div className="relative w-12 h-12 rounded-[6px] overflow-hidden shrink-0 bg-[#121620] ring-1 ring-white/10">
                    <LazyArtworkImage
                      src={
                        spotlightTrack.coverUrl ||
                        getPlaceholderImage(`track-${spotlightTrack.id}`)
                      }
                      fallbackSrc={getPlaceholderImage(
                        `track-${spotlightTrack.id}`
                      )}
                      alt={spotlightTrack.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-[#00D4FF] block">
                      {currentTrack
                        ? isPlaying
                          ? "Now Jamming"
                          : "Resume Track"
                        : "Top Trending"}
                    </span>
                    <p className="text-sm font-bold text-white group-hover:text-[#38BDF8] truncate transition-colors">
                      {spotlightTrack.title}
                    </p>
                    <p className="text-xs text-[#9CA7B8] truncate">
                      {spotlightTrack.artist}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/track/${spotlightTrack.id}`);
                    }}
                    className="w-9 h-9 rounded-full bg-white/[0.04] hover:bg-white/[0.1] text-slate-300 hover:text-white flex items-center justify-center transition-colors border border-white/10 cursor-pointer"
                    title="Open Track Details"
                    aria-label="Open Track Details"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      currentTrack ? togglePlay() : playTrack(spotlightTrack);
                    }}
                    className="w-10 h-10 rounded-full tj-neon-btn text-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
                    aria-label={
                      currentTrack && isPlaying ? "Pause track" : "Play track"
                    }
                  >
                    {currentTrack && isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 3. PRIMARY FILTER CHIPS */}
          <HomeGenreFilterBar
            activeCategory={activeCategory}
            onSelectCategory={setActiveCategory}
          />

          {/* Live Platform Announcements */}
          <AnnouncementStrip />

          {/* 4. INDEPENDENT FREE-FLOATING HOME SHELVES (1 -> 7) */}
          {/* Shelf 1: Sponsored Music */}
          {(activeCategory === "All" ||
            activeCategory === "Music" ||
            activeCategory === "NFTs") && <SponsoredBannerCarousel />}

          {/* Shelf 2: Recommended for You */}
          {(activeCategory === "All" || activeCategory === "Music") && (
            <RecommendedForYouSection />
          )}

          {/* Shelf 3: Recently Played */}
          {(activeCategory === "All" || activeCategory === "Music") && (
            <RecentlyPlayedSection />
          )}

          {/* Shelf 4: Trending Tracks */}
          {(activeCategory === "All" ||
            activeCategory === "Music" ||
            activeCategory === "NFTs") && <TrendingMusicSection />}

          {/* Shelf 5: Trending Music NFTs */}
          {(activeCategory === "All" || activeCategory === "NFTs") && (
            <TrendingNFTMusicSection />
          )}

          {/* Shelf 6: Popular Artists */}
          {(activeCategory === "All" || activeCategory === "Artists") && (
            <FeaturedArtistsSection />
          )}

          {/* Shelf 7: Recommended Playlists */}
          {(activeCategory === "All" || activeCategory === "Music") && (
            <HomePlaylistsSection />
          )}

          {/* Footer */}
          <HomeFooter />
        </div>
      </HomePullToRefresh>
    </PageLayout>
  );
};

export default HomePage;
