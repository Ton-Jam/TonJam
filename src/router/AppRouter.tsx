import React, { useState, useEffect, lazy } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Layout from '@/components/Layout';
import ScrollToTop from '@/components/ScrollToTop';
import LoadingScreen from '@/components/LoadingScreen';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';
import { useProactivePreloader } from '@/hooks/useProactivePreloader';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '@/lib/firebase';
import { collection, getDocs, limit, query } from 'firebase/firestore';
import { resolveEndedAuctions } from '@/services/auctionService';
import HomePage from '@/pages/HomePage';
import NotificationsPage from '@/pages/Notifications';
import JamSpacePage from '@/pages/JamSpace';
import MarketplacePage from '@/pages/Marketplace';
import DiscoverPage from '@/pages/Discover';
import NFTDetailPage from '@/pages/NFTDetail';
import PartnershipsPage from '@/pages/Partnerships';
import UserProfilePage from '@/pages/UserProfile';
import LibraryPage from '@/pages/Library';

const RouteLoadingFallback: React.FC = () => (
  <LoadingScreen />
);

const RouteErrorFallback: React.FC<{ error?: Error; onRetry?: () => void }> = ({ error, onRetry }) => (
  <div className="min-h-[40vh] flex flex-col items-center justify-center space-y-4 py-16 px-4 text-center select-none">
    <div className="w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-400 text-xl">
      ⚠️
    </div>
    <div className="space-y-1 max-w-sm">
      <h3 className="text-sm font-black uppercase tracking-wider text-white">Screen is loading</h3>
      <p className="text-xs text-zinc-400">Click below to refresh module dependencies.</p>
    </div>
    <button
      type="button"
      onClick={onRetry || (() => window.location.reload())}
      className="px-5 py-2.5 bg-[#0088CC] hover:bg-[#0077b3] text-white rounded-[6px] font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer border-none"
    >
      Retry Loading
    </button>
  </div>
);

const getViteDepHashes = (): Set<string> => {
  const hashes = new Set<string>();
  if (typeof performance === 'undefined' || typeof performance.getEntriesByType !== 'function') {
    return hashes;
  }
  const entries = performance.getEntriesByType('resource');
  for (const entry of entries) {
    const match = entry.name.match(/\/node_modules\/\.vite\/deps\/[^?]+\?v=([a-zA-Z0-9]+)/);
    if (match?.[1]) {
      hashes.add(match[1]);
    }
  }
  return hashes;
};

let initialViteDepHash: string | null = null;
if (typeof window !== 'undefined') {
  const initialHashes = getViteDepHashes();
  if (initialHashes.size === 1) {
    initialViteDepHash = [...initialHashes][0];
  }
}

const hasViteDepHashMismatch = (): boolean => {
  const currentHashes = getViteDepHashes();
  if (currentHashes.size > 1) return true;
  if (initialViteDepHash && currentHashes.size === 1 && !currentHashes.has(initialViteDepHash)) {
    return true;
  }
  return false;
};

// Resilient lazy import helper for dynamic module loading with automatic retry & visible error fallback
const lazyWithRetry = (componentImport: () => Promise<any>) =>
  lazy(async () => {
    const pageHasAlreadyBeenReloaded = JSON.parse(
      sessionStorage.getItem('page_reloaded_for_chunk_error') || 'false'
    );
    let lastError: any = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const mod = await componentImport();
        if (import.meta.env.DEV && hasViteDepHashMismatch()) {
          const lastHashReload = Number(sessionStorage.getItem('tonjam_vite_hash_reload_ts') || '0');
          if (typeof window !== 'undefined' && Date.now() - lastHashReload > 5000) {
            sessionStorage.setItem('tonjam_vite_hash_reload_ts', String(Date.now()));
            window.location.reload();
            return new Promise(() => {});
          }
          return {
            default: () => (
              <RouteErrorFallback
                onRetry={() => {
                  sessionStorage.setItem('tonjam_vite_hash_reload_ts', '0');
                  window.location.reload();
                }}
              />
            ),
          };
        }
        sessionStorage.setItem('page_reloaded_for_chunk_error', 'false');
        return mod && mod.default ? mod : { default: mod };
      } catch (error: any) {
        lastError = error;
        console.warn(`[lazyWithRetry] Module failed import (attempt ${attempt + 1}/3):`, error);
        await new Promise((resolve) => setTimeout(resolve, 300 * Math.pow(2, attempt)));
      }
    }
    console.error('[lazyWithRetry] Module failed all retry attempts:', lastError);
    if (!pageHasAlreadyBeenReloaded && typeof window !== 'undefined') {
      sessionStorage.setItem('page_reloaded_for_chunk_error', 'true');
      window.location.reload();
      return new Promise(() => {});
    }
    const errObj = lastError instanceof Error ? lastError : new Error(String(lastError?.message || lastError || 'Dynamic module import failed'));
    return {
      default: () => (
        <RouteErrorFallback
          error={errObj}
          onRetry={() => {
            sessionStorage.setItem('page_reloaded_for_chunk_error', 'false');
            window.location.reload();
          }}
        />
      ),
    };
  });

// Primary core pages are directly imported for instant zero-fetch initialization
const Home = HomePage;
const HomeFeed = HomePage;
const Discover = DiscoverPage;
const JamSpace = JamSpacePage;
const Marketplace = MarketplacePage;
const NFTDetail = NFTDetailPage;
const Profile = UserProfilePage;
const EditProfile = lazyWithRetry(() => import('@/pages/EditProfile'));
const UserProfile = UserProfilePage;
const ArtistProfile = lazyWithRetry(() => import('@/pages/ArtistProfile'));
const ArtistDashboard = lazyWithRetry(() => import('@/pages/ArtistDashboard'));
const ArtistStudio = lazyWithRetry(() => import('@/pages/ArtistStudio'));
const Library = LibraryPage;
const DownloadedTracks = lazyWithRetry(() => import('@/pages/Library/DownloadedTracks'));
const LocalTracks = lazyWithRetry(() => import('@/pages/LocalTracks'));
const RecentlyPlayedTracks = lazyWithRetry(() => import('@/pages/Library/RecentlyPlayedTracks'));
const MyNFTTracks = lazyWithRetry(() => import('@/pages/Library/MyNFTTracks'));
const ImportedPlaylists = lazyWithRetry(() => import('@/pages/Library/ImportedPlaylists'));
const Settings = lazyWithRetry(() => import('@/pages/Settings'));
const QueuePage = lazyWithRetry(() => import('@/pages/Queue'));
const Tasks = lazyWithRetry(() => import('@/pages/Tasks'));
const ExploreList = lazyWithRetry(() => import('@/pages/ExploreList'));
const Notifications = NotificationsPage;
const UploadTrack = lazyWithRetry(() => import('@/pages/UploadTrack'));
const CreateAlbum = lazyWithRetry(() => import('@/pages/CreateAlbum').then(m => ({ default: m.CreateAlbum })));
const MintNFT = lazyWithRetry(() => import('@/pages/MintNFT'));
const MyNFTs = lazyWithRetry(() => import('@/pages/MyNFTs'));
const FavoriteTracks = lazyWithRetry(() => import('@/pages/FavoriteTracks'));
const FavoriteArtists = lazyWithRetry(() => import('@/pages/FavoriteArtists'));
const ArtistMinting = lazyWithRetry(() => import('@/pages/ArtistMinting'));
const TrendingNFTs = lazyWithRetry(() => import('@/pages/TrendingNFTs'));
const AuctionScreen = lazyWithRetry(() => import('@/pages/AuctionScreen'));
const GenesisScreen = lazyWithRetry(() => import('@/pages/GenesisScreen'));
const LimitedNFTs = lazyWithRetry(() => import('@/pages/LimitedNFTs'));
const HorizontalCanvas = lazyWithRetry(() => import('@/pages/HorizontalCanvas'));
const StatsPreview = lazyWithRetry(() => import('@/pages/StatsPreview'));
const PlaylistDetail = lazyWithRetry(() => import('@/pages/PlaylistDetail'));
const PostDetail = lazyWithRetry(() => import('@/pages/PostDetail'));
const SocialFeedPage = lazyWithRetry(() => import('@/pages/SocialFeedPage'));
const TrackDetail = lazyWithRetry(() => import('@/pages/TrackDetail'));
const AdminDashboard = lazyWithRetry(() => import('@/pages/AdminDashboard'));
const About = lazyWithRetry(() => import('@/pages/About'));
const Wallet = lazyWithRetry(() => import('@/pages/Wallet'));
const Login = lazyWithRetry(() => import('@/pages/Login'));
const Staking = lazyWithRetry(() => import('@/pages/Staking'));
const DJKrupy = lazyWithRetry(() => import('@/pages/DJKrupy'));
const FollowersFollowing = lazyWithRetry(() => import('@/pages/FollowersFollowing'));
const AlbumDetails = lazyWithRetry(() => import('@/pages/AlbumDetails'));
const Governance = lazyWithRetry(() => import('@/pages/Governance'));
const UIKitShowcase = lazyWithRetry(() => import('@/pages/UIKitShowcase'));
const Dashboard = lazyWithRetry(() => import('@/pages/Dashboard'));
const ArtistOnboarding = lazyWithRetry(() => import('@/pages/ArtistOnboarding'));
const ArtistVerification = lazyWithRetry(() => import('@/pages/ArtistVerification'));
const ArtistAnalytics = lazyWithRetry(() => import('@/pages/ArtistAnalytics'));
const ArtistPortfolio = lazyWithRetry(() => import('@/pages/ArtistPortfolio'));
const NFTLaunchpad = lazyWithRetry(() => import('@/pages/NFTLaunchpad'));
const FanEngagement = lazyWithRetry(() => import('@/pages/FanEngagement'));

const Referrals = lazyWithRetry(() => import('@/pages/Referrals'));
const Collections = lazyWithRetry(() => import('@/pages/Collections'));
const CollectionDetails = lazyWithRetry(() => import('@/pages/CollectionDetails'));
const CollectionScreen = CollectionDetails;
const SpaceRoom = lazyWithRetry(() => import('@/pages/SpaceRoom'));
const LivestreamHub = lazyWithRetry(() => import('@/pages/Livestream').then(m => ({ default: m.LivestreamHub })));
const LivestreamViewer = lazyWithRetry(() => import('@/pages/Livestream/LivestreamViewer').then(m => ({ default: m.LivestreamViewer })));
const LiveStudio = lazyWithRetry(() => import('@/pages/Livestream/LiveStudio').then(m => ({ default: m.LiveStudio })));
const SideDrawerShowcase = lazyWithRetry(() => import('@/pages/SideDrawerShowcase'));
const UnifiedDesignSystem = lazyWithRetry(() => import('@/pages/UnifiedDesignSystem'));
const Partnerships = PartnershipsPage;

const PageWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, x: 20, scale: 0.98 }}
    animate={{ opacity: 1, x: 0, scale: 1 }}
    exit={{ opacity: 0, x: -20, scale: 0.98 }}
    transition={{ 
      duration: 0.4,
      ease: [0.22, 1, 0.36, 1],
      opacity: { duration: 0.3 }
    }}
    className="w-full h-full overflow-x-clip"
  >
    {children}
  </motion.div>
);

const AppRouter: React.FC = () => {
  return <AppRouterContent />;
};

const AppRouterContent: React.FC = () => {
  const { user, userProfile, loading: authLoading } = useAuth();
  const [isBackendLoading, setIsBackendLoading] = useState(true);
  const location = useLocation();

  const isAppLoading = authLoading || isBackendLoading;

  // Initialize proactive data pre-fetching
  useProactivePreloader();

  useEffect(() => {
    // Non-blocking Firebase connection probe in background
    const initBackend = async () => {
      try {
        const checkPromise = (async () => {
          const q = query(collection(db, 'test'), limit(1));
          await getDocs(q);
        })();
        const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 300));
        await Promise.race([checkPromise, timeoutPromise]);
      } catch (error) {
        // App continues gracefully in offline/client mode
      } finally {
        setIsBackendLoading(false);
      }
    };
    initBackend();
  }, []);

  useEffect(() => {
    resolveEndedAuctions();
    const interval = setInterval(() => {
      resolveEndedAuctions();
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <ScrollToTop />
      {isAppLoading ? (
        <LoadingScreen key="loading" />
      ) : (
        <Layout key="app">
          <React.Suspense fallback={<RouteLoadingFallback />}>
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<PageWrapper><Home /></PageWrapper>} />
                  <Route path="/discover" element={<PageWrapper><Discover /></PageWrapper>} />
                  <Route path="/jamspace" element={<PageWrapper><JamSpace /></PageWrapper>} />
                  <Route path="/livestream" element={<PageWrapper><LivestreamHub /></PageWrapper>} />
                  <Route path="/live" element={<PageWrapper><LivestreamHub /></PageWrapper>} />
                  <Route path="/live/:id" element={<PageWrapper><LivestreamViewer /></PageWrapper>} />
                  <Route path="/live-studio" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin', 'collector']}><LiveStudio /></ProtectedRoute></PageWrapper>} />
                  <Route path="/space-room" element={<PageWrapper><SpaceRoom /></PageWrapper>} />
                  <Route path="/space/:id" element={<PageWrapper><SpaceRoom /></PageWrapper>} />
                  <Route path="/marketplace" element={<PageWrapper><Marketplace /></PageWrapper>} />
                  <Route path="/fan-engagement" element={<PageWrapper><FanEngagement /></PageWrapper>} />
                  <Route path="/launchpad" element={<PageWrapper><NFTLaunchpad /></PageWrapper>} />
                  <Route path="/auctions" element={<PageWrapper><AuctionScreen /></PageWrapper>} />
                  <Route path="/genesis-forge" element={<PageWrapper><GenesisScreen /></PageWrapper>} />
                  <Route path="/limited-editions" element={<PageWrapper><LimitedNFTs /></PageWrapper>} />
                  <Route path="/trending-nfts" element={<PageWrapper><TrendingNFTs /></PageWrapper>} />
                  <Route path="/collections" element={<PageWrapper><Collections /></PageWrapper>} />
                  <Route path="/collections/:collectionId" element={<PageWrapper><CollectionDetails /></PageWrapper>} />
                  <Route path="/nft/:id" element={<PageWrapper><NFTDetail /></PageWrapper>} />
                  <Route path="/nft/:nftId" element={<PageWrapper><NFTDetail /></PageWrapper>} />
                  <Route path="/explore/:type" element={<PageWrapper><ExploreList /></PageWrapper>} />
                  <Route path="/profile" element={<PageWrapper><ProtectedRoute><Profile /></ProtectedRoute></PageWrapper>} />
                  <Route path="/edit-profile" element={<PageWrapper><ProtectedRoute><EditProfile /></ProtectedRoute></PageWrapper>} />
                  <Route path="/user/:id" element={<PageWrapper><UserProfile /></PageWrapper>} />
                  <Route path="/artist/:id" element={<PageWrapper><ArtistProfile /></PageWrapper>} />
                  <Route path="/artist-dashboard" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin']}><ArtistDashboard /></ProtectedRoute></PageWrapper>} />
                  <Route path="/artist-studio" element={<PageWrapper><ProtectedRoute><ArtistStudio /></ProtectedRoute></PageWrapper>} />
                  <Route path="/studio" element={<PageWrapper><ProtectedRoute><ArtistStudio /></ProtectedRoute></PageWrapper>} />
                  <Route path="/artist-analytics" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin']}><ArtistAnalytics /></ProtectedRoute></PageWrapper>} />
                  <Route path="/artist-portfolio" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin']}><ArtistPortfolio /></ProtectedRoute></PageWrapper>} />
                  <Route path="/artist-onboarding" element={<PageWrapper><ProtectedRoute><ArtistOnboarding /></ProtectedRoute></PageWrapper>} />
                  <Route path="/artist-verification" element={<PageWrapper><ProtectedRoute><ArtistVerification /></ProtectedRoute></PageWrapper>} />
                  <Route path="/verification" element={<PageWrapper><ProtectedRoute><ArtistVerification /></ProtectedRoute></PageWrapper>} />
                  <Route path="/upload" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin']}><UploadTrack /></ProtectedRoute></PageWrapper>} />
                  <Route path="/create-album" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin']}><CreateAlbum /></ProtectedRoute></PageWrapper>} />
                  <Route path="/album/create" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin']}><CreateAlbum /></ProtectedRoute></PageWrapper>} />
                  <Route path="/mint" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin', 'collector']}><MintNFT /></ProtectedRoute></PageWrapper>} />
                  <Route path="/mint-nft" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin', 'collector']}><MintNFT /></ProtectedRoute></PageWrapper>} />
                  <Route path="/my-nfts" element={<PageWrapper><ProtectedRoute><MyNFTs /></ProtectedRoute></PageWrapper>} />
                  <Route path="/favorite-tracks" element={<PageWrapper><ProtectedRoute><FavoriteTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/favorite-artists" element={<PageWrapper><ProtectedRoute><FavoriteArtists /></ProtectedRoute></PageWrapper>} />
                  <Route path="/artist-minting" element={<PageWrapper><ProtectedRoute allowedRoles={['artist', 'admin', 'collector']}><MintNFT /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library" element={<PageWrapper><ProtectedRoute><Library /></ProtectedRoute></PageWrapper>} />
                  <Route path="/local-tracks" element={<PageWrapper><ProtectedRoute><LocalTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/local" element={<PageWrapper><ProtectedRoute><LocalTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/local-tracks" element={<PageWrapper><ProtectedRoute><LocalTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/downloads" element={<PageWrapper><ProtectedRoute><DownloadedTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/recently-played" element={<PageWrapper><ProtectedRoute><RecentlyPlayedTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/history" element={<PageWrapper><ProtectedRoute><RecentlyPlayedTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/my-nfts" element={<PageWrapper><ProtectedRoute><MyNFTTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/nfts" element={<PageWrapper><ProtectedRoute><MyNFTTracks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/imported-playlists" element={<PageWrapper><ProtectedRoute><ImportedPlaylists /></ProtectedRoute></PageWrapper>} />
                  <Route path="/library/spotify" element={<PageWrapper><ProtectedRoute><ImportedPlaylists /></ProtectedRoute></PageWrapper>} />
                  <Route path="/queue" element={<PageWrapper><QueuePage /></PageWrapper>} />
                  <Route path="/library/queue" element={<PageWrapper><QueuePage /></PageWrapper>} />
                  <Route path="/wallet" element={<PageWrapper><ProtectedRoute><Wallet /></ProtectedRoute></PageWrapper>} />
                  <Route path="/staking" element={<PageWrapper><ProtectedRoute><Staking /></ProtectedRoute></PageWrapper>} />
                  <Route path="/playlist/:id" element={<PageWrapper><PlaylistDetail /></PageWrapper>} />
                  <Route path="/album/:id" element={<PageWrapper><AlbumDetails /></PageWrapper>} />
                  <Route path="/track/:id" element={<PageWrapper><TrackDetail /></PageWrapper>} />
                  <Route path="/settings" element={<PageWrapper><ProtectedRoute><Settings /></ProtectedRoute></PageWrapper>} />
                  <Route path="/tasks" element={<PageWrapper><ProtectedRoute><Tasks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/governance" element={<PageWrapper><Governance /></PageWrapper>} />
                  <Route path="/dj-krupy" element={<PageWrapper><DJKrupy /></PageWrapper>} />
                  <Route path="/notifications" element={<PageWrapper><ProtectedRoute><Notifications /></ProtectedRoute></PageWrapper>} />
                  <Route path="/post/:id" element={<PageWrapper><PostDetail /></PageWrapper>} />
                  <Route path="/social" element={<PageWrapper><SocialFeedPage /></PageWrapper>} />
                  <Route path="/admin" element={<PageWrapper><ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute></PageWrapper>} />
                  <Route path="/about" element={<PageWrapper><About /></PageWrapper>} />
                  <Route path="/canvas" element={<PageWrapper><HorizontalCanvas /></PageWrapper>} />
                  <Route path="/stats" element={<PageWrapper><StatsPreview /></PageWrapper>} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/user/:id/follows/:type" element={<PageWrapper><FollowersFollowing /></PageWrapper>} />
                  <Route path="/user/:id/followers" element={<PageWrapper><FollowersFollowing /></PageWrapper>} />
                  <Route path="/user/:id/following" element={<PageWrapper><FollowersFollowing /></PageWrapper>} />
                  <Route path="/followers" element={<PageWrapper><FollowersFollowing /></PageWrapper>} />
                  <Route path="/following" element={<PageWrapper><FollowersFollowing /></PageWrapper>} />
                  <Route path="/followers-following" element={<PageWrapper><FollowersFollowing /></PageWrapper>} />
                  <Route path="/home" element={<PageWrapper><HomeFeed /></PageWrapper>} />
                  <Route path="/uikit" element={<PageWrapper><UIKitShowcase /></PageWrapper>} />
                  <Route path="/dashboard" element={<PageWrapper><Dashboard /></PageWrapper>} />
                  <Route path="/referrals" element={<PageWrapper><ProtectedRoute><Referrals /></ProtectedRoute></PageWrapper>} />
                  <Route path="/side-drawer" element={<PageWrapper><SideDrawerShowcase /></PageWrapper>} />
                  <Route path="/drawer" element={<PageWrapper><SideDrawerShowcase /></PageWrapper>} />
                  <Route path="/unified-design-system" element={<PageWrapper><UnifiedDesignSystem /></PageWrapper>} />
                  <Route path="/mobile-system" element={<PageWrapper><UnifiedDesignSystem /></PageWrapper>} />
                  <Route path="/figma" element={<PageWrapper><UnifiedDesignSystem /></PageWrapper>} />
                  <Route path="/earn-tj" element={<PageWrapper><ProtectedRoute><Tasks /></ProtectedRoute></PageWrapper>} />
                  <Route path="/partnerships" element={<PageWrapper><Partnerships /></PageWrapper>} />
                  <Route path="/partners" element={<PageWrapper><Partnerships /></PageWrapper>} />
                  <Route path="*" element={<PageWrapper><Home /></PageWrapper>} />
                </Routes>
              </React.Suspense>
        </Layout>
      )}
    </>
  );
};

export default AppRouter;
