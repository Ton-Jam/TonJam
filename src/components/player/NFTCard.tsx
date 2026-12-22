import React, { useMemo } from "react";
import { Gem, ArrowUpRight, Coins, Layers, Percent, Tag } from "lucide-react";
import { Track, NFTItem } from "@/types";
import { useNavigate } from "react-router-dom";
import { useAudio } from "@/contexts/AudioContext";

interface NFTCardProps {
  track: Track | null;
  nftDetails?: NFTItem | null;
  onClosePlayer?: () => void;
}

export const NFTCard: React.FC<NFTCardProps> = React.memo(({
  track,
  nftDetails,
  onClosePlayer,
}) => {
  const navigate = useNavigate();
  const { allNFTs = [] } = useAudio();

  const matchedNFT = useMemo(() => {
    if (nftDetails) return nftDetails;
    if (!track) return null;
    return (
      allNFTs.find(
        (n) =>
          (track.nftId && n.id === track.nftId) ||
          n.trackId === track.id
      ) || null
    );
  }, [nftDetails, allNFTs, track]);

  if (!track) return null;

  const isNFT = Boolean(track.isNFT || matchedNFT);
  const rawPrice = matchedNFT?.price || track.nftPrice || track.price;
  const priceDisplay = rawPrice
    ? /\b(TON|GRAMS?)\b/i.test(String(rawPrice))
      ? String(rawPrice).replace(/\bTON\b/gi, "GRAM")
      : `${rawPrice} GRAM`
    : "Not Listed";
  const collectionName =
    matchedNFT?.nftCollection || track.nftCollection || track.album || `${track.artist} Releases`;
  const editionDisplay = matchedNFT?.edition
    ? matchedNFT.edition
    : matchedNFT?.supply || track.editions
    ? `${track.minted ?? 1}/${matchedNFT?.supply || track.editions}`
    : "—";
  const royaltyPct = matchedNFT?.royalty ? `${matchedNFT.royalty}%` : "—";
  const listingStatus = matchedNFT?.isAuction
    ? "Live Auction"
    : matchedNFT
    ? "Listed"
    : isNFT
    ? "Minted"
    : "Track Only";

  const handleOpenDetails = () => {
    if (onClosePlayer) onClosePlayer();
    if (matchedNFT?.id || track.nftId) {
      navigate(`/nft/${matchedNFT?.id || track.nftId}`);
    } else if (isNFT) {
      navigate("/marketplace");
    } else {
      navigate(`/track/${track.id}`);
    }
  };

  return (
    <div className="w-full bg-zinc-950/90 backdrop-blur-xl rounded-none px-4 sm:px-6 py-4 text-white select-none space-y-4 border-0">
      {/* Header */}
      <div className="flex items-center justify-between pb-1">
        <div className="flex items-center gap-2">
          <Gem className="w-4 h-4 text-[#00A3FF]" />
          <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
            Music NFT Collectible
          </h4>
        </div>

        <span
          className={`text-[11px] font-semibold uppercase tracking-wider ${
            isNFT ? "text-emerald-400" : "text-zinc-400"
          }`}
        >
          {isNFT ? "Minted On TON" : "Standard Track"}
        </span>
      </div>

      {/* Collection Info & Navigation */}
      <div className="flex items-center justify-between bg-zinc-900/85 rounded-xl p-3 gap-3">
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] text-zinc-400 font-semibold">Collection</span>
          <span className="text-xs font-semibold text-white truncate">{collectionName}</span>
        </div>
        <button
          type="button"
          onClick={handleOpenDetails}
          className="min-h-[40px] flex items-center gap-1 px-4 py-2 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-xs font-semibold transition-all active:scale-95 shrink-0 border-none shadow-none cursor-pointer"
        >
          <span>{matchedNFT || track.nftId ? "View NFT" : isNFT ? "Marketplace" : "Track Details"}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="bg-zinc-900/85 rounded-xl p-3">
          <span className="text-[10px] text-zinc-400 flex items-center gap-1 mb-1">
            <Coins className="w-3 h-3 text-[#00A3FF]" /> Price
          </span>
          <span className="text-xs font-semibold text-emerald-400 truncate block tabular-nums">{priceDisplay}</span>
        </div>

        <div className="bg-zinc-900/85 rounded-xl p-3">
          <span className="text-[10px] text-zinc-400 flex items-center gap-1 mb-1">
            <Tag className="w-3 h-3 text-amber-400" /> Status
          </span>
          <span className="text-xs font-semibold text-white truncate block">{listingStatus}</span>
        </div>

        <div className="bg-zinc-900/85 rounded-xl p-3">
          <span className="text-[10px] text-zinc-400 flex items-center gap-1 mb-1">
            <Layers className="w-3 h-3 text-cyan-400" /> Edition
          </span>
          <span className="text-xs font-semibold text-white truncate block tabular-nums">{editionDisplay}</span>
        </div>

        <div className="bg-zinc-900/85 rounded-xl p-3">
          <span className="text-[10px] text-zinc-400 flex items-center gap-1 mb-1">
            <Percent className="w-3 h-3 text-white" /> Royalty
          </span>
          <span className="text-xs font-semibold text-white truncate block tabular-nums">{royaltyPct}</span>
        </div>
      </div>
    </div>
  );
});

NFTCard.displayName = "NFTCard";

export default NFTCard;
