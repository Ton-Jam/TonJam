import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUpRight, Search, X } from 'lucide-react';

interface VerticalSectionListModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  items: any[];
  renderItem: (item: any, index: number) => React.ReactNode;
  onOpenFullView?: () => void;
  fullViewLabel?: string;
}

export const VerticalSectionListModal: React.FC<VerticalSectionListModalProps> = ({
  isOpen,
  onClose,
  title,
  items,
  renderItem,
  onOpenFullView,
  fullViewLabel = 'View Page',
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setSearchQuery('');
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const text = [
        item?.title,
        item?.name,
        item?.artist,
        item?.artistName,
        item?.creator,
        item?.genre,
        item?.username,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return text.includes(q);
    });
  }, [items, searchQuery]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md select-none"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            onClose();
          }
        }}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0, y: 180, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 180, scale: 0.98 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-5xl max-h-[88vh] sm:max-h-[84vh] bg-[#0B1424] text-white rounded-t-3xl sm:rounded-2xl flex flex-col overflow-hidden border-0 pb-safe"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-[#07111F]">
            <div className="flex items-baseline gap-2.5 min-w-0">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                {title}
              </h2>
              <span className="text-xs text-[#94A3B8] tabular-nums shrink-0">
                {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onOpenFullView && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullView();
                  }}
                  className="min-h-[36px] px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-[#38BDF8] hover:text-white flex items-center gap-1 transition-colors cursor-pointer border-0 whitespace-nowrap"
                >
                  <span>{fullViewLabel}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white flex items-center justify-center transition-colors cursor-pointer border-0"
                aria-label="Close vertical list"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Search Bar (shown when list has more than 4 items) */}
          {items.length > 4 && (
            <div className="px-4 sm:px-6 pt-3 pb-1 bg-[#0B1424]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Filter ${title.toLowerCase()}...`}
                  aria-label={`Filter ${title}`}
                  className="w-full min-h-[42px] bg-[#102242]/75 focus:bg-[#102242] pl-10 pr-9 py-2 rounded-xl text-xs sm:text-sm text-white placeholder:text-slate-400 outline-none border-0 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-full text-[#94A3B8] hover:text-white bg-transparent border-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Scrollable Grid / List Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 no-scrollbar">
            {filteredItems.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <p className="text-sm font-medium text-[#A8B7CC]">
                  {searchQuery ? `No results matching "${searchQuery}".` : 'No items available in this section.'}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="min-h-[36px] px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-xs font-semibold text-white border-0 cursor-pointer transition-colors"
                  >
                    Clear Search
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4 justify-items-center">
                {filteredItems.map((item, idx) => (
                  <div key={item.id || item.uid || item.songId || idx} className="w-full flex justify-center">
                    {renderItem(item, idx)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default VerticalSectionListModal;
