import React from 'react';

interface CategoryChipsProps {
  categories: string[];
  activeCategory: string;
  onSelectCategory: (category: string) => void;
}

export const CategoryChips: React.FC<CategoryChipsProps> = ({
  categories,
  activeCategory,
  onSelectCategory
}) => {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-extrabold uppercase tracking-widest text-zinc-400">Filter Channels</h3>
      </div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none snap-x -mx-4 px-4 after:content-[''] after:shrink-0 after:w-1 touch-pan-x">
        {categories.map((cat) => {
          const isActive = cat === activeCategory;
          return (
            <button
              key={cat}
              onClick={() => onSelectCategory(cat)}
              aria-pressed={isActive}
              className={`filter-btn filter-chip filter-silver-border border-silver-2 border flex-shrink-0 snap-start h-7 min-h-[28px] px-2.5 py-0.5 text-[11px] font-semibold leading-none rounded-full cursor-pointer transition-all select-none active:scale-95 ${
                isActive
                  ? 'active bg-[#00A3FF] border-[#00A3FF] text-white shadow-none'
                  : 'bg-transparent border-[rgba(192,192,192,0.22)] text-[#C2C7CD] hover:text-white hover:bg-white/[0.06] hover:border-white/45'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>
    </div>
  );
};

