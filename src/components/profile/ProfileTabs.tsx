import React, { useRef, useEffect } from 'react';
import { motion } from 'motion/react';

interface ProfileTabsProps {
  activeTab: string;
  onChangeTab: (tabId: string) => void;
  tabs?: { id: string; label: string }[];
}

export const ProfileTabs: React.FC<ProfileTabsProps> = ({ activeTab, onChangeTab, tabs: customTabs }) => {
  const defaultTabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'analytics', label: 'Artist Analytics' },
    { id: 'tracks', label: 'Tracks' },
    { id: 'nfts', label: 'NFTs' },
    { id: 'playlists', label: 'Playlists' },
    { id: 'activity', label: 'Activity' },
    { id: 'following', label: 'Following' },
    { id: 'about', label: 'About' },
  ];

  const tabs = customTabs || defaultTabs;

  const containerRef = useRef<HTMLDivElement>(null);

  // Center active tab on mobile scroll
  useEffect(() => {
    const activeElement = document.getElementById(`tab-trigger-${activeTab}`);
    if (activeElement && containerRef.current) {
      const container = containerRef.current;
      const scrollLeft = activeElement.offsetLeft - container.offsetWidth / 2 + activeElement.offsetWidth / 2;
      container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    }
  }, [activeTab]);

  return (
    <div 
      ref={containerRef}
      className="w-full flex gap-1.5 overflow-x-auto no-scrollbar py-2 px-1 select-none scroll-smooth"
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            id={`tab-trigger-${tab.id}`}
            onClick={() => onChangeTab(tab.id)}
            aria-pressed={isActive}
            className={`relative min-h-[40px] px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00A3FF] cursor-pointer whitespace-nowrap shrink-0 z-10 ${
              isActive
                ? 'bg-[#00A3FF] text-white border-0'
                : 'filter-silver-border bg-transparent border border-[rgba(192,192,192,0.22)] text-zinc-400 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            {/* Animated Tab Indicator */}
            {isActive && (
              <motion.div
                layoutId="activeTabPill"
                className="absolute inset-0 bg-[#00A3FF] rounded-full -z-10"
                transition={{ type: 'spring', stiffness: 350, damping: 30 }}
              />
            )}
            
            <span className={isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
