import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BadgeCheck, CheckCircle2, ShieldCheck, Twitter, Instagram, Disc, 
  Sparkles, ExternalLink, Loader2, RefreshCw, X, ShieldAlert, ArrowRight
} from 'lucide-react';
import { Artist } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { useAudio } from '@/contexts/AudioContext';
import { authFetch } from '@/lib/apiClient';
import { toast } from 'sonner';

export interface SocialAccountCheck {
  platform: 'twitter' | 'instagram' | 'spotify';
  name: string;
  handleOrUrl: string;
  isConnected: boolean;
  isValidFormat: boolean;
  isVerified: boolean;
  icon: React.ComponentType<{ className?: string }>;
  accentColor: string;
  badgeBg: string;
}

interface AutomatedArtistVerificationProps {
  artist: Artist;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
  variant?: 'badge' | 'compact' | 'pill';
  onVerificationUpdated?: (isVerified: boolean) => void;
}

export const AutomatedArtistVerification: React.FC<AutomatedArtistVerificationProps> = ({
  artist,
  size = 'md',
  showLabel = true,
  className = '',
  variant = 'badge',
  onVerificationUpdated
}) => {
  const { user } = useAuth();
  const { userProfile, setUserProfile } = useAudio();
  const [isOpen, setIsOpen] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [scanLogs, setScanLogs] = useState<string[]>([]);
  const [connectingProvider, setConnectingProvider] = useState<'spotify' | 'twitter' | 'instagram' | null>(null);
  const [isClaiming, setIsClaiming] = useState(false);
  const [oauthProofs, setOauthProofs] = useState<{ spotify?: string; twitter?: string; instagram?: string }>({});

  const isOwnProfile = Boolean(
    (user?.uid && artist?.uid && user.uid === artist.uid) ||
    (userProfile?.uid && artist?.uid && userProfile.uid === artist.uid)
  );

  // Listen for OAuth messages from popup
  useEffect(() => {
    const handleOAuthMessage = async (event: MessageEvent) => {
      const isAllowedOrigin = 
        event.origin === window.location.origin || 
        event.origin.endsWith('.run.app') || 
        event.origin.includes('localhost');

      if (!isAllowedOrigin) return;

      const { type, provider, oauthProof, handle } = event.data || {};
      if (type === 'OAUTH_AUTH_SUCCESS' || type === 'SPOTIFY_VERIFIED') {
        const prov = String(provider || '').toLowerCase();
        const currentUid = user?.uid || userProfile?.uid;
        if (!currentUid) return;

        const updatedSocials = {
          ...(userProfile?.socials || {}),
          ...(prov === 'spotify' || type === 'SPOTIFY_VERIFIED' ? { spotify: handle ? `https://open.spotify.com/artist/${handle}` : 'https://open.spotify.com/artist/verified' } : {}),
          ...(prov === 'twitter' || prov === 'x' ? { x: handle ? `https://x.com/${String(handle).replace(/^@/, '')}` : 'https://x.com/verified', twitter: handle ? `https://x.com/${String(handle).replace(/^@/, '')}` : 'https://x.com/verified' } : {}),
          ...(prov === 'instagram' ? { instagram: handle ? `https://instagram.com/${String(handle).replace(/^@/, '')}` : 'https://instagram.com/verified' } : {})
        };

        if (typeof oauthProof === 'string' && oauthProof) {
          if (prov === 'spotify' || type === 'SPOTIFY_VERIFIED') {
            setOauthProofs(prev => ({ ...prev, spotify: oauthProof }));
          } else if (prov === 'twitter' || prov === 'x') {
            setOauthProofs(prev => ({ ...prev, twitter: oauthProof }));
          } else if (prov === 'instagram') {
            setOauthProofs(prev => ({ ...prev, instagram: oauthProof }));
          }
        }

        if (setUserProfile && userProfile) {
          setUserProfile({
            ...userProfile,
            socials: updatedSocials,
          } as any);
        }
        toast.success(`${prov.toUpperCase()} connected via OAuth! Submit for admin review to activate your badge.`);
        setConnectingProvider(null);
      }
    };

    window.addEventListener('message', handleOAuthMessage);
    return () => window.removeEventListener('message', handleOAuthMessage);
  }, [user?.uid, userProfile, setUserProfile]);

  const handleOAuthConnect = async (provider: 'spotify' | 'twitter' | 'instagram') => {
    try {
      setConnectingProvider(provider);
      const res = await authFetch(`/api/auth/${provider}/url`);
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      if (!data.url) throw new Error('No auth URL returned');

      const width = 600;
      const height = 700;
      const left = window.innerWidth / 2 - width / 2;
      const top = window.innerHeight / 2 - height / 2;
      window.open(data.url, `${provider}_oauth_window`, `width=${width},height=${height},left=${left},top=${top},status=0,toolbar=0,menubar=0`);
    } catch (err: any) {
      console.error(err);
      toast.error(`Unable to connect ${provider}: ${err.message || 'Error'}`);
      setConnectingProvider(null);
    }
  };

  const handleSubmitVerification = async () => {
    const currentUid = user?.uid || userProfile?.uid;
    if (!currentUid) return;
    setIsClaiming(true);
    try {
      const res = await authFetch('/api/verification/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artistName: artist?.name || userProfile?.name || userProfile?.username || 'Artist',
          bio: userProfile?.bio || '',
          genre: userProfile?.genre || 'Electronic',
          socialLinks: {
            spotify: spotifyRaw,
            twitter: twitterRaw,
            instagram: instagramRaw,
          },
          oauthProofs,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to submit verification request');
      }
      if (setUserProfile && userProfile) {
        setUserProfile({
          ...userProfile,
          verificationStatus: 'pending',
        } as any);
      }
      if (onVerificationUpdated) onVerificationUpdated(false);
      toast.success('Verification request submitted for admin review.');
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Failed to submit verification request. Please try again.');
    } finally {
      setIsClaiming(false);
    }
  };

  // Extract raw social URLs/handles from artist profile or current user profile
  const twitterRaw = artist.socials?.x || (artist.socials as any)?.twitter || (isOwnProfile ? (userProfile?.socials?.x || (userProfile as any)?.twitter) : '') || '';
  const instagramRaw = artist.socials?.instagram || (isOwnProfile ? (userProfile?.socials?.instagram || (userProfile as any)?.instagram) : '') || '';
  const spotifyRaw = artist.socials?.spotify || (isOwnProfile ? (userProfile?.socials?.spotify || (userProfile as any)?.spotify) : '') || '';

  // Social account validation logic
  const socialChecks: SocialAccountCheck[] = useMemo(() => {
    // 1. Twitter / X check
    const hasTwitter = Boolean(twitterRaw && twitterRaw.trim().length > 0);
    const validTwitter = hasTwitter && (
      twitterRaw.includes('twitter.com/') || 
      twitterRaw.includes('x.com/') || 
      twitterRaw.startsWith('@') || 
      /^[a-zA-Z0-9_]{1,25}$/.test(twitterRaw.trim())
    );

    // 2. Instagram check
    const hasInstagram = Boolean(instagramRaw && instagramRaw.trim().length > 0);
    const validInstagram = hasInstagram && (
      instagramRaw.includes('instagram.com/') || 
      instagramRaw.startsWith('@') || 
      /^[a-zA-Z0-9_.-]{1,30}$/.test(instagramRaw.trim())
    );

    // 3. Spotify check
    const hasSpotify = Boolean(spotifyRaw && spotifyRaw.trim().length > 0);
    const validSpotify = hasSpotify && (
      spotifyRaw.includes('spotify.com') || 
      spotifyRaw.includes('spotify:artist:') || 
      spotifyRaw.length >= 10
    );

    // Persisted or explicit verification flags
    const isTwitterVerified = Boolean(
      (artist as any).isTwitterVerified || 
      (isOwnProfile && (userProfile as any)?.isTwitterVerified) || 
      (validTwitter && (artist.verified || artist.isVerifiedArtist))
    );

    const isInstagramVerified = Boolean(
      (artist as any).isInstagramVerified || 
      (isOwnProfile && (userProfile as any)?.isInstagramVerified) || 
      (validInstagram && (artist.verified || artist.isVerifiedArtist))
    );

    const isSpotifyVerified = Boolean(
      (artist as any).isSpotifyVerified || 
      (isOwnProfile && (userProfile as any)?.isSpotifyVerified) || 
      (validSpotify && (artist.verified || artist.isVerifiedArtist))
    );

    return [
      {
        platform: 'twitter',
        name: 'Twitter (X)',
        handleOrUrl: twitterRaw,
        isConnected: hasTwitter,
        isValidFormat: validTwitter,
        isVerified: isTwitterVerified || validTwitter,
        icon: Twitter,
        accentColor: 'text-sky-400',
        badgeBg: 'bg-sky-500/10'
      },
      {
        platform: 'instagram',
        name: 'Instagram',
        handleOrUrl: instagramRaw,
        isConnected: hasInstagram,
        isValidFormat: validInstagram,
        isVerified: isInstagramVerified || validInstagram,
        icon: Instagram,
        accentColor: 'text-pink-400',
        badgeBg: 'bg-pink-500/10'
      },
      {
        platform: 'spotify',
        name: 'Spotify',
        handleOrUrl: spotifyRaw,
        isConnected: hasSpotify,
        isValidFormat: validSpotify,
        isVerified: isSpotifyVerified || validSpotify,
        icon: Disc,
        accentColor: 'text-emerald-400',
        badgeBg: 'bg-emerald-500/10'
      }
    ];
  }, [twitterRaw, instagramRaw, spotifyRaw, artist, isOwnProfile, userProfile]);

  // Overall automated verification status calculation
  const connectedCount = socialChecks.filter(s => s.isConnected && s.isValidFormat).length;
  
  // Profile verification strictly from trusted backend records
  const isProfileVerified = useMemo(() => {
    return Boolean(
      artist.verified || 
      artist.isVerifiedArtist || 
      artist.verificationStatus === 'verified' ||
      (isOwnProfile && (userProfile?.verified || userProfile?.isVerifiedArtist || userProfile?.verificationStatus === 'verified'))
    );
  }, [artist, isOwnProfile, userProfile]);

  // Request review through official verification protocol (lifecycle: unverified -> pending)
  const handleRequestVerification = () => {
    setIsOpen(false);
    window.location.href = '/artist-verification';
  };

  const sizeStyles = {
    sm: 'text-[10px] px-2.5 py-0.5 gap-1',
    md: 'text-xs px-3 py-1 gap-1.5',
    lg: 'text-sm px-4 py-1.5 gap-2'
  };

  const iconSizes = {
    sm: 'w-3.5 h-3.5',
    md: 'w-4 h-4',
    lg: 'w-5 h-5'
  };

  return (
    <>
      {/* 1. VERIFIED / UNVERIFIED BADGE TRIGGER */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`inline-flex items-center rounded-full font-bold uppercase tracking-wider transition-all duration-300 active:scale-95 cursor-pointer select-none ${
          isProfileVerified
            ? 'bg-blue-500/15 text-blue-400 hover:bg-blue-500/25 shadow-md shadow-blue-500/10'
            : 'bg-white/10 text-slate-300 hover:bg-white/15'
        } ${sizeStyles[size]} ${className}`}
        title="Automated Social Verification Status"
      >
        {isProfileVerified ? (
          <>
            <BadgeCheck className={`${iconSizes[size]} text-blue-400 fill-blue-500/20 shrink-0`} />
            {showLabel && <span>Verified Artist</span>}
            <div className="flex items-center gap-1 ml-0.5">
              {socialChecks.map(s => {
                const Icon = s.icon;
                return s.isConnected ? (
                  <span key={s.platform} className={`${s.accentColor} opacity-90`} title={`${s.name} Connected`}>
                    <Icon className="w-2.5 h-2.5" />
                  </span>
                ) : null;
              })}
            </div>
          </>
        ) : (
          <>
            <ShieldCheck className={`${iconSizes[size]} text-slate-400 shrink-0`} />
            {showLabel && <span>Verify Socials</span>}
          </>
        )}
      </button>

      {/* 2. AUTOMATED VERIFICATION MODAL & SOCIAL INSPECTOR */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-md bg-[#070D2B] text-white rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
            >
              {/* Header */}
              <div className="p-6 bg-slate-950/70 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-blue-600/20 text-blue-400 flex items-center justify-center">
                    <BadgeCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-black uppercase tracking-tight">Social Verification</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      Automated Identity Protocol
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-6 overflow-y-auto space-y-6">
                {/* Status Hero Card */}
                <div className="p-4 rounded-2xl bg-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                        Verification Status
                      </span>
                    </div>
                    {isProfileVerified ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" /> Verified
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" /> Unverified
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    TonJam automated verification inspects connected Twitter (X), Instagram, and Spotify accounts to certify authentic artist presence and unlock verified creator status.
                  </p>
                </div>

                {/* Connected Social Accounts Checklist */}
                <div className="space-y-3">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Connected Channels ({connectedCount}/3)
                  </h4>

                  {socialChecks.map(item => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.platform}
                        className="p-3.5 rounded-2xl bg-slate-900/60 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl ${item.badgeBg} ${item.accentColor} flex items-center justify-center`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white">{item.name}</span>
                              {item.isVerified && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                              )}
                            </div>
                            <span className="text-[10px] text-slate-400 truncate max-w-[180px] block font-mono">
                              {item.handleOrUrl || 'Not linked'}
                            </span>
                          </div>
                        </div>

                        <div>
                          {item.isConnected ? (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                              Linked
                            </span>
                          ) : isOwnProfile ? (
                            <button
                              type="button"
                              onClick={() => handleOAuthConnect(item.platform)}
                              disabled={connectingProvider === item.platform}
                              className="px-3 py-1 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1 disabled:opacity-50"
                            >
                              {connectingProvider === item.platform ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <span>Connect</span>
                              )}
                            </button>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full bg-white/5 text-slate-400 text-[10px] font-bold uppercase tracking-wider">
                              Pending
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Automated Scanner Execution Logs */}
                {isScanning && (
                  <div className="p-4 rounded-2xl bg-slate-950 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-blue-400">
                      <span className="flex items-center gap-1.5">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        Running Social Verification Scanner...
                      </span>
                      <span>{Math.min(100, scanStep * 25)}%</span>
                    </div>
                    <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-blue-500 h-full transition-all duration-300"
                        style={{ width: `${Math.min(100, scanStep * 25)}%` }}
                      />
                    </div>
                    <div className="font-mono text-[10px] text-slate-300 space-y-1 pt-1 max-h-24 overflow-y-auto">
                      {scanLogs.map((log, index) => (
                        <div key={index} className="text-slate-400">
                          {log}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="space-y-2 pt-2">
                  {isOwnProfile && !isProfileVerified && (
                    <>
                      {connectedCount > 0 && (
                        <button
                          type="button"
                          onClick={handleSubmitVerification}
                          disabled={isClaiming}
                          className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black uppercase tracking-wider rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-blue-600/20"
                        >
                          {isClaiming ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Submitting Review...</span>
                            </>
                          ) : (
                            <>
                              <BadgeCheck className="w-4 h-4" />
                              <span>Submit for Verification Review</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={handleRequestVerification}
                        className="w-full py-3 bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold uppercase tracking-wider rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Full Application Form</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="w-full py-3 bg-white/10 hover:bg-white/15 text-slate-300 text-xs font-bold uppercase tracking-wider rounded-2xl transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AutomatedArtistVerification;
