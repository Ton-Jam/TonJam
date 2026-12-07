import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronUp, ChevronDown, UserPlus, UserCheck } from 'lucide-react';
import { UserProfile } from '@/types';
import { getPlaceholderImage } from '@/lib/utils';
import { useAudio } from '@/contexts/AudioContext';
import VerifiedArtistBadge from '@/components/common/VerifiedArtistBadge';

interface ChartArtistCardProps {
  artist: UserProfile;
  rank: number;
}

const ChartArtistCard: React.FC<ChartArtistCardProps> = ({ artist, rank }) => {
  const navigate = useNavigate();
  const { followedUserIds = [], toggleFollowUser } = useAudio();
  const trend = (artist as any).trend as number | undefined;
  const isUp = typeof trend === 'number' ? trend >= 0 : true;
  const trendValue = typeof trend === 'number' ? Math.abs(trend) : null;

  const isFollowing = followedUserIds.includes(artist.uid);

  const handleFollowClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFollowUser(artist.uid);
  };

  return (
    <div
      onClick={() => navigate(`/artist/${artist.uid}`)}
      className="flex items-center gap-2 p-2 rounded-sm border-0 hover:bg-muted/50 transition-all cursor-pointer group w-full"
    >
      {/* Rank */}
      <div className="w-6 text-center flex-shrink-0">
        <span className={`text-xl font-bold tracking-tighter font-mono ${rank <= 3 ? 'text-primary' : 'text-muted-foreground/10'}`}>
          {rank.toString().padStart(2, '0')}
        </span>
      </div>

      {/* Image */}
      <div className="relative w-14 h-14 rounded-full overflow-hidden flex-shrink-0 border border-white/10 group-hover:border-white/20 transition-colors">
        <img
          src={artist.avatar || getPlaceholderImage(`artist-${artist.uid}`)}
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700 opacity-80 group-hover:opacity-100"
          alt={artist.name}
        />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h4 className="text-[10px] font-bold text-foreground uppercase tracking-[0.05em] truncate group-hover:text-primary transition-colors flex items-center gap-1">
          <span>{artist.name}</span>
          <VerifiedArtistBadge 
            artistName={artist.name}
            artistId={artist.uid}
            isVerified={artist.isVerifiedArtist || (artist as any).isVerified || (artist as any).verified}
            size="xs"
          />
        </h4>
        <div className="flex items-center gap-2 mt-2 min-w-0">
          <p className="text-[9px] font-bold text-muted-foreground/30 uppercase tracking-widest truncate">
            {(artist.followers || 0).toLocaleString()} Followers
          </p>
        </div>
      </div>

      {/* Follow Button */}
      <button
        onClick={handleFollowClick}
        className={`pill px-2.5 py-1 rounded-full text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all flex-shrink-0 border-0 ${
          isFollowing
            ? 'bg-blue-500/20 text-blue-400'
            : 'bg-white/10 hover:bg-white hover:text-black text-white'
        }`}
      >
        {isFollowing ? (
          <>
            <UserCheck className="w-2.5 h-2.5" />
            <span>Following</span>
          </>
        ) : (
          <>
            <UserPlus className="w-2.5 h-2.5" />
            <span>Follow</span>
          </>
        )}
      </button>

      {/* Trend */}
      {trendValue !== null && (
        <div className="text-right flex-shrink-0 ml-1">
          <div className={`flex items-center justify-end gap-1 text-[10px] font-bold uppercase tracking-widest font-mono ${isUp ? 'text-emerald-400' : 'text-red-400'}`}>
            {isUp ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            <span>{isUp ? '+' : '-'}{trendValue}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ChartArtistCard;
