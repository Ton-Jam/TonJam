import React from "react";
import { motion } from "motion/react";
import { useHorizontalDragScroll } from "@/hooks/useHorizontalDragScroll";

export const CATEGORIES = ["All", "Music", "NFTs", "Artists"] as const;
export type HomeCategory = (typeof CATEGORIES)[number];

interface HomeGenreFilterBarProps {
  activeCategory?: string;
  onSelectCategory?: (category: string) => void;
}

export const HomeGenreFilterBar: React.FC<HomeGenreFilterBarProps> = ({
  activeCategory = "All",
  onSelectCategory,
}) => {
  const [internalCategory, setInternalCategory] = React.useState("All");
  const currentCategory = onSelectCategory ? activeCategory : internalCategory;

  const { scrollRef, handlers } = useHorizontalDragScroll<HTMLDivElement>();

  const handleSelect = (category: string) => {
    if (onSelectCategory) {
      onSelectCategory(category);
    } else {
      setInternalCategory(category);
    }
  };

  return (
    <section className="w-full py-1 text-left">
      <div
        ref={scrollRef}
        {...handlers}
        className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 px-3 sm:px-5 after:content-[''] after:shrink-0 after:w-1 w-full snap-x snap-mandatory overscroll-x-contain select-none touch-pan-x"
        style={{ scrollBehavior: "smooth", overscrollBehaviorX: "contain" }}
      >
        {CATEGORIES.map((category) => {
          const isSelected = currentCategory === category;
          return (
            <motion.button
              key={category}
              whileTap={{ scale: 0.95 }}
              onClick={() => handleSelect(category)}
              aria-pressed={isSelected}
              className={`filter-btn filter-silver-border border shrink-0 snap-start px-4 py-1.5 min-h-[36px] rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer outline-none whitespace-nowrap ${
                isSelected
                  ? "active bg-[#00A3FF] border-[#00A3FF] text-white"
                  : "bg-transparent border-[rgba(192,192,192,0.22)] text-[var(--tj-text-secondary,#B4BECE)] hover:text-white hover:bg-white/[0.06] hover:border-white/45"
              }`}
            >
              {category}
            </motion.button>
          );
        })}
      </div>
    </section>
  );
};

export default HomeGenreFilterBar;

