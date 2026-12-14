import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronRight, Gem, RefreshCw } from "lucide-react";
import { getPlaceholderImage } from "@/lib/utils";
import { useSmartRecommendations } from "@/hooks/useSmartRecommendations";
import { useHorizontalDragScroll } from "@/hooks/useHorizontalDragScroll";
import VerticalSectionListModal from "@/components/common/VerticalSectionListModal";
import MusicCard from "@/components/common/MusicCard";
import { useAudio } from "@/contexts/AudioContext";

export const RecommendedNFTTracksSection: React.FC = () => {
  const navigate = useNavigate();
  const { allTracks = [], currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const { recommendedNFTs, refreshRecommendations, isLoading } =
    useSmartRecommendations();
  const { scrollRef, handlers } = useHorizontalDragScroll<HTMLDivElement>();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handlePlayNFT = (nft: any) => {
    const matchedTrack = (allTracks || []).find(
      (t: any) => t.id === nft.trackId || t.id === nft.id
    );
    const trackToPlay = matchedTrack || {
      id: nft.trackId || nft.id,
      songId: nft.trackId || nft.id,
      title: nft.title,
      artist: nft.artist || nft.creator || "Independent Artist",
      coverUrl: nft.imageUrl || nft.coverUrl || "",
      audioUrl: nft.audioUrl || nft.audioIpfsUrl || "",
      isNFT: true,
      price: nft.price,
    };
    if (currentTrack?.id === trackToPlay.id) {
      togglePlay();
    } else {
      playTrack(trackToPlay as any);
    }
  };

  if (!isLoading && (!recommendedNFTs || recommendedNFTs.length === 0)) {
    return (
      <section className="space-y-3 text-left w-full px-0">
        <div className="flex items-center justify-between px-3">
          <div className="flex items-center gap-2">
            <Gem className="w-4 h-4 text-[#229ED9]" />
            <h2 className="text-section-title font-bold text-white tracking-tight">
              Recommended NFT Tracks
            </h2>
          </div>
          <button
            onClick={refreshRecommendations}
            className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer border-0 bg-transparent"
            title="Refresh recommendations"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
        <div className="mx-3 p-5 rounded-[2px] border-2 border-[rgba(192,199,212,0.18)] bg-[#0B1424] text-center">
          <p className="text-xs text-slate-400">
            No recommended Music NFTs available right now.
          </p>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="space-y-2.5 text-left w-full">
        <div className="flex items-center justify-between px-3">
          <div className="flex items-center gap-2">
            <Gem className="w-4 h-4 text-[#229ED9]" />
            <h2 className="text-section-title font-bold text-white tracking-tight">
              Recommended NFT Tracks
            </h2>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={refreshRecommendations}
              className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1 transition-colors cursor-pointer border-0 bg-transparent p-1"
              title="Refresh recommendations"
              aria-label="Refresh NFT recommendations"
            >
              <RefreshCw className="w-3.5 h-3.5 hover:rotate-180 transition-transform duration-500" />
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="text-xs font-semibold text-[#229ED9] flex items-center gap-0.5 outline-none cursor-pointer border-0 bg-transparent hover:text-white transition-colors"
              aria-label="See all recommended NFT tracks"
            >
              See All <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div
          ref={scrollRef}
          {...handlers}
          className="flex gap-2.5 overflow-x-auto no-scrollbar pb-2 px-3 after:content-[''] after:shrink-0 after:w-1 w-full snap-x snap-mandatory overscroll-x-contain select-none"
          style={{
            scrollBehavior: "smooth",
            overscrollBehaviorX: "contain",
            scrollSnapType: "x mandatory",
            WebkitOverflowScrolling: "touch",
          }}
        >
          {recommendedNFTs.map((nft: any) => {
            const priceVal = nft.price !== undefined ? nft.price : "1.0";
            const imageUrl = nft.imageUrl || nft.coverUrl || getPlaceholderImage(`nft-${nft.id}`);
            const targetTrackId = nft.trackId || nft.id;
            const isThisPlaying =
              (currentTrack?.id === targetTrackId || currentTrack?.id === nft.id) &&
              isPlaying;

            return (
              <div
                key={`rec-nft-${nft.id}`}
                style={{ scrollSnapAlign: "start" }}
                className="w-[160px] sm:w-[176px] shrink-0 snap-start"
              >
                <MusicCard
                  id={nft.id}
                  title={nft.title}
                  artist={nft.artist || nft.creator || "Independent Artist"}
                  artistVerified={Boolean(nft.artistVerified)}
                  imageUrl={imageUrl}
                  price={priceVal}
                  currency="GRAM"
                  type="nft"
                  edition={nft.edition || "NFT"}
                  layout="shelf"
                  isPlaying={isThisPlaying}
                  onPlay={() => handlePlayNFT(nft)}
                  onClick={() => handlePlayNFT(nft)}
                  onAction={() => navigate(`/nft/${nft.id}`)}
                  actionLabel="Buy"
                />
              </div>
            );
          })}
        </div>
      </section>

      <VerticalSectionListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Recommended NFT Tracks"
        subtitle="Curated decentralized music collectibles on Grams"
        items={recommendedNFTs}
        onOpenFullView={() => navigate('/explore/nfts?title=Recommended+NFT+Tracks&filter=recommended')}
        renderItem={(nft: any) => {
          const priceVal = nft.price !== undefined ? nft.price : "1.0";
          const imageUrl = nft.imageUrl || nft.coverUrl || getPlaceholderImage(`nft-${nft.id}`);
          const targetTrackId = nft.trackId || nft.id;
          const isThisPlaying =
            (currentTrack?.id === targetTrackId || currentTrack?.id === nft.id) &&
            isPlaying;
          return (
            <div className="w-[160px] sm:w-[176px]">
              <MusicCard
                id={nft.id}
                title={nft.title}
                artist={nft.artist || nft.creator || "Independent Artist"}
                artistVerified={Boolean(nft.artistVerified)}
                imageUrl={imageUrl}
                price={priceVal}
                currency="GRAM"
                type="nft"
                edition={nft.edition || "NFT"}
                isPlaying={isThisPlaying}
                onPlay={() => handlePlayNFT(nft)}
                onClick={() => handlePlayNFT(nft)}
                onAction={() => navigate(`/nft/${nft.id}`)}
                actionLabel="Buy"
                className="w-full"
              />
            </div>
          );
        }}
      />
    </>
  );
};

export default RecommendedNFTTracksSection;
