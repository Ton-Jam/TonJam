import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Bell,
  Shield,
  User,
  Wallet,
  Moon,
  Sun,
  Globe,
  LogOut,
  ChevronRight,
  ShieldCheck,
  Key,
  ShieldAlert,
  Database,
  Plus,
  WifiOff,
  Palette,
  Loader2,
  Upload,
  Twitter,
  Instagram,
  CheckCircle,
  Sparkles,
  MapPin,
  Settings2,
  LayoutGrid,
  Coins,
  Type,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  Smartphone,
} from 'lucide-react';

import { useAuth } from '@/contexts/AuthContext';
import { useAudio } from '@/contexts/AudioContext';
import { useNotification } from '@/contexts/NotificationContext';
import { useOptionalWallet } from '@/contexts/WalletContext';
import { useTheme } from '@/components/theme-provider';
import { useCacheManagement } from '@/hooks/useCacheManagement';
import { useI18n } from '@/contexts/I18nContext';
import { useGramPrice } from '@/contexts/GramPriceContext';
import { getActiveTonNetwork } from '@/lib/tonConfig';
import StorageManagementModal from '@/components/StorageManagementModal';
import { cn, validateFile, getPlaceholderImage } from '@/lib/utils';
import { RoyaltySplit, Collaborator } from '@/types';
import VerificationTracker from '@/components/VerificationTracker';
import VerifyArtistModal from '@/components/VerifyArtistModal';
import { db, cleanUpdateData, handleFirestoreError, OperationType } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { uploadAvatar } from '@/services/storageService';
import RoyaltySplitManager from '@/components/RoyaltySplitManager';
import { PageHeader } from '@/components/layout/PageHeader';
import { CollaboratorManager } from '@/components/CollaboratorManager';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton';
import { useTonAddress } from '@tonconnect/ui-react';

// UI components
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';

const SETTINGS_TABS = [
  { id: 'account', label: 'Account', icon: User },
  { id: 'interface', label: 'Preferences', icon: Palette },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'web3', label: 'Wallet & Royalties', icon: Wallet },
  { id: 'system', label: 'Privacy & Storage', icon: Shield },
] as const;

const Settings: React.FC = () => {
  const navigate = useNavigate();
  const { user, userProfile, signOut } = useAuth();
  const { isOffline, toggleOfflineMode, artworkStyle, setArtworkStyle } = useAudio();
  const { theme, setTheme } = useTheme();
  const { language, setLanguage, t } = useI18n();
  const { localCurrencyEnabled, setLocalCurrencyEnabled, fiatCurrency, setFiatCurrency } = useGramPrice();
  const walletCtx = useOptionalWallet();
  const rawTonAddress = useTonAddress();
  const tonAddress = walletCtx?.address || rawTonAddress;
  const isWalletConnected = Boolean(walletCtx?.isConnected || tonAddress);

  const [fontSize, setFontSizeState] = useState(() => {
    try {
      return localStorage.getItem('tonjam_font_size') || 'standard';
    } catch {
      return 'standard';
    }
  });

  const [cdnRegion, setCdnRegion] = useState(() => {
    try {
      return localStorage.getItem('tonjam_cdn_region') || 'eu-west';
    } catch {
      return 'eu-west';
    }
  });

  const [privateMode, setPrivateMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('tonjam_private_mode');
      return saved ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  const [pushStatus, setPushStatus] = useState<'granted' | 'denied' | 'default' | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const { totalSizeMB, cachedCount, clearAllCache, isPurging } = useCacheManagement();
  const { preferences, updatePreferences, requestPushPermission } = useNotification();

  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [isStorageModalOpen, setIsStorageModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isCoverUploading, setIsCoverUploading] = useState(false);
  const [hasCopiedAddress, setHasCopiedAddress] = useState(false);
  const [isDisconnectingWallet, setIsDisconnectingWallet] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'account';
  const [activeTab, setActiveTab] = useState(initialTab);

  // Form State
  const [profile, setProfile] = useState({
    name: '',
    username: '',
    bio: '',
    avatar: '',
    coverPhoto: '',
    twitter: '',
    instagram: '',
    location: '',
    website: '',
    streamingSplits: [] as RoyaltySplit[],
    nftSaleSplits: [] as RoyaltySplit[],
    collaborators: [] as Collaborator[],
  });

  const lastSyncedProfileKeyRef = useRef<string>('');

  useEffect(() => {
    if (userProfile) {
      const nextKey = JSON.stringify({
        uid: userProfile.uid,
        name: userProfile.name || '',
        username: userProfile.username || '',
        bio: userProfile.bio || '',
        avatar: userProfile.avatar || '',
        coverPhoto: userProfile.coverPhoto || '',
        x: userProfile.socials?.x || userProfile.socials?.twitter || '',
        instagram: userProfile.socials?.instagram || '',
        location: userProfile.location || '',
        website: userProfile.website || userProfile.socials?.website || '',
        streamingSplits: userProfile.royaltyConfig?.streamingSplits || [],
        nftSaleSplits: userProfile.royaltyConfig?.nftSaleSplits || [],
        collaborators: userProfile.collaborators || [],
      });
      if (lastSyncedProfileKeyRef.current === nextKey) return;
      lastSyncedProfileKeyRef.current = nextKey;

      setProfile({
        name: userProfile.name || '',
        username: userProfile.username || '',
        bio: userProfile.bio || '',
        avatar: userProfile.avatar || '',
        coverPhoto: userProfile.coverPhoto || '',
        twitter: userProfile.socials?.x || userProfile.socials?.twitter || '',
        instagram: userProfile.socials?.instagram || '',
        location: userProfile.location || '',
        website: userProfile.website || userProfile.socials?.website || '',
        streamingSplits: userProfile.royaltyConfig?.streamingSplits || [],
        nftSaleSplits: userProfile.royaltyConfig?.nftSaleSplits || [],
        collaborators: userProfile.collaborators || [],
      });
    }
  }, [userProfile]);

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab && SETTINGS_TABS.some((item) => item.id === tab)) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const handleTabChange = (nextTab: string) => {
    setActiveTab(nextTab);
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const handleFontSizeChange = (newSize: string) => {
    try {
      localStorage.setItem('tonjam_font_size', newSize);
    } catch {
      // Ignore storage errors
    }
    setFontSizeState(newSize);
    window.dispatchEvent(new Event('tonjam_font_size_changed'));
    toast.success('Typography scaling updated');
  };

  const handleCdnRegionChange = (region: string) => {
    setCdnRegion(region);
    try {
      localStorage.setItem('tonjam_cdn_region', region);
    } catch {
      // Ignore storage errors
    }
    toast.success(`Streaming relay switched to ${region.toUpperCase()}`);
  };

  const handlePrivateModeChange = async (enabled: boolean) => {
    setPrivateMode(enabled);
    try {
      localStorage.setItem('tonjam_private_mode', JSON.stringify(enabled));
    } catch {
      // Ignore storage errors
    }
    if (user) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, cleanUpdateData({ privateMode: enabled }));
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    }
    toast.success(enabled ? 'Private listening mode enabled' : 'Listening activity visible in discovery');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateFile(file, 'image', 5);
    if (!validation.isValid) {
      toast.error(validation.error || 'Invalid file');
      e.target.value = '';
      return;
    }

    if (!user) {
      toast.error('You must be logged in to upload an avatar.');
      return;
    }

    try {
      setUploading(true);
      const { downloadUrl } = await uploadAvatar(file);
      setProfile((prev) => ({ ...prev, avatar: downloadUrl }));
      toast.success('Avatar uploaded successfully');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload avatar');
    } finally {
      setUploading(false);
    }
  };

  const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateFile(file, 'image', 10);
    if (!validation.isValid) {
      toast.error(validation.error || 'Invalid file');
      e.target.value = '';
      return;
    }

    if (!user) {
      toast.error('You must be logged in to upload a cover banner.');
      return;
    }

    try {
      setIsCoverUploading(true);
      const { downloadUrl } = await uploadAvatar(file);
      setProfile((prev) => ({ ...prev, coverPhoto: downloadUrl }));
      toast.success('Cover photo uploaded');
    } catch {
      toast.error('Failed to upload cover photo');
    } finally {
      setIsCoverUploading(false);
    }
  };

  const generateAICover = async () => {
    setAiLoading(true);
    try {
      const { authFetch } = await import('@/lib/apiClient');
      const response = await authFetch('/api/gemini/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `A cinematic, high-resolution music artist profile banner for ${profile.name || 'electronic musician'}. Style: modern, deep navy and TON blue atmospheric lighting, minimalist studio aesthetic. No text.`,
          aspectRatio: '16:9',
        }),
      });

      if (!response.ok) throw new Error('Generation failed');

      const { imageUrl } = await response.json();
      if (imageUrl) {
        setProfile((prev) => ({ ...prev, coverPhoto: imageUrl }));
        toast.success('Cover banner generated');
      }
    } catch {
      toast.error('Failed to generate cover image');
    } finally {
      setAiLoading(false);
    }
  };

  const generateAIBio = async () => {
    setAiLoading(true);
    try {
      const { authFetch } = await import('@/lib/apiClient');
      const response = await authFetch('/api/gemini/generate-bio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: profile.name, username: profile.username }),
      });

      if (!response.ok) throw new Error('Generation failed');

      const { bio } = await response.json();
      if (bio) {
        setProfile((prev) => ({ ...prev, bio }));
        toast.success('Bio updated');
      }
    } catch {
      toast.error('Failed to generate bio');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) {
      toast.error('Please sign in to save your settings.');
      return;
    }

    const trimmedName = profile.name.trim().slice(0, 200);
    const trimmedUsername = profile.username.trim().replace(/^@+/, '').slice(0, 100);
    const trimmedBio = profile.bio.trim().slice(0, 2000);

    if (!trimmedName) {
      toast.error('Display name cannot be empty');
      return;
    }

    setIsSaving(true);
    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(
        userRef,
        cleanUpdateData({
          name: trimmedName,
          username: trimmedUsername,
          bio: trimmedBio,
          avatar: profile.avatar.slice(0, 2048),
          coverPhoto: profile.coverPhoto.slice(0, 2048),
          location: profile.location.trim().slice(0, 120),
          website: profile.website.trim().slice(0, 300),
          socials: {
            x: profile.twitter.trim().slice(0, 300),
            instagram: profile.instagram.trim().slice(0, 300),
            website: profile.website.trim().slice(0, 300),
          },
          royaltyConfig: {
            streamingSplits: profile.streamingSplits,
            nftSaleSplits: profile.nftSaleSplits,
          },
          collaborators: profile.collaborators,
        })
      );
      toast.success('Settings saved successfully');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      toast.error('Sync failed. Please check your connection.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetProfile = () => {
    setProfile((prev) => ({
      ...prev,
      name: userProfile?.name || '',
      username: userProfile?.username || '',
      bio: userProfile?.bio || '',
      location: userProfile?.location || '',
      website: userProfile?.website || userProfile?.socials?.website || '',
      twitter: userProfile?.socials?.x || userProfile?.socials?.twitter || '',
      instagram: userProfile?.socials?.instagram || '',
    }));
    toast.info('Changes reverted to saved profile');
  };

  const copyAddress = () => {
    if (!tonAddress) return;
    navigator.clipboard.writeText(tonAddress);
    setHasCopiedAddress(true);
    toast.success('Wallet address copied');
    setTimeout(() => setHasCopiedAddress(false), 2000);
  };

  const handleWalletConnect = () => {
    if (isWalletConnected) {
      toast.info('Your TON wallet is already connected');
      return;
    }
    if (walletCtx?.connectWallet) {
      walletCtx.connectWallet();
    }
  };

  const handleWalletDisconnect = async () => {
    if (!walletCtx?.disconnectWallet) return;
    try {
      setIsDisconnectingWallet(true);
      await walletCtx.disconnectWallet();
      toast.success('TON wallet disconnected');
    } catch {
      toast.error('Unable to disconnect wallet');
    } finally {
      setIsDisconnectingWallet(false);
    }
  };

  const handleClearCache = async () => {
    await clearAllCache();
    toast.success('Local audio cache cleared');
  };

  const deviceSummary = useMemo(() => {
    if (typeof navigator === 'undefined') return 'Current Web Session';
    const ua = navigator.userAgent || '';
    const os = /iPhone|iPad|iPod/i.test(ua)
      ? 'iOS'
      : /Android/i.test(ua)
      ? 'Android'
      : /Mac/i.test(ua)
      ? 'macOS'
      : /Win/i.test(ua)
      ? 'Windows'
      : 'Linux';
    const browser = /Chrome/i.test(ua) && !/Edg/i.test(ua)
      ? 'Chrome'
      : /Safari/i.test(ua) && !/Chrome/i.test(ua)
      ? 'Safari'
      : /Firefox/i.test(ua)
      ? 'Firefox'
      : 'Web Browser';
    return `${browser} · ${os}`;
  }, []);

  const SettingRow = ({
    icon: Icon,
    title,
    description,
    children,
    onClick,
  }: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    description?: string;
    children?: React.ReactNode;
    onClick?: () => void;
  }) => (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'flex items-center justify-between py-3 px-3 sm:px-4 min-h-[54px] transition-colors duration-150 rounded-[10px] border-0',
        onClick &&
          'cursor-pointer group hover:bg-tj-surface-elevated focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A3FF]'
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-3.5 min-w-0 pr-3">
        <div className="w-9 h-9 rounded-[8px] bg-[#00A3FF]/12 flex items-center justify-center text-[#00A3FF] shrink-0">
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-xs sm:text-sm font-semibold text-white tracking-tight truncate">
            {title}
          </span>
          {description && (
            <span className="text-[11px] font-medium text-slate-400 mt-0.5 leading-snug line-clamp-2">
              {description}
            </span>
          )}
        </div>
      </div>
      <div
        onClick={(e) => onClick && e.stopPropagation()}
        className="flex items-center gap-2 shrink-0"
      >
        {children || (
          <ChevronRight className="h-4 w-4 text-slate-500 group-hover:translate-x-0.5 group-hover:text-slate-300 transition-all" />
        )}
      </div>
    </div>
  );

  return (
    <div
      style={{ backgroundColor: 'var(--tj-color-bg-primary, #0B0D12)' }}
      className="w-full min-h-screen bg-[#0B0D12] text-white pb-36 sm:pb-28 md:pb-20 animate-in fade-in duration-300"
    >
      <PageHeader title="Settings" showBack={true} />

      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-2 space-y-6">
        {/* Account Overview Strip (Backdrop-free, lays directly on global background) */}
        <section
          aria-label="Account summary"
          className="w-full bg-transparent rounded-[10px] py-2 px-1 sm:px-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 backdrop-blur-none border-0 shadow-none"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-12 h-12 rounded-full overflow-hidden shrink-0 bg-tj-surface-default border border-white/10">
              <img
                src={profile.avatar || getPlaceholderImage(profile.name || 'user')}
                alt={profile.name || 'Profile avatar'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = getPlaceholderImage(profile.name || 'user');
                }}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm sm:text-base font-bold text-white truncate">
                  {profile.name || userProfile?.name || 'TonJam Member'}
                </span>
                {userProfile?.isVerifiedArtist && (
                  <ShieldCheck className="w-4 h-4 text-[#00A3FF] shrink-0" aria-label="Verified Artist" />
                )}
              </div>
              <p className="text-xs text-slate-400 truncate">
                @{profile.username || userProfile?.username || 'listener'}
                {user?.email ? ` · ${user.email}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/profile')}
              className="min-h-[36px] h-9 px-4 rounded-full bg-tj-surface-elevated hover:bg-tj-surface-hover text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap border-0"
            >
              View Profile
            </button>
            <button
              type="button"
              onClick={() => handleTabChange('web3')}
              className={cn(
                'min-h-[36px] h-9 px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 border-0',
                isWalletConnected
                  ? 'bg-[#00A3FF]/15 text-[#00A3FF] hover:bg-[#00A3FF]/25'
                  : 'bg-[#00A3FF] hover:bg-[#24B8FF] text-white'
              )}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>
                {isWalletConnected && tonAddress
                  ? `${tonAddress.slice(0, 4)}...${tonAddress.slice(-4)}`
                  : isWalletConnected
                  ? 'Wallet Connected'
                  : 'Connect Wallet'}
              </span>
            </button>
          </div>
        </section>

        {/* Compact Outline Filter-Style Tab Bar */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full space-y-6">
          <div className="-mx-3 px-3 sm:-mx-6 sm:px-6 overflow-x-auto pb-1 no-scrollbar touch-pan-x">
            <TabsList
              aria-label="Settings sections"
              className="bg-transparent p-0 pr-3 sm:pr-6 h-auto inline-flex items-center gap-2 rounded-none border-0"
            >
              {SETTINGS_TABS.map((tab) => {
                const isSelected = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    aria-pressed={isSelected}
                    className={cn(
                      'filter-btn filter-pill filter-silver-border border min-h-[36px] h-9 rounded-full px-3.5 py-1.5 text-xs font-semibold tracking-tight transition-all shadow-none flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer',
                      isSelected
                        ? 'active bg-[#00A3FF] border-[#00A3FF] text-white shadow-none'
                        : 'bg-transparent border-[rgba(192,192,192,0.22)] text-slate-300 hover:text-white hover:bg-white/[0.06] hover:border-white/45'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {/* 1. ACCOUNT TAB */}
              <TabsContent value="account" className="mt-0 space-y-6">
                {/* Cover Banner Editor (Outline strictly on cover artwork) */}
                <div className="w-full bg-transparent rounded-[10px] overflow-hidden relative group backdrop-blur-none border-0 shadow-none">
                  <div className="aspect-[21/9] sm:aspect-[24/7] w-full bg-tj-surface-default rounded-[10px] border border-white/10 overflow-hidden relative">
                    {profile.coverPhoto ? (
                      <img
                        src={profile.coverPhoto}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = getPlaceholderImage(profile.name || 'cover');
                        }}
                        className="w-full h-full object-cover"
                        alt="Profile cover banner"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                        <LayoutGrid className="w-7 h-7 mb-2 opacity-60" />
                        <span className="text-xs font-semibold">Upload artist cover banner (16:9 recommended)</span>
                      </div>
                    )}

                    {/* Action Controls */}
                    <div className="absolute bottom-3 right-3 flex flex-wrap items-center gap-2 z-10">
                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        className="min-h-[36px] h-9 px-3.5 bg-[#0B0D12]/85 hover:bg-tj-surface-elevated text-white rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border-0"
                        aria-label="Upload custom cover photo"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Cover</span>
                      </button>
                      <button
                        type="button"
                        onClick={generateAICover}
                        disabled={aiLoading}
                        className="min-h-[36px] h-9 px-3.5 bg-[#00A3FF] hover:bg-[#24B8FF] disabled:opacity-60 text-white rounded-full text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border-0"
                        aria-label="Generate cover image"
                      >
                        {aiLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>Generate Cover</span>
                      </button>
                    </div>

                    {isCoverUploading && (
                      <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-20">
                        <Loader2 className="w-8 h-8 text-white animate-spin" />
                      </div>
                    )}
                  </div>
                  <input
                    type="file"
                    ref={coverInputRef}
                    onChange={handleCoverChange}
                    className="hidden"
                    accept="image/*"
                  />
                </div>

                {/* Profile Details Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Left Column: Avatar & Verification Status */}
                  <div className="lg:col-span-1 space-y-5">
                    <div className="bg-tj-surface-default rounded-[10px] p-6 text-center flex flex-col items-center backdrop-blur-none border-0 shadow-none">
                      <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full relative group overflow-hidden mb-4 bg-tj-surface-elevated border border-white/10">
                        <img
                          src={profile.avatar || getPlaceholderImage(profile.name || 'user')}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = getPlaceholderImage(profile.name || 'user');
                          }}
                          className="w-full h-full object-cover"
                          alt="Profile avatar"
                        />
                        {uploading && (
                          <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                            <Loader2 className="w-6 h-6 text-white animate-spin" />
                          </div>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-white">
                        {profile.name || 'TonJam Creator'}
                      </h3>
                      <p className="text-xs font-semibold text-[#00A3FF] mt-0.5">
                        @{profile.username || 'handle'}
                      </p>

                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        className="hidden"
                        accept="image/*"
                      />

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="mt-4 min-h-[36px] h-9 px-4 bg-tj-surface-elevated hover:bg-tj-surface-hover text-xs font-semibold rounded-full text-white transition-colors flex items-center gap-2 cursor-pointer border-0"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Change Photo</span>
                      </button>
                    </div>

                    {/* Artist Verification Card */}
                    <div className="bg-tj-surface-default rounded-[10px] p-5 space-y-3 backdrop-blur-none border-0 shadow-none">
                      <div className="flex items-center gap-2.5">
                        <ShieldCheck className="w-5 h-5 text-[#00A3FF]" />
                        <h4 className="text-sm font-bold text-white">Artist Verification</h4>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Verified artists gain verified status, priority discovery placement, and direct royalty split payouts.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleTabChange('web3')}
                        className="w-full min-h-[40px] h-10 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-xs font-semibold transition-colors cursor-pointer border-0"
                      >
                        View Verification Status
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Profile Form */}
                  <div className="lg:col-span-2">
                    <div className="bg-tj-surface-default rounded-[10px] p-5 sm:p-6 space-y-5 backdrop-blur-none border-0 shadow-none">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label htmlFor="settings-name" className="text-xs font-semibold text-slate-300">
                            Display Name
                          </label>
                          <input
                            id="settings-name"
                            type="text"
                            maxLength={200}
                            value={profile.name}
                            onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                            className="w-full min-h-[44px] bg-tj-surface-elevated rounded-[8px] px-4 py-2.5 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00A3FF] border-0"
                            placeholder="Artist / Creator Name"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="settings-username" className="text-xs font-semibold text-slate-300">
                            Handle
                          </label>
                          <div className="relative">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 font-semibold">
                              @
                            </span>
                            <input
                              id="settings-username"
                              type="text"
                              maxLength={100}
                              value={profile.username}
                              onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                              className="w-full min-h-[44px] bg-tj-surface-elevated rounded-[8px] pl-9 pr-4 py-2.5 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00A3FF] border-0"
                              placeholder="username"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="settings-bio" className="text-xs font-semibold text-slate-300">
                            Bio
                          </label>
                          <button
                            type="button"
                            onClick={generateAIBio}
                            disabled={aiLoading}
                            className="min-h-[32px] text-xs font-semibold text-[#00A3FF] hover:text-[#24B8FF] flex items-center gap-1 cursor-pointer focus:outline-none border-0 bg-transparent"
                          >
                            {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                            <span>Draft Bio</span>
                          </button>
                        </div>
                        <textarea
                          id="settings-bio"
                          maxLength={2000}
                          value={profile.bio}
                          onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                          className="w-full bg-tj-surface-elevated rounded-[8px] px-4 py-3 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00A3FF] min-h-[100px] resize-none border-0"
                          placeholder="Tell listeners about your music and creative journey..."
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label htmlFor="settings-location" className="text-xs font-semibold text-slate-300">
                            Location
                          </label>
                          <div className="relative">
                            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              id="settings-location"
                              type="text"
                              maxLength={120}
                              value={profile.location}
                              onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                              className="w-full min-h-[44px] bg-tj-surface-elevated rounded-[8px] pl-10 pr-4 py-2.5 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00A3FF] border-0"
                              placeholder="e.g. Lagos, NG / Remote"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label htmlFor="settings-website" className="text-xs font-semibold text-slate-300">
                            Website
                          </label>
                          <div className="relative">
                            <Globe className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                            <input
                              id="settings-website"
                              type="url"
                              maxLength={300}
                              value={profile.website}
                              onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                              className="w-full min-h-[44px] bg-tj-surface-elevated rounded-[8px] pl-10 pr-4 py-2.5 text-sm font-medium text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00A3FF] border-0"
                              placeholder="https://yourdomain.com"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 pt-1">
                        <span className="text-xs font-semibold text-slate-300 block">
                          Social Links
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="flex items-center gap-3 bg-tj-surface-elevated rounded-[8px] px-3.5 py-2.5 min-h-[44px]">
                            <Twitter className="w-4 h-4 text-[#00A3FF] shrink-0" />
                            <input
                              type="text"
                              aria-label="X / Twitter Profile URL"
                              maxLength={300}
                              value={profile.twitter}
                              onChange={(e) => setProfile({ ...profile, twitter: e.target.value })}
                              className="flex-1 bg-transparent text-xs font-medium text-white placeholder:text-slate-500 focus:outline-none border-0"
                              placeholder="X (Twitter) Profile URL"
                            />
                          </div>
                          <div className="flex items-center gap-3 bg-tj-surface-elevated rounded-[8px] px-3.5 py-2.5 min-h-[44px]">
                            <Instagram className="w-4 h-4 text-pink-400 shrink-0" />
                            <input
                              type="text"
                              aria-label="Instagram Profile URL"
                              maxLength={300}
                              value={profile.instagram}
                              onChange={(e) => setProfile({ ...profile, instagram: e.target.value })}
                              className="flex-1 bg-transparent text-xs font-medium text-white placeholder:text-slate-500 focus:outline-none border-0"
                              placeholder="Instagram Profile URL"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={handleResetProfile}
                          className="min-h-[40px] h-10 px-4 text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer rounded-full border-0 bg-transparent"
                        >
                          Reset Changes
                        </button>
                        <Button
                          type="button"
                          onClick={handleSaveProfile}
                          disabled={isSaving}
                          className="bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full px-6 h-10 text-xs font-semibold cursor-pointer border-0 shadow-none"
                        >
                          {isSaving ? (
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                          ) : (
                            <CheckCircle className="w-4 h-4 mr-2" />
                          )}
                          Save Changes
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* 2. PREFERENCES TAB */}
              <TabsContent value="interface" className="mt-0 space-y-6">
                <div className="bg-tj-surface-default rounded-[10px] p-4 sm:p-6 space-y-2 backdrop-blur-none border-0 shadow-none">
                  <div className="flex items-center gap-2.5 mb-3 px-2">
                    <Palette className="w-4 h-4 text-[#00A3FF]" />
                    <h2 className="text-sm sm:text-base font-bold text-white">Display & Playback</h2>
                  </div>

                  <div className="space-y-1">
                    <SettingRow
                      icon={theme === 'dark' ? Moon : Sun}
                      title="Theme Mode"
                      description="Switch between dark and light color palettes"
                    >
                      <Select value={theme} onValueChange={(val: any) => setTheme(val)}>
                        <SelectTrigger
                          aria-label="Select Interface Palette"
                          className="w-[124px] h-9 bg-tj-surface-elevated rounded-[8px] text-xs font-semibold px-3 border-0 shadow-none text-white"
                        >
                          <SelectValue placeholder="Theme" />
                        </SelectTrigger>
                        <SelectContent className="bg-tj-surface-elevated text-white rounded-[8px] border-0 shadow-none">
                          <SelectItem value="light" className="text-xs font-semibold">Light</SelectItem>
                          <SelectItem value="dark" className="text-xs font-semibold">Dark</SelectItem>
                          <SelectItem value="system" className="text-xs font-semibold">System</SelectItem>
                        </SelectContent>
                      </Select>
                    </SettingRow>

                    <SettingRow
                      icon={Coins}
                      title="Fiat Currency Display"
                      description="Convert GRAM and JAM amounts into estimated fiat value"
                    >
                      <Switch
                        checked={localCurrencyEnabled}
                        onCheckedChange={setLocalCurrencyEnabled}
                        aria-label="Toggle Local Currency Display"
                        className="data-[state=checked]:bg-[#00A3FF]"
                      />
                    </SettingRow>

                    {localCurrencyEnabled && (
                      <SettingRow
                        icon={Globe}
                        title="Preferred Fiat Currency"
                        description="Choose your localized fiat conversion currency"
                      >
                        <Select value={fiatCurrency} onValueChange={setFiatCurrency}>
                          <SelectTrigger
                            aria-label="Select Preferred Fiat Currency"
                            className="w-[124px] h-9 bg-tj-surface-elevated rounded-[8px] text-xs font-semibold px-3 border-0 shadow-none text-white"
                          >
                            <SelectValue placeholder="Currency" />
                          </SelectTrigger>
                          <SelectContent className="bg-tj-surface-elevated text-white rounded-[8px] border-0 shadow-none">
                            <SelectItem value="USD" className="text-xs font-semibold">USD ($)</SelectItem>
                            <SelectItem value="EUR" className="text-xs font-semibold">EUR (€)</SelectItem>
                            <SelectItem value="GBP" className="text-xs font-semibold">GBP (£)</SelectItem>
                            <SelectItem value="RUB" className="text-xs font-semibold">RUB (₽)</SelectItem>
                          </SelectContent>
                        </Select>
                      </SettingRow>
                    )}

                    <SettingRow
                      icon={Type}
                      title="Typography Scaling"
                      description="Adjust baseline font size for comfortable reading"
                    >
                      <Select value={fontSize} onValueChange={handleFontSizeChange}>
                        <SelectTrigger
                          aria-label="Select Text Readability Scale"
                          className="w-[140px] h-9 bg-tj-surface-elevated rounded-[8px] text-xs font-semibold px-3 border-0 shadow-none text-white"
                        >
                          <SelectValue placeholder="Font Size" />
                        </SelectTrigger>
                        <SelectContent className="bg-tj-surface-elevated text-white rounded-[8px] border-0 shadow-none">
                          <SelectItem value="compact" className="text-xs font-semibold">Compact (15px)</SelectItem>
                          <SelectItem value="standard" className="text-xs font-semibold">Standard (16px)</SelectItem>
                          <SelectItem value="large" className="text-xs font-semibold">Enhanced (17px)</SelectItem>
                          <SelectItem value="accessible" className="text-xs font-semibold">Accessible (19px)</SelectItem>
                        </SelectContent>
                      </Select>
                    </SettingRow>

                    <SettingRow
                      icon={Globe}
                      title={t('settings.display_language')}
                      description={t('settings.language_desc')}
                    >
                      <Select value={language} onValueChange={(val: any) => setLanguage(val)}>
                        <SelectTrigger
                          aria-label="Select Display Language"
                          className="w-[140px] h-9 bg-tj-surface-elevated rounded-[8px] text-xs font-semibold px-3 border-0 shadow-none text-white"
                        >
                          <SelectValue placeholder="Language" />
                        </SelectTrigger>
                        <SelectContent className="bg-tj-surface-elevated text-white rounded-[8px] border-0 shadow-none">
                          <SelectItem value="en" className="text-xs font-semibold">English</SelectItem>
                          <SelectItem value="ru" className="text-xs font-semibold">Русский</SelectItem>
                          <SelectItem value="uk" className="text-xs font-semibold">Українська</SelectItem>
                          <SelectItem value="es" className="text-xs font-semibold">Español</SelectItem>
                          <SelectItem value="de" className="text-xs font-semibold">Deutsch</SelectItem>
                          <SelectItem value="fr" className="text-xs font-semibold">Français</SelectItem>
                          <SelectItem value="zh" className="text-xs font-semibold">中文</SelectItem>
                        </SelectContent>
                      </Select>
                    </SettingRow>

                    <SettingRow
                      icon={Sparkles}
                      title="Player Artwork Style"
                      description="Select visual rendering mode in the full audio player"
                    >
                      <Select value={artworkStyle} onValueChange={(val: any) => setArtworkStyle(val)}>
                        <SelectTrigger
                          aria-label="Select Artwork Presentation Style"
                          className="w-[140px] h-9 bg-tj-surface-elevated rounded-[8px] text-xs font-semibold px-3 border-0 shadow-none text-white"
                        >
                          <SelectValue placeholder="Style" />
                        </SelectTrigger>
                        <SelectContent className="bg-tj-surface-elevated text-white rounded-[8px] border-0 shadow-none">
                          <SelectItem value="spotify" className="text-xs font-semibold">Standard</SelectItem>
                          <SelectItem value="vinyl" className="text-xs font-semibold">Analog Vinyl</SelectItem>
                          <SelectItem value="visualizer" className="text-xs font-semibold">Visualizer</SelectItem>
                        </SelectContent>
                      </Select>
                    </SettingRow>

                    <SettingRow
                      icon={Globe}
                      title="CDN Gateway Region"
                      description="Target nearest relay node for low-latency audio streaming"
                    >
                      <Select value={cdnRegion} onValueChange={handleCdnRegionChange}>
                        <SelectTrigger
                          aria-label="Select Data Relay Region"
                          className="w-[140px] h-9 bg-tj-surface-elevated rounded-[8px] text-xs font-semibold px-3 border-0 shadow-none text-white"
                        >
                          <SelectValue placeholder="Region" />
                        </SelectTrigger>
                        <SelectContent className="bg-tj-surface-elevated text-white rounded-[8px] border-0 shadow-none">
                          <SelectItem value="eu-west" className="text-xs font-semibold">Europe (EU-1)</SelectItem>
                          <SelectItem value="us-east" className="text-xs font-semibold">America (US-1)</SelectItem>
                          <SelectItem value="asia" className="text-xs font-semibold">Asia-Pacific</SelectItem>
                        </SelectContent>
                      </Select>
                    </SettingRow>

                    <SettingRow
                      icon={WifiOff}
                      title="Offline Audio Caching"
                      description="Enable local track caching for offline playback"
                    >
                      <Switch
                        checked={isOffline}
                        onCheckedChange={toggleOfflineMode}
                        aria-label="Toggle Offline Listening"
                        className="data-[state=checked]:bg-[#00A3FF]"
                      />
                    </SettingRow>
                  </div>
                </div>
              </TabsContent>

              {/* 3. NOTIFICATIONS TAB */}
              <TabsContent value="notifications" className="mt-0 space-y-6">
                <div className="bg-tj-surface-default rounded-[10px] p-4 sm:p-6 space-y-2 backdrop-blur-none border-0 shadow-none">
                  <div className="flex items-center gap-2.5 mb-3 px-2">
                    <Bell className="w-4 h-4 text-[#00A3FF]" />
                    <h2 className="text-sm sm:text-base font-bold text-white">Notification Preferences</h2>
                  </div>

                  <div className="space-y-1">
                    <SettingRow
                      icon={Bell}
                      title="Transaction & Activity Alerts"
                      description="Instant alerts for mints, purchases, and streaming payouts"
                    >
                      <Switch
                        checked={preferences.directAlerts}
                        onCheckedChange={(val) => updatePreferences({ ...preferences, directAlerts: val })}
                        aria-label="Toggle Transaction Alerts"
                        className="data-[state=checked]:bg-[#00A3FF]"
                      />
                    </SettingRow>

                    <SettingRow
                      icon={ShieldAlert}
                      title="Market Price Movements"
                      description="Updates when your collected tracks change in floor valuation"
                    >
                      <Switch
                        checked={preferences.marketActivity}
                        onCheckedChange={(val) => updatePreferences({ ...preferences, marketActivity: val })}
                        aria-label="Toggle Market Fluctuations alerts"
                        className="data-[state=checked]:bg-[#00A3FF]"
                      />
                    </SettingRow>

                    <SettingRow
                      icon={Plus}
                      title="New Drops & Exclusive Releases"
                      description="Priority notifications for new drops from followed artists"
                    >
                      <Switch
                        checked={preferences.dropsAndReleases}
                        onCheckedChange={(val) => updatePreferences({ ...preferences, dropsAndReleases: val })}
                        aria-label="Toggle New Drops alerts"
                        className="data-[state=checked]:bg-[#00A3FF]"
                      />
                    </SettingRow>

                    <SettingRow
                      icon={ShieldCheck}
                      title="Browser Push Notifications"
                      description="Allow real-time desktop and mobile push alerts"
                      onClick={async () => {
                        const granted = await requestPushPermission();
                        setPushStatus(
                          typeof window !== 'undefined' && 'Notification' in window
                            ? Notification.permission
                            : 'unsupported'
                        );
                        if (granted) toast.success('Browser notifications active');
                        else toast.info('Notification permission was not granted');
                      }}
                    >
                      <span
                        className={cn(
                          'text-xs font-semibold px-3 py-1 rounded-full',
                          pushStatus === 'granted'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : pushStatus === 'denied'
                            ? 'bg-red-500/15 text-red-400'
                            : 'bg-[#00A3FF]/15 text-[#00A3FF]'
                        )}
                      >
                        {pushStatus === 'granted'
                          ? 'Enabled'
                          : pushStatus === 'denied'
                          ? 'Blocked'
                          : 'Enable'}
                      </span>
                    </SettingRow>

                    <div className="flex items-center justify-between py-3 px-3 sm:px-4 rounded-[10px]">
                      <div className="flex items-center gap-3.5 min-w-0 pr-3">
                        <div className="w-9 h-9 rounded-[8px] bg-[#00A3FF]/12 flex items-center justify-center text-[#00A3FF] shrink-0">
                          <Wallet className="h-4 w-4" />
                        </div>
                        <div className="flex flex-col min-w-0">
                          <label htmlFor="revenue-threshold" className="text-xs sm:text-sm font-semibold text-white cursor-pointer">
                            Revenue Alert Threshold (GRAM)
                          </label>
                          <span className="text-[11px] font-medium text-slate-400 mt-0.5">
                            Notify when earnings surpass this GRAM amount
                          </span>
                        </div>
                      </div>
                      <input
                        id="revenue-threshold"
                        type="number"
                        min={0}
                        aria-label="Revenue Signal Threshold in GRAM"
                        value={preferences.revenueThreshold ?? 100}
                        onChange={(e) =>
                          updatePreferences({
                            ...preferences,
                            revenueThreshold: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-20 min-h-[40px] bg-tj-surface-elevated rounded-[8px] py-2 px-3 text-center text-xs font-bold text-white tabular-nums outline-none focus:ring-2 focus:ring-[#00A3FF] border-0"
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* 4. WALLET & ROYALTIES TAB */}
              <TabsContent value="web3" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* TON Wallet Card */}
                  <div className="bg-tj-surface-default rounded-[10px] p-5 sm:p-6 space-y-5 backdrop-blur-none border-0 shadow-none">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Wallet className="w-4 h-4 text-[#00A3FF]" />
                        <h2 className="text-sm sm:text-base font-bold text-white">TON Wallet</h2>
                      </div>
                      <span
                        className={cn(
                          'px-3 py-1 rounded-full text-[11px] font-semibold',
                          isWalletConnected
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : 'bg-tj-surface-elevated text-slate-400'
                        )}
                      >
                        {isWalletConnected ? 'Connected' : 'Not Connected'}
                      </span>
                    </div>

                    <div className="p-4 sm:p-5 bg-[#09111E] rounded-[10px] space-y-4 border-0">
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Connect your TON wallet (Tonkeeper, MyTonWallet, Telegram Wallet) to mint music NFTs, claim streaming royalties, and vote in governance.
                      </p>

                      {isWalletConnected && tonAddress ? (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between p-3 bg-tj-surface-elevated rounded-[8px] font-mono text-xs">
                            <span className="text-slate-400">Address</span>
                            <div className="flex items-center gap-2">
                              <span className="text-[#00A3FF] font-semibold">
                                {tonAddress.slice(0, 6)}...{tonAddress.slice(-6)}
                              </span>
                              <button
                                type="button"
                                onClick={copyAddress}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center p-1.5 text-slate-400 hover:text-white rounded-full transition-colors cursor-pointer border-0 bg-transparent"
                                aria-label="Copy wallet address"
                              >
                                {hasCopiedAddress ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 bg-tj-surface-elevated rounded-[8px]">
                              <span className="text-[11px] text-slate-400 block">
                                GRAM Balance
                              </span>
                              <span className="text-sm font-bold text-white font-mono tabular-nums">
                                {(walletCtx?.tonBalance ?? 0).toFixed(2)} GRAM
                              </span>
                            </div>
                            <div className="p-3 bg-tj-surface-elevated rounded-[8px]">
                              <span className="text-[11px] text-slate-400 block">
                                Network
                              </span>
                              <span className="text-sm font-bold text-[#00A3FF] uppercase">
                                {walletCtx?.network || getActiveTonNetwork()}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => walletCtx?.refreshBalance?.()}
                              disabled={walletCtx?.isLoadingBalance}
                              className="flex-1 min-h-[40px] h-10 px-3 bg-tj-surface-elevated hover:bg-tj-surface-hover text-white rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors border-0"
                            >
                              <RefreshCw
                                className={cn(
                                  'w-3.5 h-3.5',
                                  walletCtx?.isLoadingBalance && 'animate-spin'
                                )}
                              />
                              <span>Refresh</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleWalletDisconnect}
                              disabled={isDisconnectingWallet}
                              className="flex-1 min-h-[40px] h-10 px-3 bg-red-500/15 hover:bg-red-500/25 text-red-400 rounded-full text-xs font-semibold cursor-pointer transition-colors border-0"
                            >
                              {isDisconnectingWallet ? 'Disconnecting...' : 'Disconnect Wallet'}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleWalletConnect}
                          className="w-full min-h-[40px] h-10 bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition-colors border-0"
                        >
                          <Wallet className="w-4 h-4" />
                          <span>Connect TON Wallet</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold text-slate-300">
                        Collaborators & Co-creators
                      </h3>
                      <CollaboratorManager
                        collaborators={profile.collaborators}
                        onChange={(collaborators) => setProfile({ ...profile, collaborators })}
                      />
                    </div>
                  </div>

                  {/* Royalty Engine Card */}
                  <div className="bg-tj-surface-default rounded-[10px] p-5 sm:p-6 space-y-5 backdrop-blur-none border-0 shadow-none">
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-[#00A3FF]" />
                      <h2 className="text-sm sm:text-base font-bold text-white">Royalty Splits</h2>
                    </div>

                    <div className="space-y-5">
                      <div className="space-y-2.5">
                        <h3 className="text-xs font-semibold text-[#00A3FF]">
                          Streaming Revenue Split
                        </h3>
                        <RoyaltySplitManager
                          splits={profile.streamingSplits}
                          onChange={(splits) => setProfile({ ...profile, streamingSplits: splits })}
                          collaborators={profile.collaborators}
                        />
                      </div>
                      <div className="space-y-2.5 pt-1">
                        <h3 className="text-xs font-semibold text-[#9B7CFF]">
                          Secondary NFT Sale Royalties
                        </h3>
                        <RoyaltySplitManager
                          splits={profile.nftSaleSplits}
                          onChange={(splits) => setProfile({ ...profile, nftSaleSplits: splits })}
                          collaborators={profile.collaborators}
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <Button
                        type="button"
                        onClick={handleSaveProfile}
                        disabled={isSaving}
                        className="w-full bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full h-10 text-xs font-semibold cursor-pointer border-0 shadow-none"
                      >
                        {isSaving ? (
                          <Loader2 className="w-4 h-4 animate-spin mr-2" />
                        ) : (
                          <CheckCircle className="w-4 h-4 mr-2" />
                        )}
                        Save Royalty Configuration
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Artist Verification Full Section */}
                <div className="bg-tj-surface-default rounded-[10px] p-5 sm:p-6 space-y-6 backdrop-blur-none border-0 shadow-none">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-[10px] bg-[#00A3FF]/15 flex items-center justify-center text-[#00A3FF] shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-sm sm:text-base font-bold text-white">Artist Verification</h2>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {userProfile?.isVerifiedArtist ? (
                        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/15 rounded-full text-emerald-400 text-xs font-semibold">
                          <CheckCircle className="w-4 h-4" />
                          <span>Verified Artist</span>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          onClick={() => navigate('/artist-verification')}
                          className="bg-[#00A3FF] hover:bg-[#24B8FF] text-white rounded-full h-10 px-5 text-xs font-semibold cursor-pointer border-0 shadow-none"
                        >
                          Apply for Verification
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate('/artist-verification')}
                        className="min-h-[40px] h-10 px-4 text-xs font-semibold text-slate-300 hover:text-white transition-colors rounded-full cursor-pointer flex items-center gap-1 border-0 bg-transparent"
                      >
                        <span>Requirements</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <VerificationTracker />
                </div>
              </TabsContent>

              {/* 5. PRIVACY & STORAGE TAB */}
              <TabsContent value="system" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Storage Card */}
                  <div className="bg-tj-surface-default rounded-[10px] p-5 sm:p-6 space-y-5 backdrop-blur-none border-0 shadow-none">
                    <div className="flex items-center gap-2.5">
                      <Database className="w-4 h-4 text-[#00A3FF]" />
                      <h2 className="text-sm sm:text-base font-bold text-white">Local Storage & Cache</h2>
                    </div>

                    <div className="p-4 sm:p-5 bg-[#09111E] rounded-[10px] space-y-5 border-0">
                      <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                          <span className="text-[11px] font-semibold text-slate-400">
                            Cache Size
                          </span>
                          <p className="text-xl font-bold text-white tabular-nums">{totalSizeMB} MB</p>
                        </div>
                        <div className="text-right space-y-0.5">
                          <span className="text-[11px] font-semibold text-slate-400">
                            Offline Tracks
                          </span>
                          <p className="text-xl font-bold text-[#00A3FF] tabular-nums">{cachedCount}</p>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <Button
                          type="button"
                          onClick={() => setIsStorageModalOpen(true)}
                          className="w-full h-10 bg-tj-surface-elevated hover:bg-tj-surface-hover rounded-full text-xs font-semibold text-white cursor-pointer border-0 shadow-none"
                        >
                          Manage Cached Audio
                        </Button>
                        <Button
                          type="button"
                          onClick={handleClearCache}
                          disabled={isPurging || cachedCount === 0}
                          className="w-full h-10 bg-red-500/15 hover:bg-red-500/25 disabled:opacity-50 text-red-400 rounded-full text-xs font-semibold cursor-pointer border-0 shadow-none"
                        >
                          {isPurging ? 'Clearing Storage...' : 'Clear Audio Cache'}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Privacy & Account Security */}
                  <div className="bg-tj-surface-default rounded-[10px] p-5 sm:p-6 space-y-5 backdrop-blur-none border-0 shadow-none">
                    <div className="flex items-center gap-2.5">
                      <Key className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm sm:text-base font-bold text-white">Privacy & Security</h2>
                    </div>

                    <div className="space-y-2">
                      <SettingRow
                        icon={ShieldAlert}
                        title="Private Mode"
                        description="Hide your listening activity from social discovery"
                      >
                        <Switch
                          checked={privateMode}
                          onCheckedChange={handlePrivateModeChange}
                          aria-label="Toggle Private Mode"
                          className="data-[state=checked]:bg-[#00A3FF]"
                        />
                      </SettingRow>

                      <SettingRow
                        icon={Smartphone}
                        title="Current Device Session"
                        description={deviceSummary}
                      >
                        <span className="text-xs font-semibold text-emerald-400">Active</span>
                      </SettingRow>

                      <PWAInstallButton className="w-full justify-center min-h-[40px] rounded-full" />

                      <div className="pt-3">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() => signOut()}
                          className="w-full h-10 bg-red-500/15 hover:bg-red-500/25 text-red-400 rounded-full text-xs font-semibold group cursor-pointer border-0 shadow-none"
                        >
                          <LogOut className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-0.5" />
                          Sign Out
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* About & Legal Links */}
                <div className="text-center space-y-3 pt-4 pb-2">
                  <div className="flex items-center justify-center gap-3">
                    <Settings2 className="w-4 h-4 text-slate-500" />
                  </div>
                  <p className="text-xs font-medium text-slate-400">
                    TonJam Web3 Music Platform
                  </p>
                  <div className="flex items-center justify-center gap-4 text-xs text-slate-500">
                    <Link to="/governance" className="hover:text-white transition-colors">
                      Governance
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link to="/privacy" className="hover:text-white transition-colors">
                      Privacy Policy
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link to="/terms" className="hover:text-white transition-colors">
                      Terms of Service
                    </Link>
                  </div>
                </div>
              </TabsContent>
            </motion.div>
          </AnimatePresence>
        </Tabs>

        {isStorageModalOpen && (
          <StorageManagementModal
            isOpen={isStorageModalOpen}
            onClose={() => setIsStorageModalOpen(false)}
          />
        )}

        {isVerifyModalOpen && (
          <VerifyArtistModal
            onClose={() => setIsVerifyModalOpen(false)}
            artistName={userProfile?.name || 'New Artist'}
          />
        )}
      </div>
    </div>
  );
};

export default Settings;
