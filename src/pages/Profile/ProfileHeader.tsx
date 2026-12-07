import React, { useState } from 'react';
import { BadgeCheck, Globe, Calendar, Music, ShieldCheck, Settings, Sparkles, Camera, LayoutDashboard, QrCode } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { TonJamBackArrow } from '@/components/icons/TonJamBackArrow';
import { ProfileData } from '../../components/profile/ProfileTypes';
import { ArtistVerificationBadge } from '../../components/ArtistVerificationBadge';
import { ProfileQRCodeModal } from '../../components/profile/ProfileQRCodeModal';
import { getPlaceholderImage } from '@/lib/utils';

interface ProfileHeaderProps {
  profile: ProfileData;
  onOpenSettings: () => void;
  onEditCover: () => void;
  onEditAvatar: () => void;
  isOwnProfile?: boolean;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  profile,
  onOpenSettings,
  onEditCover,
  onEditAvatar,
  isOwnProfile = true
}) => {
  const navigate = useNavigate();
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);

  return (
    <div className="relative w-full bg-[#09090b] text-white">
      {/* Cover Image Container */}
      <div className="relative w-full h-32 sm:h-40 md:h-48 overflow-hidden bg-zinc-950">
        <img 
          src={profile.coverPhoto || profile.bannerUrl || getPlaceholderImage('banner')} 
          alt="Profile cover" 
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
        {/* Flat darken overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-black/30 to-transparent" />
        
        {/* Top Floating Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center absolute top-4 left-4 p-2.5 bg-zinc-900/60 hover:bg-zinc-800/80 active:scale-95 text-[#FFFFFF] rounded-full transition-all cursor-pointer z-10"
          title="Back"
          aria-label="Go Back"
        >
          <TonJamBackArrow size="md" />
        </button>
        
        {/* Top Floating Settings, Dashboard & Share QR Buttons */}
        <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
          <button
            onClick={() => setIsQRModalOpen(true)}
            className="min-w-[44px] min-h-[44px] p-2.5 bg-zinc-900/75 hover:bg-zinc-800 active:scale-95 text-white rounded-full transition-all cursor-pointer flex items-center justify-center"
            title="Share Profile QR Code"
            aria-label="Share Profile QR Code"
          >
            <QrCode className="w-5 h-5 text-[#00A3FF]" />
          </button>
          {isOwnProfile && (
            <>
              {profile.isArtistVerified && (
                <button
                  onClick={() => navigate('/artist-dashboard')}
                  className="min-h-[44px] px-3.5 py-1.5 bg-[#00A3FF] hover:bg-[#24B8FF] active:scale-95 text-white text-xs font-bold uppercase tracking-wider rounded-full flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Artist Dashboard"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Dashboard</span>
                </button>
              )}
              <button
                onClick={onOpenSettings}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2.5 bg-zinc-900/75 hover:bg-zinc-800 active:scale-95 text-white rounded-full transition-all cursor-pointer"
                title="Profile Settings"
                aria-label="Settings"
              >
                <Settings className="w-5 h-5 text-zinc-300 hover:text-white" />
              </button>
            </>
          )}
        </div>
        
        {isOwnProfile && (
          <button
            onClick={onEditCover}
            className="min-h-[38px] absolute bottom-4 right-4 px-3 py-1.5 bg-zinc-900/80 hover:bg-zinc-800 text-xs font-semibold rounded-full tracking-wider uppercase transition-all cursor-pointer z-10 flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Change Cover</span>
          </button>
        )}
      </div>

      {/* Profile Details Container */}
      <div className="px-4 sm:px-6 relative pb-6">
        
        {/* Avatar Overlap */}
        <div className="relative -mt-12 sm:-mt-16 mb-4 flex items-end justify-between">
          <div className="relative group">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-zinc-900 shadow-none">
              <img 
                src={profile.avatar || getPlaceholderImage('artist')} 
                alt={profile.name} 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            {isOwnProfile && (
              <button
                onClick={onEditAvatar}
                className="absolute inset-0 flex items-center justify-center bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-full cursor-pointer"
              >
                <span className="text-xs font-bold text-white uppercase tracking-wider">Change</span>
              </button>
            )}
          </div>

          {/* Badges Column on Right */}
          <div className="flex flex-col items-end gap-1.5 pt-2">
            {profile.isSpotifyVerified && (
              <div 
                className="flex items-center gap-1.5 px-3 py-1 bg-emerald-950/40 text-emerald-400 rounded-full text-[10px] font-bold uppercase tracking-wider"
                title="Spotify Verified Artist"
              >
                <Music className="w-3.5 h-3.5 text-emerald-400" />
                <span>Spotify Verified</span>
              </div>
            )}
            {profile.isArtistVerified && (
              <div 
                className="flex items-center gap-1.5 px-3 py-1 bg-[#00A3FF]/15 text-[#00A3FF] rounded-full text-[10px] font-bold uppercase tracking-wider"
                title="Verified NFT Music Creator"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>NFT Creator</span>
              </div>
            )}
            {profile.isTonVerified && (
              <div 
                className="flex items-center gap-1.5 px-3 py-1 bg-blue-500/10 text-blue-400 rounded-full text-[10px] font-bold uppercase tracking-wider"
                title="TON Verified Address"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
                <span>TON Verified</span>
              </div>
            )}
          </div>
        </div>

        {/* Name and Handle */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="page-title">
              {profile.name}
            </h1>
            <ArtistVerificationBadge 
              isVerified={Boolean(profile.isArtistVerified || profile.isSpotifyVerified)}
              artistName={profile.name}
              size="md"
            />
          </div>
          
          <div className="text-xs sm:text-sm font-mono text-slate-400">
            @{profile.username}
          </div>
        </div>

        {/* Genre / Bio / Country Details */}
        <div className="mt-4 space-y-3 max-w-xl">
          {profile.genre && (
            <div className="inline-block px-2.5 py-0.5 bg-slate-800/60 rounded-md text-[10px] font-bold uppercase tracking-wider text-slate-300">
              {profile.genre}
            </div>
          )}

          {/* Biography */}
          {profile.bio && (
            <p className="text-sm text-slate-300 leading-relaxed font-sans line-clamp-3">
              {profile.bio}
            </p>
          )}

          {/* Location and Joined Date Row */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-medium">
            {profile.country && (
              <div className="flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                <span>{profile.country}</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>Joined {profile.memberSince}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Share QR Code Modal */}
      <ProfileQRCodeModal 
        isOpen={isQRModalOpen}
        onClose={() => setIsQRModalOpen(false)}
        profile={{
          name: profile.name,
          username: profile.username,
          avatar: profile.avatar,
          role: profile.isArtistVerified ? 'Artist' : profile.isSpotifyVerified ? 'Spotify Artist' : 'Fan / Listener',
          bio: profile.bio,
          isVerified: Boolean(profile.isArtistVerified || profile.isSpotifyVerified),
          uid: profile.uid
        }}
      />
    </div>
  );
};

export default ProfileHeader;
