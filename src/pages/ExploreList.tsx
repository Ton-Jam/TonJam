import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  X,
  LayoutGrid,
  List,
  ArrowUpDown,
  ChevronRight,
  UserPlus,
  UserCheck,
  Music,
} from 'lucide-react';
import { collection, getDocs, query, limit } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '@/lib/firebase';
import { useAudio } from '@/contexts/AudioContext';
import { useNFT } from '@/contexts/NFTContext';
import { PageLayout } from '@/components/layout/PageLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import MusicCard from '@/components/common/MusicCard';
import ArtistCard from '@/components/ArtistCard';
import PlaylistCard from '@/components/PlaylistCard';
import { CollectionCard } from '@/components/cards/CollectionCard';
import VerifiedBadge from '@/components/VerifiedBadge';
import NoResultsState from '@/components/NoResultsState';
import { useInfiniteScroll } from '@/hooks/useInfiniteScroll';
import { getPlaceholderImage } from '@/lib/utils';
import { APP_LOGO } from '@/constants';

type SortMode = 'default' | 'popular' | 'newest' | 'az';
type ViewMode = 'grid' | 'list';
const EMPTY_ARRAY: any[] = [];

const ExploreList: React.FC = () => {
  const { type = 'tracks' } = useParams<{ type: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    userTracks = EMPTY_ARRAY,
    userNFTs = EMPTY_ARRAY,
    artists = EMPTY_ARRAY,
    allPlaylists = EMPTY_ARRAY,
    playlists = EMPTY_ARRAY,
    collections = EMPTY_ARRAY,
    recentlyPlayed = EMPTY_ARRAY,
    likedTrackIds = EMPTY_ARRAY,
    followedUserIds = EMPTY_ARRAY,
    toggleFollowUser,
    userProfile,
    getTrendingTracks,
    getRecommendations,
    allTracks = EMPTY_ARRAY,
    allNFTs = EMPTY_ARRAY,
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
  } = useAudio();
  const { nfts: contextNFTs = EMPTY_ARRAY } = useNFT();

  const getTrendingRef = useRef(getTrendingTracks);
  getTrendingRef.current = getTrendingTracks;
  const getRecommendationsRef = useRef(getRecommendations);
  getRecommendationsRef.current = getRecommendations;

  const queryParams = new URLSearchParams(location.search);
  const defaultTitleMap: Record<string, string> = {
    tracks: 'All Tracks',
    nfts: 'Music NFTs',
    artists: 'Artists',
    playlists: 'Playlists',
    collections: 'Collections',
    users: 'Community',
  };
  const title = queryParams.get('title') || defaultTitleMap[type] || 'Explore';
  const filter = queryParams.get('filter');
  const initialGenre = queryParams.get('genre') || 'All';
  const initialSearch = queryParams.get('search') || '';

  const [search, setSearch] = useState(initialSearch);
  const [selectedGenre, setSelectedGenre] = useState(initialGenre);
  const [sortBy, setSortBy] = useState<SortMode>('default');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);

  useEffect(() => {
    setSelectedGenre(initialGenre);
  }, [initialGenre]);

  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  const mergedNFTs = useMemo(() => {
    return Array.from(
      new Map(
        [...userNFTs, ...allNFTs, ...contextNFTs]
          .filter(Boolean)
          .map((n: any) => [n.id, n])
      ).values()
    );
  }, [userNFTs, allNFTs, contextNFTs]);

  const mergedPlaylists = useMemo(() => {
    const source = allPlaylists.length > 0 ? allPlaylists : playlists;
    return Array.from(new Map(source.filter(Boolean).map((p: any) => [p.id, p])).values());
  }, [allPlaylists, playlists]);

  /* Initial dataset resolution */
  useEffect(() => {
    let active = true;
    setVisibleCount(24);

    if (type === 'users') {
      setLoading(true);
      getDocs(query(collection(db, 'users'), limit(60)))
        .then((snap) => {
          if (!active) return;
          setItems(snap.docs.map((d) => ({ uid: d.id, ...d.data() })));
        })
        .catch((err) => handleFirestoreError(err, OperationType.LIST, 'users'))
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    let initialData: any[] = [];
    const dedupedTracks = Array.from(
      new Map([...userTracks, ...allTracks].filter(Boolean).map((t) => [t.id, t])).values()
    );

    if (type === 'tracks') {
      if (filter === 'recent' || filter === 'history') {
        initialData = recentlyPlayed.length > 0 ? recentlyPlayed : dedupedTracks.slice(0, 20);
      } else if (filter === 'favorites') {
        initialData = dedupedTracks.filter((t) => likedTrackIds.includes(t.id));
      } else if (filter === 'trending') {
        const trending = getTrendingRef.current?.() || EMPTY_ARRAY;
        initialData = trending.length > 0 ? trending : dedupedTracks;
      } else if (filter === 'new') {
        initialData = [...dedupedTracks].sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
      } else if (filter === 'my_tracks') {
        initialData = userTracks;
      } else if (filter === 'recommended') {
        const rec = getRecommendationsRef.current?.()?.recommendedTracks || EMPTY_ARRAY;
        initialData = rec.length > 0 ? rec : dedupedTracks;
      } else if (filter) {
        const lowerFilter = filter.toLowerCase();
        const artistMatches = dedupedTracks.filter(
          (t) =>
            (t.artist || '').toLowerCase().includes(lowerFilter) ||
            (t.genre || '').toLowerCase().includes(lowerFilter)
        );
        initialData = artistMatches.length > 0 ? artistMatches : dedupedTracks;
      } else {
        initialData = dedupedTracks;
      }
    } else if (type === 'artists') {
      if (filter === 'followed') {
        initialData = artists.filter((a) => followedUserIds.includes(a.uid));
      } else if (filter === 'friends') {
        initialData = artists.filter((a) => userProfile?.friends?.includes(a.uid));
      } else if (filter === 'recommended') {
        const unfollowed = artists.filter((a) => !followedUserIds.includes(a.uid));
        initialData = unfollowed.length > 0 ? unfollowed : artists;
      } else if (filter === 'rising') {
        initialData = [...artists].sort((a, b) => (b.followers || 0) - (a.followers || 0));
      } else if (filter === 'verified') {
        initialData = artists.filter((a) => a.verified || (a as any).isVerifiedArtist);
      } else {
        initialData = artists;
      }
    } else if (type === 'nfts') {
      if (filter === 'owned' || filter === 'my_nfts') {
        initialData = mergedNFTs.filter(
          (n) =>
            n.owner === userProfile?.walletAddress ||
            n.owner === userProfile?.name ||
            n.ownerId === userProfile?.uid
        );
      } else if (filter === 'top_nfts') {
        initialData = [...mergedNFTs].sort(
          (a, b) => parseFloat(String(b.price || 0)) - parseFloat(String(a.price || 0))
        );
      } else if (filter === 'new_nfts') {
        initialData = [...mergedNFTs].sort(
          (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
        );
      } else if (filter === 'trending_nfts') {
        initialData = [...mergedNFTs].sort(
          (a, b) => (b.offers?.length || 0) - (a.offers?.length || 0)
        );
      } else if (filter === 'recommended') {
        const recNfts = getRecommendationsRef.current?.()?.recommendedNFTs || EMPTY_ARRAY;
        initialData = recNfts.length > 0 ? recNfts : mergedNFTs;
      } else {
        initialData = mergedNFTs;
      }
    } else if (type === 'playlists') {
      if (filter === 'curated') {
        initialData = mergedPlaylists.filter((p) => (p as any).isCurated || !p.isPrivate);
      } else if (filter === 'my_playlists') {
        initialData = mergedPlaylists.filter(
          (p) =>
            p.creator === userProfile?.name ||
            (p as any).creatorId === userProfile?.uid ||
            p.creator === 'You'
        );
      } else {
        initialData = mergedPlaylists;
      }
    } else if (type === 'collections') {
      initialData = collections.map((c) => ({
        ...c,
        itemCount: c.nftIds?.length || (c as any).trackIds?.length || (c as any).itemCount || 0,
        coverUrl: c.coverUrl || getPlaceholderImage(`collection-${c.id}`),
      }));
    }

    setItems(initialData);
    setLoading(false);
    return () => {
      active = false;
    };
  }, [
    type,
    filter,
    userTracks,
    artists,
    recentlyPlayed,
    likedTrackIds,
    followedUserIds,
    userProfile,
    mergedPlaylists,
    mergedNFTs,
    collections,
    allTracks,
  ]);

  // Extract available genres dynamically when viewing tracks, nfts, or artists
  const availableGenres = useMemo(() => {
    if (type !== 'tracks' && type !== 'nfts' && type !== 'artists') return EMPTY_ARRAY;
    const genreSet = new Set<string>();
    items.forEach((item) => {
      const g = typeof item?.genre === 'string' ? item.genre.trim() : '';
      if (g) genreSet.add(g);
    });
    if (genreSet.size === 0) return EMPTY_ARRAY;
    return ['All', ...Array.from(genreSet).slice(0, 10)];
  }, [items, type]);

  const filteredAndSortedItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const g = selectedGenre.trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (g && g !== 'all') {
        const itemGenre = String(item?.genre || '').toLowerCase();
        const itemMood = String(item?.mood || '').toLowerCase();
        if (!itemGenre.includes(g) && !itemMood.includes(g)) {
          return false;
        }
      }

      if (!q) return true;
      const haystack = [
        item?.title,
        item?.name,
        item?.artist,
        item?.artistName,
        item?.creator,
        item?.username,
        item?.genre,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    if (sortBy === 'default') return filtered;

    return [...filtered].sort((a, b) => {
      if (sortBy === 'az') {
        const nameA = String(a?.title || a?.name || '').toLowerCase();
        const nameB = String(b?.title || b?.name || '').toLowerCase();
        return nameA.localeCompare(nameB);
      }
      if (sortBy === 'newest') {
        return new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime();
      }
      if (sortBy === 'popular') {
        const scoreA = Number(a?.playCount ?? a?.followers ?? a?.trackCount ?? a?.itemCount ?? 0);
        const scoreB = Number(b?.playCount ?? b?.followers ?? b?.trackCount ?? b?.itemCount ?? 0);
        return scoreB - scoreA;
      }
      return 0;
    });
  }, [items, search, selectedGenre, sortBy]);

  const visibleItems = useMemo(
    () => filteredAndSortedItems.slice(0, visibleCount),
    [filteredAndSortedItems, visibleCount]
  );

  const loadMore = () => {
    if (loading || visibleCount >= filteredAndSortedItems.length) return;
    setVisibleCount((prev) => prev + 24);
  };

  const sentinelRef = useInfiniteScroll(loadMore);

  const handlePlayTrackItem = (track: any) => {
    if (currentTrack?.id === track.id) {
      togglePlay();
    } else {
      playTrack(track);
    }
  };

  const handlePlayNFTItem = (nft: any) => {
    const matchedTrack = allTracks.find((t: any) => t.id === nft.trackId || t.id === nft.id);
    const trackToPlay = matchedTrack || {
      id: nft.trackId || nft.id,
      songId: nft.trackId || nft.id,
      title: nft.title,
      artist: nft.artist || nft.creator || 'Independent Artist',
      coverUrl: nft.imageUrl || nft.coverUrl || '',
      audioUrl: nft.audioUrl || nft.audioIpfsUrl || '',
      isNFT: true,
      price: nft.price,
    };
    if (currentTrack?.id === trackToPlay.id) {
      togglePlay();
    } else {
      playTrack(trackToPlay as any);
    }
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedGenre('All');
    setSortBy('default');
  };

  const supportsListToggle = type === 'tracks' || type === 'nfts' || type === 'playlists';

  return (
    <PageLayout
      animate={true}
      maxWidth="full"
      noPadding={true}
      className="bg-transparent text-white select-none"
      containerClassName="w-full"
      topSpacing="none"
      bottomSpacing="player"
    >
      {/* Unified Transparent Global Header */}
      <PageHeader
        title={title}
        showBack={true}
        transparent={true}
        rightContent={
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#94A3B8] tabular-nums hidden sm:inline">
              {filteredAndSortedItems.length} {filteredAndSortedItems.length === 1 ? 'item' : 'items'}
            </span>
            {supportsListToggle && (
              <div className="flex items-center gap-1 p-0.5 bg-[#0B172E] rounded-full">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Grid view"
                  aria-pressed={viewMode === 'grid'}
                  className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full transition-colors cursor-pointer border-0 ${
                    viewMode === 'grid'
                      ? 'bg-[#00A3FF] text-white'
                      : 'text-[#94A3B8] hover:text-white bg-transparent'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  aria-label="List view"
                  aria-pressed={viewMode === 'list'}
                  className={`min-h-[34px] min-w-[34px] flex items-center justify-center rounded-full transition-colors cursor-pointer border-0 ${
                    viewMode === 'list'
                      ? 'bg-[#00A3FF] text-white'
                      : 'text-[#94A3B8] hover:text-white bg-transparent'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        }
      />

      <div className="px-3 sm:px-6 space-y-4 pb-8">
        {/* Global Search + Sort Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${title.toLowerCase()}...`}
              aria-label={`Search ${title}`}
              className="w-full min-h-[42px] bg-[#0B172E] focus:bg-[#102242] pl-10 pr-9 py-2 rounded-full text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none border-0 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full text-[#94A3B8] hover:text-white bg-transparent border-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="text-[11px] text-[#94A3B8] flex items-center gap-1 pr-1 shrink-0">
              <ArrowUpDown className="w-3 h-3" />
              <span>Sort</span>
            </span>
            {(
              [
                { id: 'default', label: 'Featured' },
                { id: 'popular', label: 'Popular' },
                { id: 'newest', label: 'Newest' },
                { id: 'az', label: 'A–Z' },
              ] as { id: SortMode; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSortBy(opt.id)}
                aria-pressed={sortBy === opt.id}
                className={`h-8 px-3 rounded-full text-xs font-semibold transition-colors cursor-pointer border-0 whitespace-nowrap shrink-0 ${
                  sortBy === opt.id
                    ? 'bg-[#00A3FF] text-white'
                    : 'bg-[#0B172E] text-[#94A3B8] hover:bg-[#102242] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Genre Filter Strip */}
        {availableGenres.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {availableGenres.map((genre) => {
              const isSelected = selectedGenre.toLowerCase() === genre.toLowerCase();
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenre(genre)}
                  aria-pressed={isSelected}
                  className={`h-7 min-h-[28px] px-3 rounded-full text-[11px] font-semibold transition-colors cursor-pointer border-0 whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-[#00A3FF] text-white'
                      : 'bg-[#0B172E] text-[#94A3B8] hover:bg-[#102242] hover:text-white'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        )}

        {/* Responsive Borderless Content Grid / List */}
        {visibleItems.length > 0 && (
          <div
            className={
              viewMode === 'list' && supportsListToggle
                ? 'grid grid-cols-1 md:grid-cols-2 gap-2.5'
                : type === 'artists' || type === 'users'
                  ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 sm:gap-4 justify-items-center'
                  : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5 sm:gap-3.5'
            }
          >
            {visibleItems.map((item, idx) => {
              const key = `${item.uid || item.id || idx}-${idx}`;

              if (type === 'tracks') {
                const isThisPlaying = currentTrack?.id === item.id && isPlaying;
                return (
                  <MusicCard
                    key={key}
                    id={item.id}
                    title={item.title || 'Untitled Track'}
                    artist={item.artist || item.artistName || 'Artist'}
                    artistVerified={Boolean(item.artistVerified)}
                    imageUrl={item.coverUrl || getPlaceholderImage(`track-${item.id}`)}
                    type="track"
                    isPlaying={isThisPlaying}
                    layout={viewMode === 'list' ? 'row' : 'grid'}
                    onPlay={() => handlePlayTrackItem(item)}
                    onClick={() => handlePlayTrackItem(item)}
                  />
                );
              }

              if (type === 'nfts') {
                const targetTrackId = item.trackId || item.id;
                const isThisPlaying =
                  (currentTrack?.id === targetTrackId || currentTrack?.id === item.id) &&
                  isPlaying;
                return (
                  <MusicCard
                    key={key}
                    id={item.id}
                    title={item.title || 'Music NFT'}
                    artist={item.artist || item.creator || 'Independent Artist'}
                    artistVerified={Boolean(item.artistVerified)}
                    imageUrl={item.imageUrl || item.coverUrl || getPlaceholderImage(`nft-${item.id}`)}
                    price={item.price !== undefined ? item.price : '1.0'}
                    currency="GRAM"
                    type="nft"
                    edition={item.edition || 'NFT'}
                    isPlaying={isThisPlaying}
                    layout={viewMode === 'list' ? 'row' : 'grid'}
                    onPlay={() => handlePlayNFTItem(item)}
                    onClick={() => handlePlayNFTItem(item)}
                    onAction={() => navigate(`/nft/${item.id}`)}
                    actionLabel="Buy"
                  />
                );
              }

              if (type === 'artists') {
                return <ArtistCard key={key} artist={item} variant="default" className="w-full" />;
              }

              if (type === 'playlists') {
                if (viewMode === 'list') {
                  return (
                    <div
                      key={key}
                      role="button"
                      tabIndex={0}
                      onClick={() => navigate(`/playlist/${item.id}`)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/playlist/${item.id}`);
                        }
                      }}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#0B172E]/85 hover:bg-[#102242] transition-colors cursor-pointer border-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg overflow-hidden bg-[#060D1C] shrink-0 flex items-center justify-center">
                          {item.coverUrl ? (
                            <img
                              src={item.coverUrl}
                              alt={item.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Music className="w-5 h-5 text-[#94A3B8]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-white truncate">{item.title}</p>
                          <p className="text-[11px] text-[#94A3B8] truncate mt-0.5 tabular-nums">
                            {item.creator || 'TonJam'}
                            <span aria-hidden="true"> · </span>
                            <span>{item.trackCount || item.trackIds?.length || 0} tracks</span>
                          </p>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    </div>
                  );
                }

                return (
                  <PlaylistCard
                    key={key}
                    playlist={item}
                    variant="default"
                    className="w-full"
                    onClick={() => navigate(`/playlist/${item.id}`)}
                  />
                );
              }

              if (type === 'collections') {
                return (
                  <CollectionCard
                    key={key}
                    id={item.id}
                    name={item.name}
                    itemCount={item.itemCount || 0}
                    coverUrl={item.coverUrl || getPlaceholderImage(`collection-${item.id}`)}
                    className="w-full"
                  />
                );
              }

              // type === 'users'
              const isOwn = item.uid === userProfile?.uid;
              const isFollowing = followedUserIds.includes(item.uid);
              const avatar = item.avatarUrl || item.avatar || getPlaceholderImage(`user-${item.uid}`);
              const isVerifiedUser = Boolean(item.verified || item.isVerified || item.isVerifiedArtist);

              return (
                <div
                  key={key}
                  role="button"
                  tabIndex={0}
                  onClick={() =>
                    navigate(
                      isOwn ? '/profile' : isVerifiedUser ? `/artist/${item.uid}` : `/user/${item.uid}`
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      navigate(
                        isOwn ? '/profile' : isVerifiedUser ? `/artist/${item.uid}` : `/user/${item.uid}`
                      );
                    }
                  }}
                  className="w-full p-3.5 rounded-2xl bg-[#0B172E]/85 hover:bg-[#102242] transition-colors flex flex-col items-center text-center gap-2.5 cursor-pointer border-0"
                >
                  <div className="w-16 h-16 rounded-full overflow-hidden bg-[#060D1C] shrink-0">
                    <img
                      src={avatar}
                      alt={item.name || 'Member'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).src = getPlaceholderImage(`user-${item.uid}`);
                      }}
                    />
                  </div>
                  <div className="w-full min-w-0 space-y-0.5">
                    <div className="flex items-center justify-center gap-1">
                      <p className="text-xs font-bold text-white truncate">{item.name || 'Listener'}</p>
                      {isVerifiedUser && <VerifiedBadge isVerified={true} size="sm" className="shrink-0" />}
                    </div>
                    <p className="text-[11px] text-[#94A3B8] truncate tabular-nums">
                      {item.genre || (item.followers ? `${item.followers} followers` : 'Collector')}
                    </p>
                  </div>
                  {!isOwn && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFollowUser(item.uid);
                      }}
                      className={`w-full min-h-[34px] px-3 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer border-0 ${
                        isFollowing
                          ? 'bg-[#102242] text-slate-200 hover:bg-[#152B52]'
                          : 'bg-[#00A3FF] hover:bg-[#24B8FF] text-white'
                      }`}
                    >
                      {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                      <span>{isFollowing ? 'Following' : 'Follow'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Sentinel for infinite scroll */}
        <div ref={sentinelRef} className="h-6" />

        {/* Subtle Loading State */}
        {loading && (
          <div className="py-6 flex items-center justify-center">
            <img
              src={APP_LOGO}
              className="w-8 h-8 object-contain animate-[spin_3s_linear_infinite] opacity-50"
              alt="Loading..."
            />
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredAndSortedItems.length === 0 && (
          <div className="pt-4 pb-12">
            <NoResultsState
              query={search || (selectedGenre !== 'All' ? selectedGenre : undefined)}
              onReset={handleResetFilters}
            />
          </div>
        )}
      </div>
    </PageLayout>
  );
};

export default ExploreList;