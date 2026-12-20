import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAudio } from "@/contexts/AudioContext";
import { useNFT } from "@/contexts/NFTContext";
import MusicCard from "@/components/common/MusicCard";
import HorizontalShelf from "@/components/common/HorizontalShelf";
import VerticalSectionListModal from "@/components/common/VerticalSectionListModal";
import { getPlaceholderImage } from "@/lib/utils";
import { subscribeFeaturedContent } from "@/services/featuredContentService";

export const TrendingNFTMusicSection: React.FC = () => {
  const navigate = useNavigate();
  const { allNFTs, allTracks = [], currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const { nfts } = useNFT();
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

  const [curatedNftIds, setCuratedNftIds] = useState<string[]>([]);

  useEffect(() => {
    return subscribeFeaturedContent((data) => {
      setCuratedNftIds(data.recommendedNftIds || []);
    });
  }, []);

  const displayNFTs = useMemo(() => {
    const list =
      allNFTs && allNFTs.length > 0
        ? allNFTs
        : nfts && nfts.length > 0
        ? nfts
        : [];
    if (curatedNftIds.length === 0) return list;
    const rank = new Map(curatedNftIds.map((id, i) => [id, i]));
    return [...list].sort((a, b) => {
      const ra = rank.has(a.id) ? rank.get(a.id)! : Number.MAX_SAFE_INTEGER;
      const rb = rank.has(b.id) ? rank.get(b.id)! : Number.MAX_SAFE_INTEGER;
      return ra - rb;
    });
  }, [allNFTs, nfts, curatedNftIds]);

  const shelfNFTs = useMemo(() => {
    return displayNFTs.slice(0, 10);
  }, [displayNFTs]);

  if (shelfNFTs.length === 0) return null;

  return (
    <>
      <HorizontalShelf
        title="Trending Music NFTs"
        onSeeAll={() => setIsModalOpen(true)}
      >
        {shelfNFTs.map((nft: any) => {
          const priceVal = nft.price !== undefined ? nft.price : "1.0";
          const imageUrl =
            nft.imageUrl || nft.coverUrl || getPlaceholderImage(`nft-${nft.id}`);
          const targetTrackId = nft.trackId || nft.id;
          const isThisPlaying =
            (currentTrack?.id === targetTrackId || currentTrack?.id === nft.id) &&
            isPlaying;

          return (
            <MusicCard
              key={`trending-nft-${nft.id}`}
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
          );
        })}
      </HorizontalShelf>

      <VerticalSectionListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Trending Music NFTs"
        subtitle="Verified digital audio collectibles and drops on Grams"
        items={displayNFTs}
        onOpenFullView={() => navigate('/explore/nfts?title=Trending+Music+NFTs&filter=trending_nfts')}
        renderItem={(nft: any) => {
          const priceVal = nft.price !== undefined ? nft.price : "1.0";
          const imageUrl =
            nft.imageUrl || nft.coverUrl || getPlaceholderImage(`nft-${nft.id}`);
          const targetTrackId = nft.trackId || nft.id;
          const isThisPlaying =
            (currentTrack?.id === targetTrackId || currentTrack?.id === nft.id) &&
            isPlaying;
          return (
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
              layout="grid"
            />
          );
        }}
      />
    </>
  );
};

export default TrendingNFTMusicSection;
