import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { Home, Search, Radio, Headphones, ShoppingBag } from 'lucide-react';
import { useAudio } from '@/contexts/AudioContext';

export type TabId = 
  | 'home' 
  | 'search' 
  | 'jamspace' 
  | 'library'
  | 'marketplace'
  | 'wallet' 
  | 'profile' 
  | 'jamup' 
  | 'discover';

export interface TabItem {
  id: TabId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: string | number }>;
  path: string;
  badge?: string | number;
}

export interface BottomNavigationProps {
  activeTab?: TabId;
  onTabChange?: (id: TabId) => void;
  badges?: Partial<Record<TabId, string | number>>;
  isHidden?: boolean;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
}

const TonJamNavIcon: React.FC<{ className?: string; strokeWidth?: string | number }> = ({
  className = '',
  strokeWidth = 2.25,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`w-6 h-6 ${className}`}
    aria-hidden="true"
  >
    <polygon points="12 2.5 21 7.8 12 21.5 3 7.8 12 2.5" />
    <path d="M8.5 9.5L12 15.5L15.5 9.5" />
    <line x1="6.5" y1="8.2" x2="17.5" y2="8.2" />
  </svg>
);

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  activeTab,
  onTabChange,
  badges = {},
  isHidden = false,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { isFullPlayerOpen, setFullPlayerOpen } = useAudio();

  const tabs: TabItem[] = [
    { id: 'home', label: 'Home', icon: TonJamNavIcon, path: '/', badge: badges.home },
    { id: 'search', label: 'Search', icon: Search, path: '/discover', badge: badges.search ?? badges.discover },
    { id: 'jamspace', label: 'JamSpace', icon: Radio, path: '/jamspace', badge: badges.jamspace },
    { id: 'library', label: 'Library', icon: Headphones, path: '/library', badge: badges.library },
    { id: 'marketplace', label: 'Marketplace', icon: ShoppingBag, path: '/marketplace', badge: badges.marketplace },
  ];

  const currentTab = React.useMemo<TabId>(() => {
    if (activeTab) {
      if (activeTab === 'discover') return 'search';
      if (activeTab === 'jamup') return 'home';
      return activeTab;
    }
    const path = location.pathname;
    if (path === '/') return 'home';
    if (path === '/discover' || path === '/search') return 'search';
    if (path.startsWith('/jamspace')) return 'jamspace';
    if (path.startsWith('/library')) return 'library';
    if (path.startsWith('/marketplace')) return 'marketplace';
    if (path.startsWith('/wallet')) return 'wallet';
    if (path.startsWith('/profile') || path.startsWith('/user/')) return 'profile';
    return 'home';
  }, [activeTab, location.pathname]);

  const [ripples, setRipples] = useState<Record<string, Ripple[]>>({});

  const triggerRipple = (tabId: string, event: React.MouseEvent<HTMLButtonElement> | React.TouchEvent<HTMLButtonElement>) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    
    let clientX = 0;
    let clientY = 0;
    
    if ('touches' in event) {
      if (event.touches.length > 0) {
        clientX = event.touches[0].clientX;
        clientY = event.touches[0].clientY;
      } else {
        return;
      }
    } else {
      clientX = event.clientX;
      clientY = event.clientY;
    }
    
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    
    const newRipple: Ripple = {
      id: Math.random() + Date.now(),
      x,
      y,
    };
    
    setRipples((prev) => ({
      ...prev,
      [tabId]: [...(prev[tabId] || []), newRipple],
    }));
  };

  const clearRipple = (tabId: string, rippleId: number) => {
    setRipples((prev) => ({
      ...prev,
      [tabId]: (prev[tabId] || []).filter((r) => r.id !== rippleId),
    }));
  };

  const handleTabClick = (tab: TabItem) => {
    if (isFullPlayerOpen && setFullPlayerOpen) {
      setFullPlayerOpen(false);
    }
    if (onTabChange) {
      onTabChange(tab.id);
    }
    navigate(tab.path);
  };

  return (
    <nav 
      id="tonjam-bottom-navigation"
      className={`fixed bottom-0 left-0 right-0 z-50 tj-glass-panel pb-[env(safe-area-inset-bottom,0px)] select-none transition-transform duration-200 ${
        isHidden ? 'translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
      style={{
        background: 'linear-gradient(180deg, rgba(16, 20, 29, 0.84) 0%, rgba(9, 11, 16, 0.9) 100%)',
        backdropFilter: 'blur(22px) saturate(165%)',
        WebkitBackdropFilter: 'blur(22px) saturate(165%)',
      }}
      aria-label="Bottom Navigation"
    >
      {/* Electric Blue Neon Gradient Top Divider */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 h-[1px] tj-neon-line opacity-85" />

      <div className="w-full max-w-full h-[var(--tj-nav-height,64px)] px-1 min-[360px]:px-2 pl-[max(0.25rem,env(safe-area-inset-left,0px))] pr-[max(0.25rem,env(safe-area-inset-right,0px))] flex items-center justify-around relative">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = currentTab === tab.id;
          const isBrandTab = tab.id === 'home';

          return (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab)}
              onMouseDown={(e) => triggerRipple(tab.id, e)}
              onTouchStart={(e) => triggerRipple(tab.id, e)}
              className="flex flex-col items-center justify-center flex-1 h-full min-h-[44px] min-w-0 relative cursor-pointer group overflow-hidden border-none bg-transparent active:scale-95 transition-transform"
              aria-label={tab.label}
              aria-current={isActive ? 'page' : undefined}
            >
              {/* Active Electric Blue Neon Top Glow Indicator */}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 w-10 h-[2.5px] rounded-full shadow-[0_0_12px_rgba(0,212,255,0.85)]"
                  style={{
                    background: 'linear-gradient(90deg, #0066FF 0%, #00D4FF 100%)',
                  }}
                />
              )}

              {/* Native-like Ripple Container */}
              <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-[2px]">
                {(ripples[tab.id] || []).map((ripple) => (
                  <motion.span
                    key={ripple.id}
                    initial={{ scale: 0, opacity: 0.28 }}
                    animate={{ scale: 4, opacity: 0 }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                    onAnimationComplete={() => clearRipple(tab.id, ripple.id)}
                    className="absolute bg-[#00A3FF]/30 rounded-full pointer-events-none"
                    style={{
                      top: ripple.y - 20,
                      left: ripple.x - 20,
                      width: 40,
                      height: 40,
                    }}
                  />
                ))}
              </div>

              {/* Icon Container with consistent scaling and stroke density */}
              <div
                className={`relative pointer-events-none flex items-center justify-center shrink-0 rounded-xl transition-all ${
                  isBrandTab ? 'w-8 h-7' : 'w-8 h-6'
                } ${isActive ? 'bg-[#00A3FF]/15 shadow-[0_0_14px_rgba(0,163,255,0.22)]' : ''}`}
              >
                <motion.div
                  animate={{
                    scale: isActive ? 1.06 : 1.0,
                    y: isActive ? -1 : 0,
                  }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className={`flex items-center justify-center w-full h-full ${
                    isActive
                      ? 'text-[#00D4FF] drop-shadow-[0_0_8px_rgba(0,212,255,0.5)]'
                      : isBrandTab
                      ? 'text-[#B4BECE] group-hover:text-white'
                      : 'text-[#8A94A6] group-hover:text-[#D5DCE6]'
                  } transition-colors`}
                >
                  <Icon
                    className={`${isBrandTab ? 'w-6 h-6' : 'w-5 h-5'} shrink-0 [vector-effect:non-scaling-stroke] [shape-rendering:geometricPrecision]`}
                    strokeWidth={isActive ? 2.75 : 2.25}
                  />
                </motion.div>

                {/* Status Badges */}
                {tab.badge && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-1.5 -right-2 bg-red-500 text-white font-bold text-[8px] h-4 min-w-4 px-1 rounded-full flex items-center justify-center pointer-events-none"
                  >
                    {tab.badge}
                  </motion.span>
                )}
              </div>

              {/* Text label */}
              <span
                className={`text-[9px] min-[360px]:text-[10px] font-medium tracking-tight mt-0.5 transition-colors pointer-events-none truncate max-w-full px-0.5 ${
                  isActive
                    ? 'text-[#38BDF8] font-bold'
                    : isBrandTab
                    ? 'text-[#B4BECE] group-hover:text-white'
                    : 'text-[#8A94A6] group-hover:text-[#D5DCE6]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNavigation;
