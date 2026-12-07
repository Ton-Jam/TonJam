import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ArrowLeft, 
  QrCode, 
  Settings, 
  Sparkles,
  User,
  Image as ImageIcon,
  Link as LinkIcon,
  Sun,
  Moon,
  LogOut,
  Copy,
  Check,
  Clock,
  ListMusic,
  Gem,
  Heart,
  ChevronRight,
  LayoutDashboard,
  MoreVertical
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAudio } from '@/contexts/AudioContext';
import { useNFT } from '@/contexts/NFTContext';
import { getPlaceholderImage } from '@/lib/utils';
import { ArtistVerificationBadge } from '@/components/ArtistVerificationBadge';
import { ProfileData } from '@/components/profile/ProfileTypes';
import { PageContainer } from '@/components/layout/PageContainer';
import { PageHeader } from '@/components/layout/PageHeader';
import { BottomSheet } from '@/components/layout/BottomSheet';
import { useToast } from '@/components/layout/ToastProvider';
import { ProfileQRCodeModal } from '@/components/profile/ProfileQRCodeModal';
import { CreatorTools } from './artist/CreatorTools';
import { DashboardButton } from './artist/DashboardButton';

interface ProfileScreenContentProps {
  forceArtistDashboard?: boolean;
  visitorId?: string;
}

const ProfileScreenContent: React.FC<ProfileScreenContentProps> = ({
  forceArtistDashboard = false,
  visitorId
}) => {
  const navigate = useNavigate();
  const toast = useToast();
  const { 
    userProfile: currentUserProfile, 
    artists, 
    setHeaderTitle,
    recentlyPlayed,
    likedTrackIds,
    playlists: userPlaylists
  } = useAudio();
  const { nfts: contextNfts } = useNFT();
  const isOwnProfile = !visitorId;
  
  const getValidStatus = (status?: string): 'none' | 'verified' | 'pending' | 'rejected' => {
    if (status === 'verified' || status === 'pending' || status === 'rejected') return status;
    return 'none';
  };

  const [profile, setProfile] = useState<ProfileData>(() => {
    if (isOwnProfile && currentUserProfile) {
      return {
        uid: currentUserProfile.uid,
        name: currentUserProfile.name || 'TONJAM User',
        username: currentUserProfile.username || 'tonjam_user',
        avatar: currentUserProfile.avatar || getPlaceholderImage(`user-${currentUserProfile.uid}`),
        bannerUrl: currentUserProfile.bannerUrl || '',
        bio: currentUserProfile.bio || '',
        memberSince: currentUserProfile.createdAt ? new Date(currentUserProfile.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long' }) : '',
        walletAddress: currentUserProfile.walletAddress || '',
        isSpotifyVerified: Boolean(currentUserProfile.isSpotifyVerified),
        isArtistVerified: Boolean(currentUserProfile.isVerifiedArtist || currentUserProfile.isVerified),
        verificationStatus: getValidStatus(currentUserProfile.verificationStatus),
        followers: currentUserProfile.followers || 0,
        following: currentUserProfile.following || 0,
        monthlyListeners: currentUserProfile.monthlyListeners || 0,
        totalStreams: currentUserProfile.totalStreams || 0,
        nftsOwned: currentUserProfile.ownedNftIds?.length || 0,
        nftsSold: currentUserProfile.nftsSold || 0,
        playlistsCount: currentUserProfile.createdPlaylistIds?.length || 0,
        tjPoints: currentUserProfile.tjBalance || 0,
      } as ProfileData;
    }
    
    if (visitorId) {
      const foundArtist = artists.find(a => a.uid === visitorId);
      if (foundArtist) {
        return {
          uid: foundArtist.uid,
          name: foundArtist.name,
          username: foundArtist.username || foundArtist.name.toLowerCase().replace(/\s+/g, ''),
          avatar: foundArtist.avatarUrl || getPlaceholderImage(`user-${foundArtist.uid}`),
          bannerUrl: foundArtist.bannerUrl || foundArtist.bannerImageUrl || '',
          bio: foundArtist.bio || '',
          memberSince: '',
          walletAddress: foundArtist.walletAddress || '',
          isSpotifyVerified: Boolean(foundArtist.isSpotifyVerified),
          isArtistVerified: Boolean(foundArtist.isVerifiedArtist || foundArtist.verified),
          verificationStatus: 'verified',
          followers: foundArtist.followers || 0,
          following: 0,
          monthlyListeners: foundArtist.monthlyListeners || 0,
          totalStreams: foundArtist.totalStreams || 0,
          nftsOwned: 0,
          nftsSold: 0,
          playlistsCount: 0,
          tjPoints: 0,
        } as ProfileData;
      }
    }
    
    return {
      uid: '',
      name: 'TONJAM User',
      username: 'tonjam_user',
      avatar: getPlaceholderImage('user-default'),
      bannerUrl: '',
      bio: '',
      memberSince: '',
      walletAddress: '',
      isSpotifyVerified: false,
      isArtistVerified: false,
      verificationStatus: 'none',
      followers: 0,
      following: 0,
      monthlyListeners: 0,
      totalStreams: 0,
      nftsOwned: 0,
      nftsSold: 0,
      playlistsCount: 0,
      tjPoints: 0,
    };
  });
  
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showQRCode, setShowQRCode] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [isCreatorDashboardMode, setIsCreatorDashboardMode] = useState<boolean>(forceArtistDashboard);

  useEffect(() => {
    if (isOwnProfile && currentUserProfile) {
      setProfile((prev) => ({
        ...prev,
        uid: currentUserProfile.uid,
        name: currentUserProfile.name || prev.name,
        username: currentUserProfile.username || prev.username,
        avatar: currentUserProfile.avatar || prev.avatar || getPlaceholderImage(`user-${currentUserProfile.uid}`),
        bio: currentUserProfile.bio !== undefined ? currentUserProfile.bio : prev.bio,
        followers: currentUserProfile.followers ?? prev.followers ?? 0,
        following: currentUserProfile.following ?? prev.following ?? 0,
        monthlyListeners: currentUserProfile.monthlyListeners ?? prev.monthlyListeners ?? 0,
        totalStreams: currentUserProfile.totalStreams ?? prev.totalStreams ?? 0,
        isArtistVerified: Boolean(currentUserProfile.isVerifiedArtist || currentUserProfile.isVerified),
        verificationStatus: getValidStatus(currentUserProfile.verificationStatus)
      }));
    }
  }, [isOwnProfile, currentUserProfile, forceArtistDashboard]);

  // Set header title
  useEffect(() => {
    if (profile.name) {
      setHeaderTitle(profile.name);
    }
    return () => {
      setHeaderTitle('');
    };
  }, [profile.name, setHeaderTitle]);

  const handleCopyProfileLink = () => {
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://tonjam.app';
    const profileUrl = `${baseUrl}/user/${profile.username || profile.uid}`;
    navigator.clipboard.writeText(profileUrl);
    setCopiedLink(true);
    toast.success('Link Copied', 'Profile link saved to clipboard.');
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const recentCount = recentlyPlayed?.length || 0;
  const playlistCount = userPlaylists?.length || profile.playlistsCount || 0;
  const nftsCount = contextNfts?.length || profile.nftsOwned || 0;
  const likedCount = likedTrackIds?.length || 0;

  return (
    <PageContainer animate={true} hasPlayerSpacing={true} className="text-white min-h-screen relative pb-28">
      <PageHeader
        title="Profile"
        showBack={false}
        rightContent={
          isOwnProfile ? (
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="p-2 -mr-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer border-none outline-none"
              aria-label="Profile options"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowQRCode(true)}
              className="p-2 -mr-2 text-slate-200 hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer border-none outline-none"
              aria-label="Share QR code"
            >
              <QrCode className="w-5 h-5" />
            </button>
          )
        }
      />

      {/* 2. PROFILE HERO DETAILS (Centered per ASCII Specification) */}
      <div className="flex flex-col items-center text-center px-4 pt-2 pb-6">
        {/* [PROFILE PHOTO] */}
        <div className="relative mb-3 group">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-transparent border border-white/10 shadow-none">
            <img 
              src={profile.avatar || getPlaceholderImage(`user-${profile.uid}`)} 
              alt={profile.name} 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          {isOwnProfile && (
            <button
              type="button"
              onClick={() => navigate('/edit-profile')}
              className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-full text-xs font-semibold text-white cursor-pointer"
              aria-label="Change profile photo"
            >
              Change
            </button>
          )}
        </div>

        {/* Krupy (Display Name) */}
        <div className="flex items-center justify-center gap-1.5 mb-0.5">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            {profile.name}
          </h1>
          <ArtistVerificationBadge 
            isVerified={Boolean(profile.isArtistVerified || profile.isSpotifyVerified)}
            artistName={profile.name}
            size="sm"
          />
        </div>

        {/* @krupy (Username Handle) */}
        <p className="text-xs sm:text-sm font-normal text-zinc-400 mb-4">
          @{profile.username}
        </p>

        {/* Followers & Following */}
        <div className="flex items-center justify-center gap-6 text-sm mb-5">
          <button
            type="button"
            onClick={() => navigate('/followers-following')}
            className="text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <span className="font-bold text-white mr-1.5">{profile.followers}</span>
            <span className="text-zinc-400">Followers</span>
          </button>
          <span className="text-zinc-600">•</span>
          <button
            type="button"
            onClick={() => navigate('/followers-following')}
            className="text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <span className="font-bold text-white mr-1.5">{profile.following}</span>
            <span className="text-zinc-400">Following</span>
          </button>
        </div>

        {/* Edit Profile Button */}
        {isOwnProfile ? (
          <button
            type="button"
            onClick={() => navigate('/edit-profile')}
            className="min-h-[44px] px-6 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] active:scale-95 text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer border-0 shadow-none"
          >
            Edit Profile
          </button>
        ) : (
          <button
            type="button"
            onClick={() => toast.info('Followed', `You are now following ${profile.name}`)}
            className="min-h-[44px] px-6 py-2 rounded-full bg-[#00A3FF] hover:bg-[#24B8FF] active:scale-95 text-white text-xs sm:text-sm font-semibold transition-all cursor-pointer"
          >
            Follow
          </button>
        )}
      </div>

      {/* Creator Dashboard toggle if artist verified */}
      {profile.isArtistVerified && (
        <div className="w-full px-2 mb-4">
          <DashboardButton 
            isDashboardActive={isCreatorDashboardMode} 
            onToggle={() => setIsCreatorDashboardMode(!isCreatorDashboardMode)} 
          />
        </div>
      )}

      {/* 3. CORE MUSIC LIST SECTIONS (Matching ASCII structure) */}
      <div className="w-full px-2 pt-2">
        {isCreatorDashboardMode && profile.isArtistVerified ? (
          <CreatorTools profile={profile} />
        ) : (
          <div className="divide-y-0 space-y-1">
            {/* Recently Played */}
            <div
              onClick={() => navigate('/library/recently-played')}
              className="group flex items-center justify-between py-3 px-1 rounded-[4px] bg-transparent hover:bg-white/[0.03] border-0 shadow-none transition-colors cursor-pointer select-none"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/library/recently-played');
                }
              }}
              aria-label="Go to Recently Played"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-transparent flex items-center justify-center shrink-0 text-[#00A3FF]">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white group-hover:text-[#00A3FF] transition-colors">
                    Recently Played
                  </p>
                  {recentCount > 0 && (
                    <p className="text-xs text-zinc-400">{recentCount} tracks</p>
                  )}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
            </div>

            {/* My Playlists */}
            <div
              onClick={() => navigate('/library')}
              className="group flex items-center justify-between py-3 px-1 rounded-[4px] bg-transparent hover:bg-white/[0.03] border-0 shadow-none transition-colors cursor-pointer select-none"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/library');
                }
              }}
              aria-label="Go to My Playlists"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-transparent flex items-center justify-center shrink-0 text-[#00A3FF]">
                  <ListMusic className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white group-hover:text-[#00A3FF] transition-colors">
                    My Playlists
                  </p>
                  {playlistCount > 0 && (
                    <p className="text-xs text-zinc-400">{playlistCount} playlists</p>
                  )}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
            </div>

            {/* My NFTs */}
            <div
              onClick={() => navigate('/library/my-nfts')}
              className="group flex items-center justify-between py-3 px-1 rounded-[4px] bg-transparent hover:bg-white/[0.03] border-0 shadow-none transition-colors cursor-pointer select-none"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/library/my-nfts');
                }
              }}
              aria-label="Go to My NFTs"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-transparent flex items-center justify-center shrink-0 text-[#00A3FF]">
                  <Gem className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white group-hover:text-[#00A3FF] transition-colors">
                    My NFTs
                  </p>
                  {nftsCount > 0 && (
                    <p className="text-xs text-zinc-400">{nftsCount} collectibles</p>
                  )}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
            </div>

            {/* Liked / Saved */}
            <div
              onClick={() => navigate('/favorite-tracks')}
              className="group flex items-center justify-between py-3 px-1 rounded-[4px] bg-transparent hover:bg-white/[0.03] border-0 shadow-none transition-colors cursor-pointer select-none"
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  navigate('/favorite-tracks');
                }
              }}
              aria-label="Go to Liked and Saved tracks"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-transparent flex items-center justify-center shrink-0 text-[#E02424]">
                  <Heart className="w-5 h-5 fill-current" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white group-hover:text-[#E02424] transition-colors">
                    Liked / Saved
                  </p>
                  {likedCount > 0 && (
                    <p className="text-xs text-zinc-400">{likedCount} favorite tracks</p>
                  )}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors shrink-0" />
            </div>
          </div>
        )}
      </div>

      {/* Settings Bottom Sheet */}
      <BottomSheet
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        title="Profile Options"
      >
        <div className="space-y-1 py-1">
          <button
            type="button"
            onClick={() => { navigate('/edit-profile'); setShowSettings(false); }}
            className="w-full min-h-[44px] flex items-center gap-4 px-4 py-3 hover:bg-zinc-800/70 active:bg-zinc-800 rounded-xl transition-colors text-left text-sm font-semibold cursor-pointer text-white"
          >
            <User className="w-5 h-5 text-[#00A3FF]" />
            <span>Edit Profile</span>
          </button>

          <button
            type="button"
            onClick={() => { handleCopyProfileLink(); setShowSettings(false); }}
            className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 hover:bg-zinc-800/70 active:bg-zinc-800 rounded-xl transition-colors text-left text-sm font-semibold cursor-pointer text-white"
          >
            <div className="flex items-center gap-4">
              <LinkIcon className="w-5 h-5 text-zinc-400" />
              <span>Copy Profile Link</span>
            </div>
            {copiedLink ? (
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Copy className="w-4 h-4 text-zinc-500 shrink-0" />
            )}
          </button>

          <button
            type="button"
            onClick={() => { setShowQRCode(true); setShowSettings(false); }}
            className="w-full min-h-[44px] flex items-center gap-4 px-4 py-3 hover:bg-zinc-800/70 active:bg-zinc-800 rounded-xl transition-colors text-left text-sm font-semibold cursor-pointer text-white"
          >
            <QrCode className="w-5 h-5 text-[#00A3FF]" />
            <span>Show QR Code</span>
          </button>

          <div className="my-2" />

          <button
            type="button"
            onClick={() => { toast.success('Logged Out', 'Successfully disconnected wallet'); setShowSettings(false); }}
            className="w-full min-h-[44px] flex items-center gap-4 px-4 py-3 hover:bg-red-500/10 active:bg-red-500/20 text-red-400 rounded-xl transition-colors text-left text-sm font-bold cursor-pointer"
          >
            <LogOut className="w-5 h-5" />
            <span>Log Out</span>
          </button>
        </div>
      </BottomSheet>

      {/* QR Code Modal */}
      <ProfileQRCodeModal 
        isOpen={showQRCode}
        onClose={() => setShowQRCode(false)}
        profile={{
          name: profile.name,
          username: profile.username,
          avatar: profile.avatar,
          role: profile.isArtistVerified ? 'Artist' : 'TonJam User',
          bio: profile.bio,
          isVerified: Boolean(profile.isArtistVerified || profile.isSpotifyVerified),
          uid: profile.uid
        }}
      />
    </PageContainer>
  );
};

export const ProfilePage: React.FC<ProfileScreenContentProps> = (props) => {
  return <ProfileScreenContent {...props} />;
};

export default ProfilePage;
