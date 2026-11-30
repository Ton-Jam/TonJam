import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAudio } from "@/contexts/AudioContext";
import { useNFT } from "@/contexts/NFTContext";
import MusicCard from "@/components/common/MusicCard";
import HorizontalShelf from "@/components/common/HorizontalShelf";
import VerticalSectionListModal from "@/components/common/VerticalSectionListModal";
import { getPlaceholderImage } from "@/lib/utils";

export const TrendingNFTMusicSection: React.FC = () => {
  const navigate = useNavigate();
  const { allNFTs } = useAudio();
  const { nfts } = useNFT();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const displayNFTs = useMemo(() => {
    const list =
      allNFTs && allNFTs.length > 0
        ? allNFTs
        : nfts && nfts.length > 0
        ? nfts
        : [];
    return list;
  }, [allNFTs, nfts]);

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

          return (
            <MusicCard
              key={`trending-nft-${nft.id}`}
              id={nft.id}
              title={nft.title}
              artist={nft.artist || nft.creator || "Independent Artist"}
              artistVerified={Boolean(nft.artistVerified)}
              imageUrl={imageUrl}
              price={priceVal}
              currency="TON"
              type="nft"
              edition={nft.edition || "NFT"}
              layout="shelf"
              onClick={() => navigate(`/nft/${nft.id}`)}
              onAction={() => navigate(`/nft/${nft.id}`)}
              actionLabel="Collect"
            />
          );
        })}
      </HorizontalShelf>

      <VerticalSectionListModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Trending Music NFTs"
        subtitle="Verified digital audio collectibles and drops on TON"
        items={displayNFTs}
        renderItem={(nft: any) => {
          const priceVal = nft.price !== undefined ? nft.price : "1.0";
          const imageUrl =
            nft.imageUrl || nft.coverUrl || getPlaceholderImage(`nft-${nft.id}`);
          return (
            <MusicCard
              id={nft.id}
              title={nft.title}
              artist={nft.artist || nft.creator || "Independent Artist"}
              artistVerified={Boolean(nft.artistVerified)}
              imageUrl={imageUrl}
              price={priceVal}
              currency="TON"
              type="nft"
              edition={nft.edition || "NFT"}
              onClick={() => navigate(`/nft/${nft.id}`)}
              onAction={() => navigate(`/nft/${nft.id}`)}
              actionLabel="Collect"
              layout="grid"
            />
          );
        }}
      />
    </>
  );
};

export default TrendingNFTMusicSection;
