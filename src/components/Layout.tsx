import React, { useState, useEffect, useRef, useMemo } from 'react';
import ErrorBoundary from '@/components/ErrorBoundary';
import { useI18n } from '@/contexts/I18nContext';
import { getTonBalance } from '@/services/tonService';
import { NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import { BackButton } from '@/components/BackButton';
import { 
  MagnifyingGlassIcon, 
  AdjustmentsHorizontalIcon,
  BellIcon,
  WalletIcon,
  UserIcon,
  FunnelIcon,
  ClockIcon,
  ArrowTrendingUpIcon,
  ArrowRightIcon,
  XMarkIcon,
  ArrowLeftIcon,
  ChevronRightIcon,
  HomeIcon,
  PaperAirplaneIcon,
  RectangleStackIcon,
  ShoppingBagIcon,
  Squares2X2Icon,
  ShieldCheckIcon,
  Cog6ToothIcon,
  ArrowRightOnRectangleIcon,
  ArrowUpTrayIcon,
  PlusCircleIcon,
  PlusIcon,
  StarIcon,
  TicketIcon,
  SparklesIcon,
  UserGroupIcon
} from '@heroicons/react/24/outline';
import { Sparkles as SparklesLucide, History, X, Rocket, Heart } from 'lucide-react';
import { APP_LOGO, TJ_COIN_ICON, TON_LOGO, JAM_PRICE_USD } from '@/constants';
import { useAudio, useUserRole } from '@/contexts/AudioContext';
import { useAuth } from '@/contexts/AuthContext';
import { useTonPrice } from '@/contexts/TonPriceContext';
import { useWallet } from '@/contexts/WalletContext';
import { TonConnectButton, useTonConnectUI, useTonAddress } from '@tonconnect/ui-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import BottomNavigation from '@/components/layout/BottomNavigation';
import { useModal } from '@/components/layout/ModalProvider';
import { SideDrawer } from '@/components/drawer';
import MiniPlayer from './player/MiniPlayer';
import PlayerScreen from './player/PlayerScreen';
import AddToPlaylistModal from './AddToPlaylistModal';
import TrackOptionsModal from './TrackOptionsModal';
import NFTOptionsModal from './NFTOptionsModal';
import PostModal from './PostModal';
import { SearchBar } from './SearchBar';
import { ModeToggle } from './ModeToggle';
import { NotificationBell } from './NotificationBell';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton';
import { OfflineIndicator } from '@/components/pwa/OfflineIndicator';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import CreatePlaylistModal from './CreatePlaylistModal';
import { FilterSection } from './FilterSection';
import AuthModal from './AuthModal';
import { Button } from "@/components/ui/button"
import { ButtonGroupInput } from './ButtonGroupInput';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator";
import { TestnetHubModal } from './TestnetHubModal';
import { 
  Tooltip, 
  TooltipContent, 
  TooltipProvider, 
  TooltipTrigger 
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();

  const isHome = location.pathname === '/';
  const isTasks = location.pathname === '/tasks';
  const isMarketplace = location.pathname.startsWith('/marketplace');
  const isJamspace = location.pathname.startsWith('/jamspace');
  const isLibrary = location.pathname.startsWith('/library');
  const isExplore = location.pathname.startsWith('/explore');
  const isDiscover = location.pathname === '/discover';
  const isSearch = location.pathname === '/search';
  const isArtistProfile = location.pathname.startsWith('/artist/') || location.pathname === '/artist';
  const isUserProfile = location.pathname.startsWith('/user/') || location.pathname === '/profile';
  const isPostDetail = location.pathname.startsWith('/post/');
  const isTrendingNFTs = location.pathname === '/trending-nfts';

  const isNotifications = location.pathname === '/notifications';
  const isWallet = location.pathname === '/wallet';
  const isProfile = location.pathname === '/profile' || location.pathname.startsWith('/profile/');
  const isSettings = location.pathname === '/settings';
  const isGovernance = location.pathname.startsWith('/governance');
  const isAdmin = location.pathname.startsWith('/admin');
  const isLoginPage = location.pathname === '/login';
  const isDJKrupy = location.pathname === '/dj-krupy';

    const { 
    currentTrack, 
    isFullPlayerOpen, 
    userProfile, 
    searchQuery, 
    setSearchQuery, 
    allTracks, 
    allNFTs, 
    artists, 
    firestoreUsers,
    playTrack,
    isCreatePlaylistModalOpen, 
    setIsCreatePlaylistModalOpen, 
    isDiscoverFiltersOpen, 
    setIsDiscoverFiltersOpen,
    isHeaderSearchOpen,
    setIsHeaderSearchOpen,
    playlists,
    marketplaceFilters,
    setMarketplaceFilters,
    jamspaceFilters,
    setJamspaceFilters,
    discoverFilters,
    setDiscoverFilters,
    trackToAddToPlaylist,
    setTrackToAddToPlaylist,
    optionsTrack,
    optionsCallbacks,
    setOptionsTrack,
    createPost,
    headerTitle,
    setFullPlayerOpen,
    addNotification
  } = useAudio();

  const safeSearchQuery = typeof searchQuery === 'string' ? searchQuery : '';

  const { user, signInWithGoogle, signOut } = useAuth();
  const { price: tonPriceData, loading: tonPriceLoading } = useTonPrice();
  const { evmAddress, isEvmConnected, disconnectWallet: disconnectWalletContext } = useWallet();
  const [tonConnectUI] = useTonConnectUI();
  const userAddress = useTonAddress();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [isTippingModalOpen, setIsTippingModalOpen] = useState(false);
  const [isTestnetModalOpen, setIsTestnetModalOpen] = useState(false);
  const [tonBalance, setTonBalance] = useState<number | null>(null);
  const { isModalOpen: isModalProviderOpen } = useModal();
  const [isDomModalOpen, setIsDomModalOpen] = useState(false);

  useEffect(() => {
    if (userAddress) {
      getTonBalance(userAddress).then(setTonBalance);
    }
  }, [userAddress]);

  useEffect(() => {
    const handleTippingState = (e: any) => {
      setIsTippingModalOpen(e.detail.open);
    };
    const handleOpenDrawer = () => setIsMobileSidebarOpen(true);
    const handleAuctionEndingSoon = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (addNotification && detail?.title) {
        addNotification(`Auction ending soon: "${detail.title}" has under 60s left.`, 'info');
      }
    };
    const handleAuctionSettled = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (addNotification && detail?.title) {
        const msg =
          detail.outcome === 'settled'
            ? `Auction settled for "${detail.title}" on TON Testnet.`
            : `Auction ended for "${detail.title}" with no bids.`;
        addNotification(msg, 'success');
      }
    };

    window.addEventListener('tippingModalState', handleTippingState as EventListener);
    window.addEventListener('openTonJamDrawer', handleOpenDrawer);
    window.addEventListener('tonjam:auction-ending-soon', handleAuctionEndingSoon);
    window.addEventListener('tonjam:auction-settled', handleAuctionSettled);
    return () => {
      window.removeEventListener('tippingModalState', handleTippingState as EventListener);
      window.removeEventListener('openTonJamDrawer', handleOpenDrawer);
      window.removeEventListener('tonjam:auction-ending-soon', handleAuctionEndingSoon);
      window.removeEventListener('tonjam:auction-settled', handleAuctionSettled);
    };
  }, [addNotification]);

  // Edge swipe gesture to slide open side drawer on mobile
  useEffect(() => {
    let startX = 0;
    let startY = 0;

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.changedTouches.length > 0) {
        const endX = e.changedTouches[0].clientX;
        const endY = e.changedTouches[0].clientY;
        const diffX = endX - startX;
        const diffY = Math.abs(endY - startY);

        const windowWidth = window.innerWidth;
        if ((startX > windowWidth - 36 && diffX < -50) || (startX < 32 && diffX > 60)) {
          if (diffY < 50) {
            setIsMobileSidebarOpen(true);
          }
        }
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, []);


  const filteredResults = useMemo(() => {
    if (!safeSearchQuery.trim()) return null;

    const query = safeSearchQuery.toLowerCase().trim();
    
    const sortFn = (a: string, b: string) => {
      const aLower = a.toLowerCase();
      const bLower = b.toLowerCase();
      if (aLower.startsWith(query) && !bLower.startsWith(query)) return -1;
      if (!aLower.startsWith(query) && bLower.startsWith(query)) return 1;
      return aLower.localeCompare(bLower);
    };

    const tracks = allTracks.filter(t => 
      (t.title || '').toLowerCase().includes(query) || 
      (t.artist || '').toLowerCase().includes(query)
    ).sort((a, b) => sortFn(a.title, b.title)).slice(0, 5);

    const nfts = allNFTs.filter(n => 
      (n.title || '').toLowerCase().includes(query) || 
      n.artist?.toLowerCase().includes(query)
    ).sort((a, b) => sortFn(a.title, b.title)).slice(0, 5);

    const filteredArtists = artists.filter(a => 
      (a.name || '').toLowerCase().includes(query)
    ).sort((a, b) => sortFn(a.name, b.name)).slice(0, 5);

    const users = firestoreUsers.filter(u => 
      (u.name || '').toLowerCase().includes(query) ||
      (u.username || '').toLowerCase().includes(query)
    ).sort((a, b) => sortFn(a.name || a.username || '', b.name || b.username || '')).slice(0, 5);

    const filteredPlaylists = playlists.filter(p => 
      (p.title || '').toLowerCase().includes(query)
    ).sort((a, b) => sortFn(a.title, b.title)).slice(0, 5);

    return { tracks, nfts, artists: filteredArtists, users, playlists: filteredPlaylists };
  }, [searchQuery, allTracks, allNFTs, artists, firestoreUsers, playlists]);
  const artistId = location.pathname.split('/')[2];
  const activeArtist = useMemo(() => artists.find(a => a.uid === artistId), [artists, artistId]);
  
  const [isMobileNavHidden, setIsMobileNavHidden] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const isMobileNavHiddenRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    isMobileNavHiddenRef.current = false;
    setIsMobileNavHidden(false);
    lastScrollYRef.current = typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0;
  }, [location.pathname]);

  // Detect any open page-level, Radix dialog/sheet, or TON Connect modals in the DOM
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const isElementHidden = (el: Element): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.getAttribute('aria-hidden') === 'true') return true;
      if (el.getAttribute('data-state') === 'closed') return true;
      const cls = typeof el.className === 'string' ? el.className : '';
      if (cls.includes('pointer-events-none') || cls.includes('hidden')) return true;
      if (
        el.id === 'tonjam-bottom-navigation' ||
        el.id === 'tonjam-mini-player' ||
        el.id === 'tonjam-dropped-down-player' ||
        el.closest('#tonjam-bottom-navigation, #tonjam-mini-player, #tonjam-dropped-down-player, [data-sonner-toaster]')
      ) {
        return true;
      }
      if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0' || style.pointerEvents === 'none') {
          return true;
        }
      }
      return false;
    };

    const detectOpenDomModal = (): boolean => {
      const explicitModalSelector = [
        'dialog[open]',
        '[role="dialog"]',
        '[role="alertdialog"]',
        '[aria-modal="true"]',
        '[data-slot="dialog-content"]',
        '[data-slot="alert-dialog-content"]',
        '[data-slot="sheet-content"]',
        'tc-modal',
        '[data-tc-modal]',
        '.protected-route-loading-overlay',
      ].join(', ');

      const explicitMatches = document.querySelectorAll(explicitModalSelector);
      for (const el of explicitMatches) {
        if (!isElementHidden(el)) {
          return true;
        }
      }

      // Check full-screen fixed overlays with modal-level z-index (z-50+ / z-[...]), ignoring ambient pointer-events-none glows
      const fixedOverlays = document.querySelectorAll('.fixed.inset-0');
      for (const el of fixedOverlays) {
        if (isElementHidden(el)) continue;
        const cls = el instanceof HTMLElement && typeof el.className === 'string' ? el.className : '';
        const zMatch = cls.match(/\bz-(?:(\d+)|\[(\d+)\])/);
        const zVal = zMatch ? Number(zMatch[1] || zMatch[2]) : 0;
        if (zVal >= 50) {
          return true;
        }
      }

      return false;
    };

    const updateDomModalState = () => {
      const open = detectOpenDomModal();
      setIsDomModalOpen((prev) => (prev === open ? prev : open));
    };

    updateDomModalState();

    const observer = new MutationObserver(() => {
      updateDomModalState();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open', 'data-state', 'aria-hidden', 'aria-modal', 'class', 'style'],
    });

    return () => observer.disconnect();
  }, []);

  const isAnyModalOpen =
    isFullPlayerOpen ||
    isAuthModalOpen ||
    isTippingModalOpen ||
    isTestnetModalOpen ||
    isPostModalOpen ||
    isCreatePlaylistModalOpen ||
    isDiscoverFiltersOpen ||
    isMobileSidebarOpen ||
    Boolean(optionsTrack) ||
    Boolean(trackToAddToPlaylist) ||
    isModalProviderOpen ||
    isDomModalOpen;

  const lastScrollYRef = useRef(0);
  const [activeFilterSubMenu, setActiveFilterSubMenu] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    const saved = localStorage.getItem('tonjam_search_history') || localStorage.getItem('recentSearches');
    return saved ? JSON.parse(saved) : [];
  });
  const trendingTopics = useMemo(() => {
    const topTracks = allTracks.sort((a, b) => (b.playCount || 0) - (a.playCount || 0)).slice(0, 3).map(t => t.title);
    const topArtists = artists.sort((a, b) => b.followers - a.followers).slice(0, 2).map(a => a.name);
    return [...topTracks, ...topArtists];
  }, [allTracks, artists]);

  const saveRecentSearch = (query: string) => {
    if (!query || !query.trim()) return;
    const q = query.trim();
    const updated = [q, ...recentSearches.filter(s => s !== q)].slice(0, 10);
    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
    localStorage.setItem('tonjam_search_history', JSON.stringify(updated));
  };

  const removeRecentSearch = (query: string) => {
    const updated = recentSearches.filter(s => s !== query);
    setRecentSearches(updated);
    localStorage.setItem('recentSearches', JSON.stringify(updated));
    localStorage.setItem('tonjam_search_history', JSON.stringify(updated));
  };
  
  
  const getSearchPlaceholder = () => {
    const path = location.pathname;
    if (path.startsWith('/marketplace')) return 'Scan Network Protocols (NFTs)...';
    if (path.startsWith('/jamspace')) return 'Search Live Nodes & Sessions...';
    if (path.startsWith('/library')) return 'Search Your Frequencies...';
    if (path.startsWith('/profile')) return 'Search Releases & Activity...';
    if (path.startsWith('/artist-dashboard')) return 'Search Your Catalog & Stats...';
    if (path.startsWith('/discover')) return 'Search Artists, Users, Playlists, Vibes...';
    if (path.startsWith('/wallet')) return 'Search Transactions...';
    return 'Search tracks, artists, users, NFTs...';
  };

  const handleSearch = (e: any) => {
    e?.preventDefault?.();
    if (safeSearchQuery.trim()) {
      saveRecentSearch(safeSearchQuery.trim());
      navigate(`/discover?search=${encodeURIComponent(safeSearchQuery.trim())}`);
      setIsSearchOpen(false);
    }
  };

  const handleSuggestionClick = (query: string) => {
    setSearchQuery(query);
    saveRecentSearch(query);
    navigate(`/discover?search=${encodeURIComponent(query)}`);
    setIsSearchOpen(false);
  };

  useEffect(() => {
    if (isFullPlayerOpen) {
      isMobileNavHiddenRef.current = false;
      setIsMobileNavHidden(false);
      document.documentElement.style.setProperty('--header-height', '64px');
    }
  }, [isFullPlayerOpen]);

  useEffect(() => {
    const HIDE_DELTA = 18;
    const SHOW_DELTA = 14;
    const TOP_REVEAL_Y = 32;
    const MIN_HIDE_Y = 80;
    const BOTTOM_GUARD_PX = 24;

    const updateNavVisibility = () => {
      scrollRafRef.current = null;
      const rawScrollY = window.scrollY || document.documentElement.scrollTop || 0;
      const currentScrollY = Math.max(0, rawScrollY);
      const maxScrollY = Math.max(
        0,
        (document.documentElement.scrollHeight || 0) - window.innerHeight
      );

      // Ignore rubber-band / overscroll bounce at the bottom edge so the bar doesn't flicker
      if (maxScrollY > 0 && currentScrollY >= maxScrollY - BOTTOM_GUARD_PX) {
        lastScrollYRef.current = currentScrollY;
        return;
      }

      const prevScrollY = lastScrollYRef.current;
      const delta = currentScrollY - prevScrollY;

      let nextHidden = isMobileNavHiddenRef.current;
      if (currentScrollY <= TOP_REVEAL_Y) {
        nextHidden = false;
        lastScrollYRef.current = currentScrollY;
      } else if (delta >= HIDE_DELTA && currentScrollY > MIN_HIDE_Y) {
        nextHidden = true;
        lastScrollYRef.current = currentScrollY;
      } else if (delta <= -SHOW_DELTA) {
        nextHidden = false;
        lastScrollYRef.current = currentScrollY;
      }

      if (nextHidden !== isMobileNavHiddenRef.current) {
        isMobileNavHiddenRef.current = nextHidden;
        setIsMobileNavHidden(nextHidden);
      }
    };

    const handleScroll = () => {
      if (scrollRafRef.current !== null) return;
      scrollRafRef.current = window.requestAnimationFrame(updateNavVisibility);
    };

    lastScrollYRef.current = Math.max(0, window.scrollY || 0);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollRafRef.current !== null) {
        window.cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
    };
  }, []);

  const optionsNFT = useMemo(() => {
    if (!optionsTrack || !optionsTrack.isNFT) return null;
    return allNFTs.find(n => n.id === optionsTrack.id || n.trackId === optionsTrack.id) || {
      id: optionsTrack.id,
      trackId: optionsTrack.id,
      title: optionsTrack.title,
      owner: 'Unknown',
      creator: optionsTrack.artist,
      artist: optionsTrack.artist,
      artistId: optionsTrack.artistId,
      price: optionsTrack.price || '0',
      imageUrl: optionsTrack.coverUrl,
      edition: optionsTrack.rarity || 'Common',
    } as any;
  }, [optionsTrack, allNFTs]);

  // $TJ Balance display for Home Header & pulse animation on update
  const rawTjVal = userProfile?.tjBalance ?? userProfile?.jamBalance;
  const [isTjPulsing, setIsTjPulsing] = useState(false);
  const prevTjValRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (typeof rawTjVal === 'number') {
      if (prevTjValRef.current !== undefined && prevTjValRef.current !== rawTjVal) {
        setIsTjPulsing(true);
        const timer = setTimeout(() => setIsTjPulsing(false), 1200);
        prevTjValRef.current = rawTjVal;
        return () => clearTimeout(timer);
      }
      prevTjValRef.current = rawTjVal;
    }
  }, [rawTjVal]);

  const displayTj = useMemo(() => {
    if (typeof rawTjVal === 'number' && rawTjVal > 0) {
      if (rawTjVal >= 10000) {
        return `${(rawTjVal / 1000).toFixed(0)}k TJ`;
      }
      if (rawTjVal >= 1000) {
        return `${(rawTjVal / 1000).toFixed(1)}k TJ`;
      }
      return `${rawTjVal} TJ`;
    }
    return '$TJ';
  }, [rawTjVal]);

  return (
    <TooltipProvider>
      {isLoginPage ? (
        <main className="min-h-screen w-full bg-background relative overflow-hidden">
          {children}
        </main>
      ) : (
        <div className="flex min-h-[100dvh] w-full bg-transparent text-foreground relative overflow-x-clip">
          {/* Ambient Background Effects — Deep Charcoal with Restrained Electric Blue Glow */}
      <div 
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden" 
        style={{
          background: "radial-gradient(circle at 14% 12%, rgba(0, 149, 255, 0.09) 0%, transparent 42%), radial-gradient(circle at 86% 84%, rgba(0, 212, 255, 0.06) 0%, transparent 45%), linear-gradient(180deg, #10131B 0%, #080A0F 100%)"
        }}
      />

      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:bg-primary focus:text-primary-foreground focus:px-2 focus:py-2 focus:rounded-md focus:font-bold">
        Skip to content
      </a>

      {/* Sidebar - Desktop Translucent Frosted Charcoal Glass */}
      {!isPostDetail && (
        <ErrorBoundary>
          <aside
            className="hidden lg:flex fixed top-0 left-0 bottom-0 w-64 tj-glass-panel flex-col p-4 z-50 overflow-y-auto transition-colors duration-300"
            aria-label="Main Sidebar"
          >
            <SidebarContent user={user} userProfile={userProfile} signOut={signOut} onOpenTestnetModal={() => setIsTestnetModalOpen(true)} />
          </aside>
        </ErrorBoundary>
      )}

      {/* Sidebar - Mobile Side Navigation Drawer */}
      <SideDrawer
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <ErrorBoundary>
        <main id="main-content" className={`w-full flex-1 pt-0 ${isPostDetail ? '' : 'lg:w-[calc(100%-16rem)] lg:ml-64'} relative z-10 ${isSearch ? 'overflow-visible' : 'overflow-x-clip'} ${isDJKrupy ? '' : 'pb-40'} min-h-screen`}>
          {/* Static (Scroll-away) Global Header */}
          {isHome && !isAuthModalOpen && !isTippingModalOpen && !isDJKrupy && !isLoginPage && (
            <motion.header
              className="relative w-full z-30 h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between bg-transparent backdrop-blur-none backdrop-filter-none border-0 shadow-none"
              style={{
                background: "var(--tj-header-bg, transparent)",
                backdropFilter: "none",
                WebkitBackdropFilter: "none",
                borderBottom: "none",
              }}
            >
              {/* LEFT: TonJam Brand */}
              <div className="flex items-center gap-1 sm:gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button 
                      type="button"
                      onClick={() => navigate('/')}
                      className="flex items-center gap-2 p-1 px-1.5 rounded-full hover:bg-white/5 active:scale-95 transition-all flex-shrink-0 cursor-pointer border-none outline-none group"
                      aria-label="TonJam Home"
                    >
                      <span className="font-black text-base sm:text-lg tracking-tight text-white select-none">
                        TonJam
                      </span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">TonJam Home</TooltipContent>
                </Tooltip>
              </div>

              {/* RIGHT: [ $TJ ] [ 🔔 ] [ Profile Avatar -> Opens Drawer ] */}
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {/* $TJ Coin / Earn Control */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <motion.button
                      type="button"
                      onClick={() => navigate('/tasks')}
                      animate={isTjPulsing ? {
                        scale: [1, 1.08, 0.96, 1.04, 1],
                        backgroundColor: [
                          'rgba(24, 28, 38, 0.72)',
                          'rgba(0, 163, 255, 0.25)',
                          'rgba(0, 163, 255, 0.15)',
                          'rgba(24, 28, 38, 0.72)'
                        ]
                      } : {}}
                      transition={{ duration: 0.8, ease: "easeInOut" }}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="tj-glass-pill min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-1.5 flex items-center gap-1.5 rounded-full text-xs font-bold text-white cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] select-none shrink-0"
                      aria-label="Open Earn TJ daily tasks"
                    >
                      <motion.img
                        src={TJ_COIN_ICON}
                        alt="$TJ"
                        animate={isTjPulsing ? { rotate: [0, -15, 15, -8, 0], scale: [1, 1.25, 1] } : {}}
                        transition={{ duration: 0.8, ease: "easeInOut" }}
                        className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0 filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
                      />
                      <span className={cn(
                        "font-mono font-bold tracking-tight text-xs sm:text-sm transition-colors duration-300",
                        isTjPulsing ? "text-cyan-200" : "text-[#38BDF8]"
                      )}>
                        {displayTj}
                      </span>
                    </motion.button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">Open Earn TJ daily tasks</TooltipContent>
                </Tooltip>

                {/* PWA Install Button */}
                <PWAInstallButton className="hidden md:flex" />

                {/* Notifications */}
                <NotificationBell />

                {/* Profile Avatar Button -> Opens Side Drawer */}
                {user ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button 
                        type="button"
                        onClick={() => setIsMobileSidebarOpen(true)}
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center p-0.5 rounded-full transition-all hover:scale-105 active:scale-95 outline-none border-none shrink-0 cursor-pointer"
                        aria-label="Open Navigation Drawer"
                      >
                        <Avatar className="w-8 h-8 rounded-full flex-shrink-0 bg-neutral-900 ring-2 ring-white/10 hover:ring-[#00B4D8]/60 transition-all">
                          <AvatarImage 
                            src={userProfile?.avatar || user.photoURL || ''} 
                            alt={user.displayName || 'Profile'} 
                            className="object-cover rounded-full" 
                          />
                          <AvatarFallback className="bg-[#0088CC]/20 text-[#00B4D8] rounded-full text-[10px] font-black">
                            {user.displayName ? user.displayName.slice(0, 2).toUpperCase() : (userProfile?.username ? userProfile.username.slice(0, 2).toUpperCase() : 'TJ')}
                          </AvatarFallback>
                        </Avatar>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Open Navigation Drawer</TooltipContent>
                  </Tooltip>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button 
                        type="button"
                        onClick={() => setIsMobileSidebarOpen(true)}
                        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center bg-white/5 hover:bg-white/10 active:scale-95 text-zinc-300 hover:text-white transition-all border-none outline-none cursor-pointer shrink-0"
                        aria-label="Open Navigation Drawer"
                      >
                        <UserIcon className="h-4 w-4" strokeWidth={2.2} />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">Open Navigation Drawer</TooltipContent>
                  </Tooltip>
                )}
              </div>
            </motion.header>
          )}
          <div className={`w-full max-w-full ${isSearch ? 'overflow-visible' : 'overflow-x-clip'}`}>
            {children}
          </div>
        </main>
      </ErrorBoundary>

      {/* Audio Player Container */}
      <ErrorBoundary>
        <div className="relative">
          {currentTrack && !isDJKrupy && !isPostDetail && !isTasks && !isAnyModalOpen && (
            <MiniPlayer isMobileNavHidden={isMobileNavHidden || location.pathname.startsWith('/track/') || location.pathname.startsWith('/nft/') || location.pathname.startsWith('/mint') || isSettings || isAdmin} />
          )}
          
          <AnimatePresence>
            {isFullPlayerOpen && <PlayerScreen />}
          </AnimatePresence>
        </div>
      </ErrorBoundary>

      {trackToAddToPlaylist && (
        <AddToPlaylistModal 
          track={trackToAddToPlaylist} 
          onClose={() => setTrackToAddToPlaylist(null)} 
        />
      )}

      {optionsTrack && !optionsNFT && (
        <TrackOptionsModal 
          track={optionsTrack} 
          onClose={() => setOptionsTrack(null)} 
          onRemove={optionsCallbacks?.onRemove}
        />
      )}

      {optionsTrack && optionsNFT && (
        <NFTOptionsModal
          nft={optionsNFT}
          onClose={() => setOptionsTrack(null)}
        />
      )}

      <CreatePlaylistModal isOpen={isCreatePlaylistModalOpen} onClose={() => setIsCreatePlaylistModalOpen(false)} />
      
      <FilterSection 
        isOpen={isDiscoverFiltersOpen}
        onOpenChange={setIsDiscoverFiltersOpen}
        activeFilter={isMarketplace ? 'nfts' : isDiscover ? 'tracks' : 'all'}
        setActiveFilter={() => {}} 
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        sortOption={isMarketplace ? marketplaceFilters.sortBy : isDiscover ? discoverFilters.sortBy : 'newest'}
        setSortOption={(opt) => {
          if (isMarketplace) setMarketplaceFilters(prev => ({ ...prev, sortBy: opt }));
          if (isDiscover) setDiscoverFilters(prev => ({ ...prev, sortBy: opt }));
        }}
        filters={{
          priceRange: isMarketplace ? marketplaceFilters.priceRange : undefined,
          setPriceRange: isMarketplace ? ((range) => setMarketplaceFilters(prev => ({ ...prev, priceRange: range }))) : undefined,
          rarity: isMarketplace ? marketplaceFilters.rarity : undefined,
          setRarity: isMarketplace ? ((rarity) => setMarketplaceFilters(prev => ({ ...prev, rarity }))) : undefined,
          status: isMarketplace ? marketplaceFilters.status : undefined,
          setStatus: isMarketplace ? ((status) => setMarketplaceFilters(prev => ({ ...prev, status }))) : undefined,
          selectedGenres: isMarketplace ? [marketplaceFilters.genre] : isDiscover ? [discoverFilters.genre] : undefined,
          setSelectedGenres: isMarketplace 
            ? ((genres) => setMarketplaceFilters(prev => ({ ...prev, genre: genres[0] || 'All' }))) 
            : isDiscover 
              ? ((genres) => setDiscoverFilters(prev => ({ ...prev, genre: genres[0] || 'All' }))) 
              : undefined,
          bpmRange: isDiscover ? discoverFilters.bpmRange : undefined,
          setBpmRange: isDiscover ? ((range) => setDiscoverFilters(prev => ({ ...prev, bpmRange: range }))) : undefined,
          selectedMoods: isDiscover ? discoverFilters.selectedMoods : undefined,
          setSelectedMoods: isDiscover ? ((moods) => setDiscoverFilters(prev => ({ ...prev, selectedMoods: moods }))) : undefined,
          onlyVerified: isDiscover ? discoverFilters.onlyVerified : undefined,
          setOnlyVerified: isDiscover ? ((v) => setDiscoverFilters(prev => ({ ...prev, onlyVerified: v }))) : undefined,
        }}
      />
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <TestnetHubModal isOpen={isTestnetModalOpen} onClose={() => setIsTestnetModalOpen(false)} />
      <AnimatePresence>
        {isPostModalOpen && (
          <PostModal 
            onClose={() => setIsPostModalOpen(false)} 
            onSubmit={(content, mediaUrl, trackId) => {
              createPost({ content, imageUrl: mediaUrl, trackId });
              setIsPostModalOpen(false);
            }} 
          />
        )}
      </AnimatePresence>
      <ErrorBoundary>
        <div className="lg:hidden">
          {/* Mobile Navigation */}
          {!isPostDetail && !isDJKrupy && !isAnyModalOpen && (
            <BottomNavigation
              isHidden={isMobileNavHidden || location.pathname.startsWith('/track/') || location.pathname.startsWith('/nft/') || location.pathname.startsWith('/mint') || isSettings || isAdmin}
            />
          )}
        </div>
      </ErrorBoundary>

      {/* Offline Connectivity Indicator */}
      <OfflineIndicator />
    </div>
    )}
    </TooltipProvider>
  );
};

const SidebarContent = ({ user, userProfile, signOut, onNavigate, onOpenTestnetModal }: { user: any; userProfile: any; signOut: () => void; onNavigate?: () => void; onOpenTestnetModal?: () => void }) => {
  const { isArtist, isAdmin } = useUserRole();
  const { t } = useI18n();

  return (
  <>
    <div className="flex items-center justify-between mb-6 px-2">
      <Link to="/" onClick={onNavigate} className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm" aria-label="TonJam Home">
        <motion.img 
          layoutId="app-logo"
          src={APP_LOGO} 
          alt="" 
          className="w-[40px] h-[40px] object-contain" 
          aria-hidden="true" 
        />
        <span className="font-bold text-lg tracking-tight text-foreground uppercase">TonJam</span>
      </Link>
      <div className="flex items-center gap-2">
        <ModeToggle />
      </div>
    </div>

    {/* Install App Button in Sidebar */}
    <PWAInstallButton className="w-full justify-center mb-3" />

    {user && (
      <Link 
        to="/profile" 
        onClick={onNavigate}
        className="flex items-center gap-3 p-3 mb-6 rounded-xl tj-glass-panel tj-neon-border hover:bg-[#1E2433]/80 transition-all group"
      >
        <Avatar className="w-10 h-10 rounded-full ring-2 ring-[#00A3FF]/35 group-hover:ring-[#00D4FF]/70 transition-all">
          <AvatarImage src={userProfile?.avatar || user.photoURL || ''} alt="" className="object-cover rounded-full" />
          <AvatarFallback className="bg-[#00A3FF]/15 text-[#38BDF8] rounded-full text-xs font-bold">
            {user.displayName ? user.displayName.slice(0, 2).toUpperCase() : '??'}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-col min-w-0">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Session Active</span>
          <span className="text-xs font-black tracking-tighter truncate text-white group-hover:text-[#38BDF8] transition-colors">{user.displayName}</span>
        </div>
        <ChevronRightIcon className="w-4 h-4 ml-auto text-slate-400 group-hover:text-[#00D4FF] transition-colors" />
      </Link>
    )}

    <nav className="flex-1 space-y-2" aria-label="Main Navigation">
      <NavItem to="/" icon={HomeIcon} label={t('nav.home')} onClick={onNavigate} />
      <NavItem to="/discover" icon={MagnifyingGlassIcon} label={t('nav.discover')} onClick={onNavigate} />
      <NavItem to="/dj-krupy" icon={SparklesLucide} label="DJ Krupy AI" onClick={onNavigate} className="text-[#38BDF8] bg-[#00A3FF]/10 border border-[#00A3FF]/25" />
      <NavItem to="/jamspace" icon={PaperAirplaneIcon} label={t('nav.jamspace')} onClick={onNavigate} />
      <NavItem to="/auctions" icon={StarIcon} label={t('nav.auctions')} onClick={onNavigate} />
      <NavItem to="/genesis-forge" icon={TicketIcon} label={t('nav.genesis')} onClick={onNavigate} />
      <NavItem to="/library" icon={RectangleStackIcon} label={t('nav.library')} onClick={onNavigate} />
      <NavItem to="/marketplace" icon={ShoppingBagIcon} label={t('nav.marketplace')} onClick={onNavigate} />
      <NavItem to="/fan-engagement" icon={Heart} label="Fan Engagement" onClick={onNavigate} />
      <NavItem to="/launchpad" icon={Rocket} label={t('nav.launchpad')} onClick={onNavigate} />
      <NavItem to="/referrals" icon={UserGroupIcon} label={t('nav.referrals')} onClick={onNavigate} />
      
      <div className="pt-4 pb-4">
        <p className="px-4 text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] mb-3">{t('nav.account')}</p>
        {(isArtist || isAdmin || userProfile?.isVerifiedArtist) && (
          <NavItem to={`/artist/${userProfile?.uid}`} icon={UserIcon} label={t('nav.artist_profile')} onClick={onNavigate} />
        )}
        {(isArtist || isAdmin || userProfile?.isVerifiedArtist) && (
          <NavItem to="/artist-dashboard" icon={Squares2X2Icon} label={t('nav.artist_dashboard')} onClick={onNavigate} />
        )}
        {(isArtist || isAdmin || userProfile?.isVerifiedArtist) && (
          <NavItem to="/artist-portfolio" icon={SparklesIcon} label={t('nav.portfolio')} onClick={onNavigate} />
        )}
        {isAdmin && (
          <NavItem to="/admin" icon={ShieldCheckIcon} label={t('nav.admin_console')} onClick={onNavigate} />
        )}
        <NavItem to="/profile" icon={UserIcon} label={t('nav.user_profile')} onClick={onNavigate} />
        <NavItem to="/my-nfts" icon={TicketIcon} label={t('nav.my_nfts')} onClick={onNavigate} />
        <NavItem to="/wallet" icon={WalletIcon} label={t('nav.wallet')} onClick={onNavigate} />
        <NavItem to="/governance" icon={ShieldCheckIcon} label={t('nav.governance')} onClick={onNavigate} />
        <NavItem to="/staking" icon={ArrowTrendingUpIcon} label={t('nav.staking')} onClick={onNavigate} />
        <NavItem to="/about" icon={ShieldCheckIcon} label={t('nav.about')} onClick={onNavigate} />
        <NavItem to="/settings" icon={Cog6ToothIcon} label={t('nav.settings')} onClick={onNavigate} />
        {user && (
          <button 
            onClick={async () => {
              await signOut();
              toast.success('Signed out successfully');
              onNavigate?.();
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-[4px] text-muted-foreground/60 hover:text-destructive hover:bg-destructive/10 transition-all group mt-2 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500"
            aria-label="Sign Out"
          >
            <ArrowRightOnRectangleIcon className="h-4 w-4 group-hover:scale-110 transition-transform" />
            <span className="text-[10px] uppercase font-bold tracking-widest text-left">{t('nav.sign_out')}</span>
          </button>
        )}
      </div>

      <div className="pt-2 pb-1">
        <NavItem to="/artist-studio" icon={SparklesIcon} label="Artist Studio" onClick={onNavigate} />
      </div>

      {(isArtist || isAdmin || userProfile?.isVerifiedArtist || userProfile?.role === 'artist') ? (
        <div className="pt-2 space-y-2">
          <Link 
            to="/artist-dashboard"
            onClick={onNavigate}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg tj-neon-btn font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF]"
            aria-label="Creator Dashboard"
          >
            <Squares2X2Icon className="h-4 w-4" />
            <span className="text-[10px] uppercase font-bold tracking-widest">Creator Dashboard</span>
          </Link>

          <Link 
            to="/upload"
            onClick={onNavigate}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg tj-glass-pill text-slate-200 font-bold hover:text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] text-left"
            aria-label="Upload new track"
          >
            <ArrowUpTrayIcon className="h-4 w-4 text-[#38BDF8]" />
            <span className="text-[10px] uppercase font-bold tracking-widest">{t('nav.upload_track')}</span>
          </Link>
          
          <Link 
            to="/mint"
            onClick={onNavigate}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg tj-glass-pill text-slate-200 font-bold hover:text-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF] text-left"
            aria-label="Mint new NFT"
          >
            <PlusCircleIcon className="h-4 w-4 text-[#38BDF8]" />
            <span className="text-[10px] uppercase font-bold tracking-widest">{t('nav.mint_nft')}</span>
          </Link>
        </div>
      ) : (
        <div className="pt-2">
          <Link 
            to="/artist-onboarding"
            onClick={onNavigate}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg tj-neon-btn font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00D4FF]"
            aria-label="Become a Creator"
          >
            <StarIcon className="h-4 w-4" />
            <span className="text-[10px] uppercase font-bold tracking-widest">Become a Creator</span>
          </Link>
        </div>
      )}

      {/* TJ Coin Price Widget — Frosted Charcoal Glass with Neon Border */}
      <div className="mt-2 p-3 rounded-xl tj-glass-panel tj-neon-border space-y-2" role="complementary" aria-label="Token Price Info">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src={TJ_COIN_ICON} alt="JAM Token" className="w-9 h-9 object-contain filter drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]" />
            <div>
              <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{t('nav.jam_price')}</p>
              <p className="text-sm font-bold text-white tracking-tighter">${JAM_PRICE_USD.toFixed(3)}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[9px] font-bold text-[#38BDF8] uppercase tracking-widest" aria-label="Token symbol">JAM</p>
          </div>
        </div>
        
        <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
          <div>
            <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest">{t('nav.your_balance')}</p>
            <p className="text-sm font-bold text-[#38BDF8] tracking-tighter">{parseFloat(String(userProfile?.jamBalance || '0')).toLocaleString()} JAM</p>
          </div>
          <Link to="/wallet" className="p-2.5 rounded-full tj-neon-btn hover:scale-105 transition-transform">
            <PlusCircleIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* TON Testnet Sandbox Indicator Widget */}
      <button
        type="button"
        onClick={() => {
          if (onNavigate) onNavigate();
          if (onOpenTestnetModal) onOpenTestnetModal();
        }}
        className="mt-2 w-full p-2.5 rounded-xl tj-glass-panel border border-emerald-400/25 hover:border-emerald-400/55 text-left transition-all cursor-pointer flex items-center justify-between group active:scale-98"
      >
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
          <div>
            <p className="text-[9px] font-mono font-bold text-emerald-400 uppercase tracking-wider">TON Testnet Active</p>
            <p className="text-[10px] text-slate-400 font-medium">Faucet & Smart Contracts</p>
          </div>
        </div>
        <span className="text-xs text-emerald-400 font-bold group-hover:translate-x-0.5 transition-transform font-mono">→</span>
      </button>
    </nav>
  </>
);
};

function NavItem({ to, icon: Icon, label, onClick, className = "" }: { to: string; icon: any; label: string; onClick?: () => void; className?: string }) {
  return (
    <NavLink 
      to={to} 
      onClick={onClick}
      className={({ isActive }) => `
        flex items-center gap-3 px-3.5 py-2.5 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#00D4FF]
        ${isActive ? 'tj-neon-active text-white font-semibold' : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'}
        ${className}
      `}
    >
      {({ isActive }) => (
        <>
          <Icon className={`h-4 w-4 transition-all ${isActive ? 'text-[#00D4FF] scale-105' : 'text-slate-400'}`} strokeWidth={isActive ? 2.6 : 2} />
          <span className="text-[10px] uppercase font-bold tracking-widest">{label}</span>
        </>
      )}
    </NavLink>
  );
}

function MobileNavItem({ to, icon: Icon, label, onClick }: { to: string; icon: any; label: string; onClick?: () => void }) {
  return (
    <NavLink 
      to={to} 
      aria-label={label}
      onClick={onClick}
      className={({ isActive }) => `
        flex-1 flex flex-col items-center justify-center transition-all gap-1 h-full min-h-[48px] py-1 select-none active:scale-95
        ${isActive ? 'text-blue-500 font-bold' : 'text-white/90 hover:text-white'}
      `}
    >
      {({ isActive }) => (
        <>
          <Icon className={`h-[21px] w-[21px] transition-transform ${isActive ? 'text-blue-500 scale-105' : 'text-white/90 group-hover:text-white'}`} strokeWidth={isActive ? 3.5 : 3} />
          <span className={`text-[9px] font-['Poppins',sans-serif] font-medium uppercase tracking-wider transition-colors ${isActive ? 'text-blue-500 font-bold' : 'text-white/90'}`}>{label}</span>
        </>
      )}
    </NavLink>
  );
}

export default Layout; 