import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Gem, Search, SlidersHorizontal, Play, Sparkles, 
  Disc, Layers, Filter, Zap, ArrowUpDown, Volume2
} from 'lucide-react';
import { NFTItem, Track } from '@/types';
import { useAudio } from '@/contexts/AudioContext';
import { MusicNftCard } from './MusicNftCard';
import { useNftColorPalette } from '@/hooks/useNftColorPalette';

interface MusicNftGalleryProps {
  nfts: NFTItem[];
  isOwnProfile?: boolean;
  userName?: string;
  className?: string;
}

export const MusicNftGallery: React.FC<MusicNftGalleryProps> = ({
  nfts = [],
  isOwnProfile = false,
  userName = 'Collector',
  className = '',
}) => {
  const navigate = useNavigate();
  const { currentTrack, isPlaying, playTrack, playAll, allTracks } = useAudio();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterRarity, setFilterRarity] = useState<'all' | 'rare' | 'stems' | 'legendary'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price-desc' | 'price-asc' | 'title'>('newest');
  const [hoveredNft, setHoveredNft] = useState<NFTItem | null>(null);

  // Filter and sort NFTs
  const filteredNFTs = useMemo(() => {
    let result = [...nfts];

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (nft) =>
          nft.title?.toLowerCase().includes(q) ||
          nft.artist?.toLowerCase().includes(q) ||
          nft.creator?.toLowerCase().includes(q)
      );
    }

    // Rarity / filter
    if (filterRarity === 'rare') {
      result = result.filter((nft) => {
        const r = (nft.rarity || '').toLowerCase();
        return r.includes('rare') || r.includes('epic') || r.includes('legendary') || r.includes('mythic');
      });
    } else if (filterRarity === 'legendary') {
      result = result.filter((nft) => {
        const r = (nft.rarity || '').toLowerCase();
        return r.includes('legendary') || r.includes('mythic');
      });
    } else if (filterRarity === 'stems') {
      result = result.filter((nft) => nft.stems_available);
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'price-desc') {
        const pA = parseFloat(a.price || '0');
        const pB = parseFloat(b.price || '0');
        return pB - pA;
      }
      if (sortBy === 'price-asc') {
        const pA = parseFloat(a.price || '0');
        const pB = parseFloat(b.price || '0');
        return pA - pB;
      }
      if (sortBy === 'title') {
        return (a.title || '').localeCompare(b.title || '');
      }
      return 0; // Default order
    });

    return result;
  }, [nfts, searchQuery, filterRarity, sortBy]);

  // Play all purchased NFTs through global player
  const handlePlayAll = () => {
    if (filteredNFTs.length === 0) return;

    const tracksToPlay: Track[] = filteredNFTs.map((nft) => {
      const matched = allTracks.find((t) => t.id === nft.trackId || t.songId === nft.trackId);
      return {
        id: nft.id,
        songId: nft.trackId || nft.id,
        title: nft.title,
        artist: nft.artist || nft.creator || 'TonJam Artist',
        artistId: nft.artistId || '',
        audioUrl: nft.audioUrl || matched?.audioUrl || '',
        coverUrl: nft.imageUrl || nft.coverUrl || '',
        duration: matched?.duration || 0,
        isNFT: true,
        nftId: nft.id,
        price: nft.price || '0',
        genre: 'Electronic',
        rarity: nft.rarity || 'Common',
      } as Track;
    });

    playAll(tracksToPlay);
  };

  // Currently viewed NFT: actively hovered, currently playing track, or featured first NFT
  const currentlyViewedNft = useMemo(() => {
    if (hoveredNft) return hoveredNft;
    if (currentTrack?.isNFT) {
      const match = nfts.find(
        (n) => n.id === currentTrack.id || n.trackId === currentTrack.id || n.trackId === currentTrack.songId
      );
      if (match) return match;
    }
    return filteredNFTs[0] || nfts[0] || null;
  }, [hoveredNft, currentTrack, nfts, filteredNFTs]);

  const { primaryColor, secondaryColor, accentColor, radialGradient } = useNftColorPalette(currentlyViewedNft);

  return (
    <div className={`relative w-full space-y-6 p-0 transition-all duration-300 ${className}`}>
      {/* 1. Header Toolbar with Filter, Search, and Action Buttons (No backdrop) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-0 bg-transparent shadow-none backdrop-blur-none border-0">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#00A3FF]/15 flex items-center justify-center text-[#00A3FF]">
              <Gem className="w-4 h-4" />
            </div>
            <h3 className="text-base sm:text-lg font-black uppercase tracking-tight text-white flex items-center gap-2">
              Music NFT Gallery
              <span className="text-xs font-mono font-bold text-[#00A3FF] px-2 py-0.5 rounded-full bg-[#00A3FF]/15">
                {filteredNFTs.length}
              </span>
            </h3>
          </div>
          <p className="text-xs text-zinc-400 flex items-center gap-1.5 pt-0.5">
            <Volume2 className="w-3.5 h-3.5 text-[#00A3FF] shrink-0" />
            <span>Hover over any album art for quick D3 waveform preview and scrub</span>
          </p>
        </div>

        {/* Action Controls: Search, Filters, Play All */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Box */}
          <div className="relative min-w-[180px] sm:min-w-[210px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter collection..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.08] focus:bg-white/[0.1] text-xs text-white placeholder:text-slate-500 focus:outline-none transition-all shadow-inner"
            />
          </div>

          {/* Quick Filter Pills */}
          <div className="flex items-center gap-1.5 bg-transparent p-0">
            <button
              onClick={() => setFilterRarity('all')}
              className={`px-3 py-1.5 rounded-full text-[10px] font-mono uppercase font-black transition-all cursor-pointer ${
                filterRarity === 'all'
                  ? 'bg-[#00A3FF] text-white border-0 shadow-none'
                  : 'filter-silver-border bg-transparent border border-[rgba(192,192,192,0.22)] text-slate-400 hover:text-white'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterRarity('stems')}
              className={`px-3 py-1.5 rounded-full text-[10px] font-mono uppercase font-black transition-all cursor-pointer ${
                filterRarity === 'stems'
                  ? 'bg-[#00A3FF] text-white border-0 shadow-none'
                  : 'filter-silver-border bg-transparent border border-[rgba(192,192,192,0.22)] text-slate-400 hover:text-white'
              }`}
            >
              Stems
            </button>
            <button
              onClick={() => setFilterRarity('rare')}
              className={`px-3 py-1.5 rounded-full text-[10px] font-mono uppercase font-black transition-all cursor-pointer ${
                filterRarity === 'rare'
                  ? 'bg-[#00A3FF] text-white border-0 shadow-none'
                  : 'filter-silver-border bg-transparent border border-[rgba(192,192,192,0.22)] text-slate-400 hover:text-white'
              }`}
            >
              Rare
            </button>
          </div>

          {/* Sort Selector */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 min-h-[40px] rounded-xl bg-white/[0.05] hover:bg-white/[0.08] text-xs text-zinc-300 focus:outline-none transition-all cursor-pointer shadow-inner border-0"
          >
            <option value="newest" className="bg-zinc-900 text-white">Latest Added</option>
            <option value="price-desc" className="bg-zinc-900 text-white">Price: High to Low</option>
            <option value="price-asc" className="bg-zinc-900 text-white">Price: Low to High</option>
            <option value="title" className="bg-zinc-900 text-white">Title (A-Z)</option>
          </select>

          {/* Play All Button */}
          {filteredNFTs.length > 0 && (
            <button
              onClick={handlePlayAll}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#00A3FF] hover:bg-[#24B8FF] active:scale-95 text-white font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-none transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Play All</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. Responsive Grid of Purchased Music NFTs with D3 Hover Previews */}
      {filteredNFTs.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredNFTs.map((nft) => {
            const isPlayingThisNFT =
              isPlaying && (currentTrack?.id === nft.id || currentTrack?.songId === nft.trackId);

            return (
              <MusicNftCard
                key={nft.id}
                nft={nft}
                isCurrentlyPlayingGlobal={isPlayingThisNFT}
                onHoverNft={setHoveredNft}
              />
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="py-10 px-4 bg-transparent text-center flex flex-col items-center justify-center space-y-4 shadow-none border-0">
          <div className="w-16 h-16 rounded-2xl bg-[#00A3FF]/15 flex items-center justify-center text-[#00A3FF]">
            <Disc className="w-8 h-8" />
          </div>
          <div className="space-y-1 max-w-md">
            <h4 className="text-base font-black text-white uppercase tracking-wider">
              {searchQuery ? 'No Matching Music NFTs' : 'No Purchased Music NFTs Yet'}
            </h4>
            <p className="text-xs text-zinc-400">
              {searchQuery
                ? 'Try adjusting your search terms or filter tags to discover other collectible tracks.'
                : `${userName} hasn't collected any music NFTs on TON yet. Explore new drops to build your on-chain discography.`}
            </p>
          </div>
          <button
            onClick={() => navigate('/marketplace')}
            className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#00A3FF] hover:bg-[#24B8FF] active:scale-95 text-white font-bold text-xs uppercase tracking-wider transition-all cursor-pointer"
          >
            Explore Music Marketplace
          </button>
        </div>
      )}
    </div>
  );
};

export default MusicNftGallery;
