import React, { useState } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import { FeedTab } from '@/hooks/useJamSpaceFeed';

export type FeedContentFilter = 'all' | 'tracks' | 'nfts' | 'media' | 'quotes';

interface JamFeedHeaderProps {
  activeTab: FeedTab;
  onTabChange: (tab: FeedTab) => void;
  contentFilter?: FeedContentFilter;
  onContentFilterChange?: (filter: FeedContentFilter) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  hasNewPosts?: boolean;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

const FILTER_OPTIONS: { id: FeedContentFilter; label: string }[] = [
  { id: 'all', label: 'All Signals' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'nfts', label: 'NFT Drops' },
  { id: 'media', label: 'Media' },
  { id: 'quotes', label: 'Quotes' }
];

export const JamFeedHeader: React.FC<JamFeedHeaderProps> = ({
  activeTab,
  onTabChange,
  contentFilter = 'all',
  onContentFilterChange,
  onRefresh,
  isRefreshing,
  hasNewPosts = false,
  searchQuery = '',
  onSearchChange
}) => {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  return (
    <div
      style={{ backgroundColor: 'var(--tj-color-bg-primary, #0B0D12)' }}
      className="sticky top-0 z-30 -mx-3 sm:-mx-4 px-3 sm:px-4 bg-[#0B0D12] backdrop-blur-none backdrop-filter-none pt-1.5 pb-2 space-y-2 border-0"
    >
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        {/* Primary Feed Tabs: For You & Following */}
        <div className="flex items-center gap-1 p-0.5 bg-[#0B172E] rounded-full">
          <button
            type="button"
            onClick={() => onTabChange('for-you')}
            aria-pressed={activeTab === 'for-you'}
            className={`min-h-[34px] px-3.5 text-xs font-bold rounded-full transition-colors cursor-pointer border-0 whitespace-nowrap ${
              activeTab === 'for-you'
                ? 'bg-[#00A3FF] text-white'
                : 'text-[#94A3B8] hover:text-white bg-transparent'
            }`}
          >
            For You
          </button>

          <button
            type="button"
            onClick={() => onTabChange('following')}
            aria-pressed={activeTab === 'following'}
            className={`min-h-[34px] px-3.5 text-xs font-bold rounded-full transition-colors cursor-pointer border-0 whitespace-nowrap ${
              activeTab === 'following'
                ? 'bg-[#00A3FF] text-white'
                : 'text-[#94A3B8] hover:text-white bg-transparent'
            }`}
          >
            Following
          </button>
        </div>

        {/* Search & Refresh Actions */}
        <div className="flex items-center gap-2">
          {onSearchChange && (
            <>
              {/* Desktop inline search */}
              <div className="relative hidden sm:block w-56 lg:w-64">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8] pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search posts, #tags..."
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  aria-label="Search JamSpace posts"
                  className="w-full min-h-[44px] bg-[#0B172E] pl-10 pr-9 py-2 rounded-full text-xs text-white placeholder:text-slate-400 outline-none focus:bg-[#102242] transition-colors border-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#94A3B8] hover:text-white rounded-full border-0 bg-transparent cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Mobile search toggle */}
              <button
                type="button"
                onClick={() => setMobileSearchOpen((prev) => !prev)}
                aria-label={mobileSearchOpen ? 'Close search' : 'Search JamSpace posts'}
                className={`sm:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full transition-colors cursor-pointer border-0 ${
                  mobileSearchOpen || searchQuery
                    ? 'bg-[#00A3FF]/18 text-[#00A3FF]'
                    : 'bg-[#0B172E] text-[#94A3B8] hover:bg-[#102242] hover:text-white'
                }`}
              >
                {mobileSearchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-[#94A3B8] hover:text-white bg-[#0B172E] hover:bg-[#102242] transition-colors cursor-pointer active:scale-95 disabled:opacity-50 border-0"
            title="Refresh Feed"
            aria-label="Refresh feed"
          >
            <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-[#00A3FF]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Mobile Expandable Search Bar */}
      {onSearchChange && (mobileSearchOpen || searchQuery.length > 0) && (
        <div className="sm:hidden relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94A3B8] pointer-events-none" />
          <input
            type="text"
            placeholder="Search posts, creators, #tags..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Mobile search JamSpace posts"
            className="w-full min-h-[44px] bg-[#0B172E] pl-10 pr-10 py-2 rounded-full text-xs text-white placeholder:text-slate-400 outline-none focus:bg-[#102242] transition-colors border-0"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear mobile search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-[#94A3B8] hover:text-white rounded-full border-0 bg-transparent cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Horizontal Content Filter Chips */}
      {onContentFilterChange && (
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
          {FILTER_OPTIONS.map((opt) => {
            const isActive = contentFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onContentFilterChange(opt.id)}
                aria-pressed={isActive}
                className={`filter-btn filter-silver-border border shrink-0 h-7 min-h-[28px] px-2.5 py-0.5 rounded-full text-[11px] font-semibold leading-none tracking-tight transition-colors cursor-pointer whitespace-nowrap active:scale-95 ${
                  isActive
                    ? 'active bg-[#00A3FF] border-[#00A3FF] text-white'
                    : 'bg-transparent border-[rgba(192,192,192,0.22)] text-[#94A3B8] hover:bg-white/[0.06] hover:border-white/45 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {/* New Posts Realtime Action */}
      {hasNewPosts && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onRefresh}
            className="min-h-[40px] px-4 py-1.5 rounded-full bg-[#00A3FF] hover:bg-[#24B8FF] text-white text-xs font-bold flex items-center gap-1.5 active:scale-95 transition-colors cursor-pointer border-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>New posts · Tap to refresh</span>
          </button>
        </div>
      )}
    </div>
  );
};


