import React, { useState, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Disc,
  Music,
  Play,
  Pause,
  Share2,
  Check,
  Copy,
  BadgeCheck,
  Search,
  AlertCircle,
  ShieldCheck,
  ExternalLink,
  RefreshCw,
  Cpu,
} from 'lucide-react';
import { TonJamBackArrow } from '@/components/icons/TonJamBackArrow';
import { PageHeader } from '@/components/layout/PageHeader';
import { useAudio } from '@/contexts/AudioContext';
import { useNFT } from '@/contexts/NFTContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/layout/ToastProvider';
import { NFTItem, Track } from '@/types';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { TON_LOGO } from '@/constants';
import { ACTIVE_TON_CONFIG, getActiveTonNetwork, getTonConfig } from '@/lib/tonConfig';

export interface DetailedCollection {
  id: string;
  artistId?: string;
  name: string;
  description?: string;
  coverUrl: string;
  bannerUrl?: string;
  nftIds?: string[];
  createdAt?: string;
  volume: string;
  floorPrice: string;
  ownersCount: number;
  totalSupply: number;
  creatorName: string;
  verified: boolean;
  contractAddress: string;
  royaltyFee: string;
  items: NFTItem[];
}

export const CollectionDetails: React.FC = () => {
  const { collectionId, id } = useParams<{ collectionId?: string; id?: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { userProfile } = useAuth();
  const { currentTrack, isPlaying, playTrack, togglePlay } = useAudio();
  const { nfts: contextNFTs } = useNFT();

  const [isLoading, setIsLoading] = useState(true);
  const [firestoreCollection, setFirestoreCollection] = useState<DetailedCollection | null>(null);
  const [remoteItems, setRemoteItems] = useState<NFTItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [isInspectingContract, setIsInspectingContract] = useState(false);
  const [showInspector, setShowInspector] = useState(false);
  const [contractInspection, setContractInspection] = useState<{
    address: string;
    canonicalAddress?: string;
    network: string;
    chainId: number;
    standard: string;
    state: string;
    balanceTon?: number;
    nextItemIndex?: number | null;
    royaltyPercent?: number | null;
    codeHash?: string | null;
    tonscanUrl: string;
    inspectedAt?: string;
    error?: string;
  } | null>(null);

  const activeId = collectionId || id || '';

  useEffect(() => {
    let isMounted = true;
    const loadCollection = async () => {
      if (!activeId) {
        if (isMounted) setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const collRef = doc(db, 'collections', activeId);
        const collSnap = await getDoc(collRef);
        if (!collSnap.exists()) {
          if (isMounted) {
            setFirestoreCollection(null);
            setRemoteItems([]);
          }
          return;
        }

        const data = collSnap.data();
        const formatted: DetailedCollection = {
          id: collSnap.id,
          artistId: data.artistId || data.creatorId || '',
          name: data.name || 'Untitled Collection',
          description: data.description || '',
          coverUrl: data.coverUrl || data.imageUrl || '',
          bannerUrl: data.bannerUrl || data.coverUrl || data.imageUrl || '',
          nftIds: Array.isArray(data.nftIds) ? data.nftIds : [],
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate().toISOString() : (data.createdAt || ''),
          volume: String(data.volume || '0'),
          floorPrice: String(data.floorPrice || '0'),
          ownersCount: Number(data.ownersCount || data.owners || 0),
          totalSupply: Number(data.totalSupply || data.totalNFTs || data.itemCount || 0),
          creatorName: data.creatorName || data.creator || data.artistName || 'Artist',
          verified: Boolean(data.verified ?? data.creatorVerified ?? false),
          contractAddress: data.contractAddress || '',
          royaltyFee: data.royaltyFee ? String(data.royaltyFee) : '5.0%',
          items: [],
        };

        // Load NFTs referencing this collectionId from Firestore
        const nftsSnap = await getDocs(
          query(collection(db, 'nfts'), where('collectionId', '==', activeId))
        );
        const loadedItems: NFTItem[] = nftsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as any),
        }));

        if (isMounted) {
          setFirestoreCollection(formatted);
          setRemoteItems(loadedItems);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `collections/${activeId}`);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadCollection();
    return () => {
      isMounted = false;
    };
  }, [activeId]);

  const activeCollection = firestoreCollection;

  const collectionTracks = useMemo(() => {
    if (!activeCollection) return [];

    let items = [...remoteItems];

    const matchingContextNFTs = contextNFTs.filter(
      (nft) =>
        (nft as any).collectionId === activeCollection.id ||
        (nft as any).nftCollection?.toLowerCase() === activeCollection.name.toLowerCase() ||
        activeCollection.nftIds?.includes(nft.id)
    );

    matchingContextNFTs.forEach((cnft) => {
      if (!items.some((it) => it.id === cnft.id)) {
        items.push(cnft);
      }
    });

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          (it.artist && it.artist.toLowerCase().includes(q))
      );
    }

    return items;
  }, [activeCollection, remoteItems, contextNFTs, searchQuery]);

  const activeNetwork = getActiveTonNetwork();
  const activeConfig = getTonConfig(activeNetwork);

  const handleCopyAddress = (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetAddr = activeCollection?.contractAddress || activeConfig.collectionAddress;
    if (!targetAddr) return;
    navigator.clipboard.writeText(targetAddr);
    setCopied(true);
    toast.success('Contract address copied');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInspectContract = async (forceRefresh = false) => {
    const targetAddr = (activeCollection?.contractAddress || activeConfig.collectionAddress || '').trim();
    if (!targetAddr) return;

    if (showInspector && !forceRefresh && contractInspection?.address === targetAddr) {
      setShowInspector(false);
      return;
    }

    setShowInspector(true);
    setIsInspectingContract(true);
    try {
      const response = await fetch(`/api/ton/contract/${encodeURIComponent(targetAddr)}?network=${activeNetwork}`);
      const data = await response.json();
      if (!response.ok) {
        setContractInspection({
          address: targetAddr,
          network: activeNetwork,
          chainId: activeConfig.chainId,
          standard: 'TEP-62 / TEP-64',
          state: 'unavailable',
          tonscanUrl: data?.tonscanUrl || `${activeConfig.scanUrl}/address/${encodeURIComponent(targetAddr)}`,
          error: data?.error || 'Contract RPC probe unavailable',
        });
      } else {
        setContractInspection(data);
      }
    } catch {
      setContractInspection({
        address: targetAddr,
        network: activeNetwork,
        chainId: activeConfig.chainId,
        standard: 'TEP-62 / TEP-64',
        state: 'unavailable',
        tonscanUrl: `${activeConfig.scanUrl}/address/${encodeURIComponent(targetAddr)}`,
        error: `Network error querying ${activeConfig.network} (${activeConfig.chainId})`,
      });
    } finally {
      setIsInspectingContract(false);
    }
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeCollection) return;
    if (navigator.share) {
      navigator
        .share({
          title: activeCollection.name,
          text: activeCollection.description,
          url: window.location.href,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success('Collection link copied to clipboard');
    }
  };

  const handlePlayTrack = (item: NFTItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!item.audioUrl) {
      toast.info('Audio preview unavailable for this NFT');
      return;
    }

    const trackObj: Track = {
      id: item.id,
      songId: item.trackId || item.id,
      title: item.title,
      artist: item.artist || item.creator || activeCollection?.creatorName || 'Artist',
      artistId: activeCollection?.artistId || 'artist',
      coverUrl: item.imageUrl || item.coverUrl || activeCollection?.coverUrl || '',
      audioUrl: item.audioUrl,
      duration: 210,
      genre: 'Music NFT',
      isNFT: true,
      nftPrice: item.price,
      createdAt: Date.now(),
    };

    if (currentTrack?.id === item.id) {
      togglePlay();
    } else {
      playTrack(trackObj);
      toast.success(`Playing ${item.title}`);
    }
  };

  const handleNavigateToNFT = (nftId: string) => {
    navigate(`/nft/${nftId}`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#070B18] text-white p-4 sm:p-6 space-y-6 animate-pulse pb-32">
        <div className="h-12 w-full rounded-[10px] bg-slate-900/60" />
        <div className="h-48 sm:h-64 rounded-[10px] bg-slate-900/60" />
        <div className="h-8 w-48 rounded-[8px] bg-slate-900/60" />
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-[10px] bg-slate-900/40" />
          ))}
        </div>
      </div>
    );
  }

  if (!activeCollection) {
    return (
      <div className="min-h-screen bg-[#070B18] text-white pb-32 flex flex-col">
        <div
          style={{
            background: 'var(--tj-header-bg, transparent)',
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
          }}
          className="sticky top-0 z-30 bg-transparent backdrop-blur-none backdrop-filter-none px-4 sm:px-6 py-3 flex items-center justify-between border-none shadow-none"
        >
          <button
            type="button"
            onClick={() => navigate('/collections')}
            className="min-h-[44px] min-w-[44px] px-3 rounded-full bg-transparent hover:bg-white/10 active:scale-95 text-[#FFFFFF] flex items-center gap-1.5 text-xs font-bold transition-all border-none cursor-pointer"
            aria-label="Back"
          >
            <TonJamBackArrow size="sm" />
            <span>Collections</span>
          </button>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-slate-500" />
          <h2 className="text-lg font-black">Collection Not Found</h2>
          <p className="text-xs text-slate-400 max-w-sm">
            The collection you are looking for does not exist or may have been moved.
          </p>
          <button
            onClick={() => navigate('/collections')}
            className="px-6 py-2.5 bg-[#0052FF] hover:bg-[#1a66ff] text-white text-xs font-bold uppercase tracking-wider rounded-[10px] transition-all border-none cursor-pointer"
          >
            Browse Collections
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--tj-color-bg-primary,#091220)] text-white pb-32 overflow-x-clip selection:bg-blue-600/30">
      <PageHeader
        title={activeCollection.name}
        showBack={true}
        rightContent={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleInspectContract(false)}
              aria-label="Inspect Contract"
              className="min-h-[44px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 text-cyan-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all border-0 cursor-pointer"
            >
              <Cpu className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Inspect Contract</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share Collection"
              className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 text-slate-300 hover:text-white transition-all border-0 cursor-pointer flex items-center justify-center"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        }
      />

      <div className="relative w-full overflow-hidden bg-[#0A113A]">
        <div className="h-44 sm:h-60 md:h-72 w-full relative">
          {activeCollection.bannerUrl || activeCollection.coverUrl ? (
            <img
              src={activeCollection.bannerUrl || activeCollection.coverUrl}
              alt={activeCollection.name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0B112C] to-[#091220]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#091220] via-[#091220]/70 to-transparent" />
        </div>

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 -mt-16 sm:-mt-20 flex flex-col md:flex-row md:items-end justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[10px] overflow-hidden bg-slate-900 shadow-2xl shrink-0 flex items-center justify-center">
              {activeCollection.coverUrl ? (
                <img
                  src={activeCollection.coverUrl}
                  alt={activeCollection.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Disc className="w-10 h-10 text-slate-600" />
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-mono font-black uppercase tracking-wider text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-[4px]">
                  {activeConfig.network} ({activeConfig.chainId}) Collection
                </span>
                {activeCollection.verified && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-cyan-300 bg-cyan-500/10 px-2 py-0.5 rounded-[4px]">
                    <BadgeCheck className="w-3.5 h-3.5 fill-current text-cyan-300" />
                    Verified Creator
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white tracking-tight">
                {activeCollection.name}
              </h1>

              <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
                <span>
                  By <strong className="text-white">{activeCollection.creatorName}</strong>
                </span>
                <span>·</span>
                <span className="text-slate-400 font-mono tabular-nums">
                  {collectionTracks.length} Tracks
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-end">
            <button
              type="button"
              onClick={handleCopyAddress}
              className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-white/[0.06] hover:bg-white/[0.12] active:scale-95 text-slate-300 hover:text-white text-xs font-mono flex items-center gap-2 transition-all border-0 cursor-pointer"
              title="Copy Contract Address"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {(activeCollection.contractAddress || activeConfig.collectionAddress || 'Not Configured').slice(0, 8)}
                {(activeCollection.contractAddress || activeConfig.collectionAddress) ? `...${(activeCollection.contractAddress || activeConfig.collectionAddress).slice(-4)}` : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleInspectContract(true)}
              className="min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#00B4D8]/15 hover:bg-[#00B4D8]/25 text-[#00B4D8] text-xs font-bold flex items-center gap-2 transition-all border-0 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{showInspector ? 'Refresh Contract' : 'Inspect On-Chain'}</span>
            </button>
          </div>
        </div>

        {showInspector && (
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
            <div className="p-4 sm:p-5 rounded-[var(--tj-radius-lg,10px)] bg-[var(--tj-color-surface-default,#0D1628)]/95 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-[#00B4D8]/15 text-[#00B4D8] flex items-center justify-center">
                    <Cpu className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {activeConfig.network} ({activeConfig.chainId}) Collection Contract
                    </h3>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {contractInspection?.standard || 'TEP-62 / TEP-64'} · Live TonCenter Inspection
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleInspectContract(true)}
                    disabled={isInspectingContract}
                    className="min-h-[44px] px-3 rounded-lg bg-[#111F36] hover:bg-[#132B49] text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer border-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isInspectingContract ? 'animate-spin' : ''}`} />
                    <span>Sync RPC</span>
                  </button>
                  <a
                    href={contractInspection?.tonscanUrl || `${activeConfig.scanUrl}/address/${encodeURIComponent(activeCollection.contractAddress || activeConfig.collectionAddress)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-3 rounded-lg bg-[#00B4D8]/15 hover:bg-[#00B4D8]/25 text-[#00B4D8] text-xs font-bold flex items-center gap-1.5"
                  >
                    <span>TonScan ({activeNetwork === 'testnet' ? 'Testnet' : 'Mainnet'})</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {isInspectingContract ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 animate-pulse">
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} className="h-16 rounded-lg bg-[#111F36]" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 rounded-lg bg-[#111F36]">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">Contract Status</span>
                    <span className={`text-sm font-mono font-bold mt-1 block capitalize ${
                      contractInspection?.state === 'active' ? 'text-emerald-400' : 'text-amber-400'
                    }`}>
                      {contractInspection?.state || 'Unknown'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#111F36]">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">Contract Balance</span>
                    <span className="text-sm font-mono font-bold text-white tabular-nums mt-1 block">
                      {contractInspection?.balanceTon !== undefined ? `${contractInspection.balanceTon} GRAM` : '—'}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#111F36]">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">On-Chain Items</span>
                    <span className="text-sm font-mono font-bold text-cyan-300 tabular-nums mt-1 block">
                      {contractInspection?.nextItemIndex !== null && contractInspection?.nextItemIndex !== undefined
                        ? contractInspection.nextItemIndex
                        : collectionTracks.length}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg bg-[#111F36]">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">Creator Royalty</span>
                    <span className="text-sm font-mono font-bold text-purple-300 tabular-nums mt-1 block">
                      {contractInspection?.royaltyPercent !== null && contractInspection?.royaltyPercent !== undefined
                        ? `${contractInspection.royaltyPercent}%`
                        : activeCollection.royaltyFee}
                    </span>
                  </div>
                </div>
              )}

              {contractInspection?.error && (
                <p className="text-xs text-amber-300">
                  {contractInspection.error} — You can inspect directly on {activeConfig.network} TonScan.
                </p>
              )}
            </div>
          </div>
        )}

        {activeCollection.description && (
          <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {activeCollection.description}
            </p>
          </div>
        )}

        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="bg-[#0B112C] p-3 rounded-[10px] shadow-lg shadow-black/20">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              Floor Price
            </span>
            <p className="text-base sm:text-lg font-black font-mono tabular-nums text-cyan-400 flex items-center gap-1">
              <img src={TON_LOGO} className="w-3.5 h-3.5 inline" alt="TON" />
              {activeCollection.floorPrice}{' '}
              <span className="text-[10px] font-sans text-slate-400">GRAM</span>
            </p>
          </div>

          <div className="bg-[#0B112C] p-3 rounded-[10px] shadow-lg shadow-black/20">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              Total Volume
            </span>
            <p className="text-base sm:text-lg font-black font-mono tabular-nums text-white flex items-center gap-1">
              <img src={TON_LOGO} className="w-3.5 h-3.5 inline" alt="TON" />
              {activeCollection.volume}{' '}
              <span className="text-[10px] font-sans text-slate-400">GRAM</span>
            </p>
          </div>

          <div className="bg-[#0B112C] p-3 rounded-[10px] shadow-lg shadow-black/20">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              NFT Tracks
            </span>
            <p className="text-base sm:text-lg font-black font-mono tabular-nums text-white">
              {collectionTracks.length}{' '}
              <span className="text-[10px] font-normal text-slate-400">
                / {activeCollection.totalSupply || collectionTracks.length}
              </span>
            </p>
          </div>

          <div className="bg-[#0B112C] p-3 rounded-[10px] shadow-lg shadow-black/20">
            <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
              Owners
            </span>
            <p className="text-base sm:text-lg font-black font-mono tabular-nums text-purple-400">
              {activeCollection.ownersCount}
            </p>
          </div>
        </div>
      </div>

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black uppercase tracking-wider text-white flex items-center gap-2">
              <Music className="w-4 h-4 text-blue-400" />
              Collection NFT Tracks ({collectionTracks.length})
            </h2>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search tracks in collection..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[38px] bg-[#0B112C] text-xs text-white placeholder-slate-500 rounded-[8px] pl-9 pr-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 border-none"
            />
          </div>
        </div>

        <div className="space-y-2">
          {collectionTracks.map((item, idx) => {
            const isCurrentPlaying = currentTrack?.id === item.id && isPlaying;
            const isUserOwner =
              (userProfile?.walletAddress && item.owner === userProfile.walletAddress) ||
              (userProfile?.email && item.owner === userProfile.email);
            const formattedPrice = item.price || activeCollection.floorPrice || '0';

            return (
              <motion.div
                key={item.id}
                whileHover={{ scale: 1.005 }}
                onClick={() => handleNavigateToNFT(item.id)}
                className="group p-3 bg-[#0B112C] hover:bg-[#0E1638] rounded-[10px] flex items-center justify-between gap-3 cursor-pointer shadow-md shadow-black/20 transition-all border-none"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xs font-mono font-bold text-slate-500 w-5 text-center shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>

                  <div className="relative w-12 h-12 rounded-[8px] overflow-hidden shrink-0 bg-slate-900">
                    <img
                      src={item.imageUrl || item.coverUrl || activeCollection.coverUrl}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={(e) => handlePlayTrack(item, e)}
                      aria-label={isCurrentPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
                      className={`absolute inset-0 bg-black/50 flex items-center justify-center transition-opacity cursor-pointer border-none ${
                        isCurrentPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {isCurrentPlaying ? (
                        <Pause className="w-4 h-4 text-cyan-400 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 text-white fill-current ml-0.5" />
                      )}
                    </button>
                  </div>

                  <div className="min-w-0">
                    <h3 className="text-xs sm:text-sm font-black text-white truncate group-hover:text-blue-400 transition-colors">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 truncate mt-0.5 font-mono">
                      <span>{item.artist || activeCollection.creatorName}</span>
                      <span>•</span>
                      <span className="text-slate-500">{item.edition || `#${idx + 1}`}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right hidden sm:block">
                    <span className="text-xs font-mono font-black text-cyan-400 flex items-center gap-1">
                      <img src={TON_LOGO} className="w-3 h-3 object-contain inline" alt="TON" />
                      {formattedPrice}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleNavigateToNFT(item.id);
                    }}
                    aria-label={`Inspect ${item.title}`}
                    className={`min-h-[38px] px-4 py-1.5 rounded-[8px] text-xs font-black uppercase tracking-wider transition-all cursor-pointer border-none flex items-center justify-center select-none ${
                      isUserOwner
                        ? 'bg-white/[0.08] hover:bg-white/[0.12] text-slate-300'
                        : item.listingType === 'auction'
                        ? 'bg-purple-600 hover:bg-purple-500 text-white shadow-md shadow-purple-600/20'
                        : 'bg-[#0052FF] hover:bg-[#1a66ff] active:scale-95 text-white shadow-md shadow-blue-600/20'
                    }`}
                  >
                    {isUserOwner ? 'Owned' : item.listingType === 'auction' ? 'Bid' : 'Buy'}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>

        {collectionTracks.length === 0 && (
          <div className="py-16 text-center bg-[#0B112C] rounded-[10px] space-y-3">
            <Disc className="w-10 h-10 text-slate-500 mx-auto" />
            <h3 className="text-sm font-black text-white uppercase tracking-wider">
              No NFT Tracks Found
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              No NFT tracks in this collection yet.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CollectionDetails;
