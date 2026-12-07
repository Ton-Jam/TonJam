import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, UserCheck, Radio, Play, Disc, Gem, Library, Trophy } from 'lucide-react';
import { ProfileData } from './ProfileTypes';

interface ProfileStatsProps {
  profile: ProfileData;
}

export const ProfileStats: React.FC<ProfileStatsProps> = ({ profile }) => {
  const navigate = useNavigate();

  const statItems = [
    {
      id: 'followers',
      label: 'Followers',
      value: profile.followers.toLocaleString(),
      icon: <Users className="w-4 h-4 text-[#00A3FF]" />,
      path: '/followers'
    },
    {
      id: 'following',
      label: 'Following',
      value: profile.following.toLocaleString(),
      icon: <UserCheck className="w-4 h-4 text-zinc-400" />,
      path: '/following'
    },
    {
      id: 'listeners',
      label: 'Monthly Listeners',
      value: profile.monthlyListeners.toLocaleString(),
      icon: <Radio className="w-4 h-4 text-[#00A3FF]" />,
    },
    {
      id: 'streams',
      label: 'Total Streams',
      value: profile.totalStreams.toLocaleString(),
      icon: <Play className="w-4 h-4 text-[#00A3FF]" />,
    },
    {
      id: 'nfts-owned',
      label: 'NFTs Owned',
      value: profile.nftsOwned.toString(),
      icon: <Gem className="w-4 h-4 text-zinc-300" />,
      path: '/my-nfts'
    },
    {
      id: 'nfts-sold',
      label: 'NFTs Sold',
      value: profile.nftsSold.toString(),
      icon: <Disc className="w-4 h-4 text-[#00A3FF]" />,
      path: '/my-nfts'
    },
    {
      id: 'playlists',
      label: 'Playlists',
      value: profile.playlistsCount.toString(),
      icon: <Library className="w-4 h-4 text-zinc-400" />,
      path: '/library'
    },
    {
      id: 'tj-points',
      label: 'TJ Points',
      value: profile.tjPoints.toString(),
      icon: <Trophy className="w-4 h-4 text-amber-500" />,
      path: '/tasks'
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {statItems.map((stat) => (
        <div
          key={stat.id}
          onClick={() => stat.path && navigate(stat.path)}
          className={`bg-transparent rounded-[4px] py-2 px-1 border-0 shadow-none flex flex-col justify-between hover:bg-white/[0.03] transition-all duration-200 ${
            stat.path ? 'cursor-pointer' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 leading-none">
              {stat.label}
            </span>
            <div className="shrink-0 p-1 bg-transparent">
              {stat.icon}
            </div>
          </div>
          
          <div className="mt-1">
            <span className="text-lg sm:text-xl font-bold font-mono tracking-tight text-white tabular-nums">
              {stat.value}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};

export default ProfileStats;
