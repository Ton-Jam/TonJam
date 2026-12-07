import React, { useState } from 'react';
import { Play, SlidersHorizontal, Search } from 'lucide-react';
import { Playlist } from '@/types';
import { useAudio } from '@/contexts/AudioContext';

interface PlaylistTabProps {
  onSelectPlaylist: (playlistId: string) => void;
  playlists?: (Playlist | any)[];
}

export const PlaylistTab: React.FC<PlaylistTabProps> = ({ onSelectPlaylist, playlists }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const { playlists: contextPlaylists } = useAudio();

  const sourcePlaylists = playlists !== undefined ? playlists : contextPlaylists;

  const displayList = (sourcePlaylists || []).map(pl => ({
    id: pl.id,
    title: pl.title || pl.name || 'Playlist',
    creator: pl.creator || pl.author || pl.ownerName || 'Curator',
    trackCount: pl.trackCount || pl.trackIds?.length || pl.tracks?.length || 0,
    coverUrl: pl.coverUrl || pl.imageUrl || '',
    duration: pl.duration || `${pl.trackCount || pl.trackIds?.length || 0} tracks`
  }));

  const filteredPlaylists = displayList.filter(pl =>
    pl.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    pl.creator.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4 text-white font-sans pb-8">
      {/* Search Header */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search playlists..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white/[0.05] focus:bg-white/[0.08] rounded-full pl-10 pr-4 py-2.5 text-xs font-medium outline-none transition-all placeholder:text-slate-500"
          />
        </div>
        <button className="p-2.5 filter-silver-border bg-transparent border border-[rgba(192,192,192,0.22)] rounded-full hover:bg-white/[0.06] transition-all cursor-pointer">
          <SlidersHorizontal className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      {/* Grid of Playlists */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {filteredPlaylists.length > 0 ? (
          filteredPlaylists.map((pl) => (
            <div
              key={pl.id}
              onClick={() => onSelectPlaylist(pl.id)}
              className="bg-transparent hover:bg-white/[0.02] border-0 shadow-none rounded-[4px] p-1 overflow-hidden group transition-all cursor-pointer flex flex-col h-full"
            >
              <div className="aspect-square w-full bg-transparent border border-white/10 group-hover:border-white/20 rounded-[4px] overflow-hidden relative">
                {pl.coverUrl && (
                  <img src={pl.coverUrl} alt={pl.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                )}
                <button className="absolute bottom-3 right-3 p-2 bg-[#0052FF] text-white rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-all cursor-pointer hover:scale-105 active:scale-95 shadow-lg shadow-[#0052FF]/20">
                  <Play className="w-4 h-4 fill-current text-white" />
                </button>
              </div>
              
              <div className="p-3.5 flex-1 flex flex-col justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-200 truncate group-hover:text-white">
                    {pl.title}
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">by {pl.creator}</p>
                </div>
                <div className="mt-3 text-[11px] font-mono text-slate-500 flex items-center justify-between">
                  <span>{pl.trackCount} tracks</span>
                  <span>{pl.duration}</span>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="col-span-full text-center py-12 bg-transparent border-0 shadow-none p-6 text-slate-400 text-sm font-semibold uppercase tracking-wider">
            No playlists found.
          </div>
        )}
      </div>
    </div>
  );
};
