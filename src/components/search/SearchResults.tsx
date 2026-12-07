import React from 'react';
import { Music, User, Disc, ListMusic, Gem, BadgeCheck, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Track, Artist, Album, Playlist, NFTItem, UserProfile } from '@/types';
import { getPlaceholderImage } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { EmptyState, SuggestedQueryOption } from './EmptyState';
import { SearchResultsSkeleton } from './Skeletons';
import { MusicCard } from '@/components/common/MusicCard';
import { VerifiedBadge } from '@/components/VerifiedBadge';

interface SearchResultsProps {
  query: string;
  activeFilter: string;
  results: {
    tracks: Track[];
    artists: Artist[];
    albums: Album[];
    playlists: Playlist[];
    nfts: NFTItem[];
    users: UserProfile[];
  };
  onPlayTrack: (track: Track) => void;
  followedUserIds: string[];
  onToggleFollow: (id: string) => void;
  onClearQuery?: () => void;
  onResetFilter?: () => void;
  onSelectSuggestion?: (query: string) => void;
  suggestedQueries?: SuggestedQueryOption[];
  suggestedTracks?: Track[];
  isLoading?: boolean;
}

export const SearchResults: React.FC<SearchResultsProps> = ({
  query,
  activeFilter,
  results,
  onPlayTrack,
  followedUserIds,
  onToggleFollow,
  onClearQuery,
  onResetFilter,
  onSelectSuggestion,
  suggestedQueries,
  suggestedTracks,
  isLoading = false
}) => {
  const navigate = useNavigate();

  if (isLoading) {
    return <SearchResultsSkeleton activeFilter={activeFilter} />;
  }

  const renderSectionHeader = (title: string, icon: React.ReactNode) => (
    <div className="flex items-center gap-2 pb-1 mb-2.5">
      {icon}
      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">{title}</h3>
    </div>
  );

  const totalMatches =
    results.tracks.length +
    results.artists.length +
    results.albums.length +
    results.playlists.length +
    results.nfts.length;

  const hasAnyResults = totalMatches > 0;

  const hasVisibleResults =
    activeFilter === 'all'
      ? hasAnyResults
      : activeFilter === 'tracks'
        ? results.tracks.length > 0
        : activeFilter === 'artists'
          ? results.artists.length > 0
          : activeFilter === 'albums'
            ? results.albums.length > 0
            : activeFilter === 'playlists'
              ? results.playlists.length > 0
              : activeFilter === 'nfts'
                ? results.nfts.length > 0
                : hasAnyResults;

  if (!hasVisibleResults) {
    return (
      <EmptyState
        variant="no-results"
        query={query}
        activeFilter={activeFilter}
        hasOtherFilterMatches={activeFilter !== 'all' && hasAnyResults}
        otherMatchCount={totalMatches}
        onResetFilter={onResetFilter}
        onClearQuery={onClearQuery}
        onSelectSuggestion={onSelectSuggestion}
        suggestedQueries={suggestedQueries}
        suggestedTracks={suggestedTracks}
        onPlayTrack={onPlayTrack}
        onNavigateNFTs={() => navigate('/marketplace')}
        onNavigateArtists={onClearQuery}
      />
    );
  }

  const showArtists = activeFilter === 'all' || activeFilter === 'artists';
  const showAlbums = activeFilter === 'all' || activeFilter === 'albums';
  const showPlaylists = activeFilter === 'all' || activeFilter === 'playlists';
  const showNFTs = activeFilter === 'all' || activeFilter === 'nfts';

  // Determine Spotify-style "Top Result"
  const topResult = results.tracks[0] || results.artists[0];
  const isTopResultTrack = results.tracks.length > 0;

  return (
    <div className="space-y-6 sm:space-y-8 pb-20 px-3 sm:px-1">
      {/* Top Result + Top Songs */}
      {activeFilter === 'all' && topResult && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
          
          {/* Top Result (Free-floating directly on dark background) */}
          <div className="lg:col-span-5 space-y-2">
            {renderSectionHeader('Top Result', <BadgeCheck className="w-4 h-4 text-[#00B4D8]" />)}
            
            <div
              onClick={() => {
                if (isTopResultTrack) {
                  onPlayTrack(results.tracks[0]);
                } else {
                  navigate(`/artist/${results.artists[0].uid}`);
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  if (isTopResultTrack) onPlayTrack(results.tracks[0]);
                  else navigate(`/artist/${results.artists[0].uid}`);
                }
              }}
              className="relative py-2 px-0 rounded-[2px] bg-transparent border-0 shadow-none cursor-pointer group flex items-center gap-4 select-none"
            >
              <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-[2px] overflow-hidden shrink-0 bg-[#0B1424]/40 border border-white/10 group-hover:border-white/20 transition-colors">
                <img
                  src={
                    isTopResultTrack
                      ? (results.tracks[0].coverUrl || getPlaceholderImage(results.tracks[0].title))
                      : (results.artists[0].avatarUrl || getPlaceholderImage(results.artists[0].name))
                  }
                  alt="Top Result"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute bottom-2 right-2 w-9 h-9 rounded-full bg-[#00A3FF] text-white flex items-center justify-center pl-0.5 opacity-95 group-hover:scale-105 transition-transform shadow-none">
                  <Play className="w-4 h-4 fill-current" />
                </div>
              </div>

              <div className="space-y-1 min-w-0 flex-1">
                <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight line-clamp-1 group-hover:text-[#38BDF8] transition-colors">
                  {isTopResultTrack ? results.tracks[0].title : results.artists[0].name}
                </h3>
                
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <span className="font-semibold uppercase tracking-wider text-[10px] text-[#00A3FF]">
                    {isTopResultTrack ? 'Song' : 'Artist'}
                  </span>
                  <span className="text-zinc-600">·</span>
                  <p className="truncate">
                    {isTopResultTrack ? results.tracks[0].artist : (results.artists[0].genre || 'Featured Artist')}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Top 4 Songs right next to Top Result */}
          {results.tracks.length > 0 && (
            <div className="lg:col-span-7 space-y-2.5">
              {renderSectionHeader('Songs', <Music className="w-4 h-4 text-emerald-400" />)}
              
              <div className="space-y-1">
                {results.tracks.slice(0, 4).map((track, idx) => (
                  <div
                    key={`top-song-${track.id}`}
                    onClick={() => onPlayTrack(track)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onPlayTrack(track);
                      }
                    }}
                    className="py-1.5 px-1 rounded-[2px] bg-transparent border-0 shadow-none flex items-center justify-between cursor-pointer group transition-colors select-none"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <span className="text-xs font-bold text-zinc-500 w-4 text-center shrink-0">
                        {idx + 1}
                      </span>
                      
                      <div className="relative w-11 h-11 rounded-[2px] overflow-hidden shrink-0 bg-zinc-900 border border-white/10 group-hover:border-white/20 transition-colors">
                        <img
                          src={track.coverUrl || getPlaceholderImage(track.title)}
                          alt={track.title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                          <Play className="w-4 h-4 text-white fill-current" />
                        </div>
                      </div>

                      <div className="truncate">
                        <h4 className="text-xs font-semibold text-white tracking-wide truncate group-hover:text-[#38BDF8] transition-colors">
                          {track.title}
                        </h4>
                        <p 
                          className="text-[11px] text-zinc-400 truncate mt-0.5 hover:text-white transition-colors cursor-pointer"
                          onClick={(e) => {
                            e.stopPropagation();
                            const targetId = track.artistId || track.artist.toLowerCase().replace(/\s+/g, '-');
                            navigate(`/artist/${targetId}`);
                          }}
                        >
                          {track.artist}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 pr-1">
                      <span className="text-[11px] font-mono text-zinc-500 tabular-nums">
                        {Math.floor(track.duration / 60)}:{String(track.duration % 60).padStart(2, '0')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tracks Full List (when filter is 'tracks') */}
      {activeFilter === 'tracks' && results.tracks.length > 0 && (
        <div className="space-y-2.5">
          {renderSectionHeader('Songs', <Music className="w-4 h-4 text-emerald-400" />)}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {results.tracks.map((track) => (
              <MusicCard
                key={`search-track-full-${track.id}`}
                id={track.id}
                title={track.title}
                artist={track.artist}
                artistVerified={Boolean((track as any).artistVerified || (track as any).verified)}
                imageUrl={track.coverUrl || getPlaceholderImage(track.title)}
                type="track"
                layout="row"
                onPlay={() => onPlayTrack(track)}
                onClick={() => onPlayTrack(track)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Artists Match (Free-floating circular portrait cards) */}
      {showArtists && results.artists.length > 0 && (activeFilter === 'artists' || results.artists.length > 1) && (
        <div className="space-y-2.5">
          {renderSectionHeader('Artists', <User className="w-4 h-4 text-cyan-400" />)}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 sm:gap-4">
            {results.artists.map((artist) => (
              <div
                key={`search-artist-${artist.uid}`}
                onClick={() => navigate(`/artist/${artist.uid}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    navigate(`/artist/${artist.uid}`);
                  }
                }}
                className="bg-transparent border-0 p-0 shadow-none text-center flex flex-col items-center space-y-2 cursor-pointer group select-none"
              >
                <div className="relative h-24 w-24 sm:h-28 sm:w-28 rounded-full overflow-hidden bg-zinc-900 border border-white/10 group-hover:border-white/20 transition-colors">
                  <img
                    src={artist.avatarUrl || getPlaceholderImage(artist.name)}
                    alt={artist.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="w-full truncate space-y-0.5 px-1">
                  <div className="flex items-center justify-center gap-1 min-w-0">
                    <h4 className="text-xs font-semibold text-white group-hover:text-[#38BDF8] transition-colors truncate">
                      {artist.name}
                    </h4>
                    <VerifiedBadge user={artist} size="sm" />
                  </div>
                  <p className="text-[11px] text-zinc-400 capitalize truncate">
                    {artist.genre || 'Artist'}
                  </p>
                </div>

                <Button
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFollow(artist.uid);
                  }}
                  className="text-[10px] font-semibold bg-white/10 text-white hover:bg-white/20 rounded-[2px] h-7 px-3 border-0 shadow-none"
                >
                  {followedUserIds.includes(artist.uid) ? 'Following' : 'Follow'}
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Albums Match */}
      {showAlbums && results.albums.length > 0 && (
        <div className="space-y-2.5">
          {renderSectionHeader('Albums', <Disc className="w-4 h-4 text-pink-400" />)}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {results.albums.map((album) => (
              <MusicCard
                key={`search-album-${album.id}`}
                id={album.id}
                title={album.title}
                artist={album.artist}
                imageUrl={album.coverUrl || getPlaceholderImage(album.title)}
                type="album"
                layout="grid"
                onClick={() => navigate(`/album/${album.id}`)}
              />
            ))}
          </div>
        </div>
      )}

      {/* Playlists Match */}
      {showPlaylists && results.playlists.length > 0 && (
        <div className="space-y-2.5">
          {renderSectionHeader('Playlists', <ListMusic className="w-4 h-4 text-amber-400" />)}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {results.playlists.map((playlist) => (
              <MusicCard
                key={`search-playlist-${playlist.id}`}
                id={playlist.id}
                title={playlist.title}
                artist={`by ${playlist.creator}`}
                imageUrl={playlist.coverUrl || getPlaceholderImage(playlist.title)}
                type="playlist"
                layout="grid"
                onClick={() => navigate(`/playlist/${playlist.id}`)}
              />
            ))}
          </div>
        </div>
      )}

      {/* NFTs Grid */}
      {showNFTs && results.nfts.length > 0 && (
        <div className="space-y-2.5">
          {renderSectionHeader('Music Collectibles & NFTs', <Gem className="w-4 h-4 text-purple-400" />)}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {results.nfts.map((nft) => (
              <MusicCard
                key={`search-nft-${nft.id}`}
                id={nft.id}
                title={nft.title}
                artist={nft.creator}
                imageUrl={nft.imageUrl || nft.coverUrl || getPlaceholderImage(nft.title)}
                price={nft.price}
                type="nft"
                layout="grid"
                onClick={() => navigate(`/nft/${nft.id}`)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

