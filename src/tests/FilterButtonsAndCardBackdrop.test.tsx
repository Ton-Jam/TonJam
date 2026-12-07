import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { FilterPill } from '@/components/marketplace/FilterPill';
import { HomeGenreFilterBar } from '@/components/home/HomeGenreFilterBar';
import { CategoryFilters } from '@/pages/Marketplace/sections/CategoryFilters';
import { QuickFilters } from '@/components/search/QuickFilters';
import { MemoryRouter } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { JamFeedHeader } from '@/components/jamspace/JamFeedHeader';
import { CategoryChips } from '@/pages/JamSpace/sections/CategoryChips';
import { PageHeader } from '@/components/layout/PageHeader';

describe('Global Filter Buttons Outline Style, Compact JamSpace Filters & Borderless Card Backdrop Removal', () => {
  it('defines 1px subtle silver outline rules for inactive filters and card backdrop-filter: none rules in src/index.css', () => {
    const cssPath = path.resolve(process.cwd(), 'src/index.css');
    const cssContent = fs.readFileSync(cssPath, 'utf-8');

    expect(cssContent).toContain('--filter-border: 1px solid rgba(192, 192, 192, 0.22);');
    expect(cssContent).toContain('.border-silver-2');
    expect(cssContent).toContain('border: 1px solid rgba(192, 192, 192, 0.22) !important;');
    expect(cssContent).toContain('background-color: transparent;');
    expect(cssContent).toContain('backdrop-filter: none !important;');
    expect(cssContent).toContain('-webkit-backdrop-filter: none !important;');
  });

  it('applies outline styling on inactive FilterPill, HomeGenreFilterBar, CategoryFilters, and QuickFilters buttons while keeping active pills filled', () => {
    const { rerender } = render(
      <FilterPill label="All NFTs" active={false} onClick={vi.fn()} />
    );
    const pill = screen.getByRole('button', { name: 'All NFTs' });
    expect(pill.className).toContain('filter-silver-border');
    expect(pill.className).toContain('border');
    expect(pill.className).toContain('bg-transparent');

    rerender(<FilterPill label="All NFTs" active={true} onClick={vi.fn()} />);
    const activePill = screen.getByRole('button', { name: 'All NFTs' });
    expect(activePill.className).toContain('bg-[#00A3FF]');

    rerender(<HomeGenreFilterBar activeCategory="All" onSelectCategory={vi.fn()} />);
    const inactiveHomeFilter = screen.getByRole('button', { name: 'Music' });
    expect(inactiveHomeFilter.className).toContain('filter-silver-border');
    expect(inactiveHomeFilter.className).toContain('bg-transparent');
    expect(screen.getByRole('button', { name: 'All' }).className).toContain('bg-[#00A3FF]');

    rerender(
      <CategoryFilters
        categories={['All', 'Electronic']}
        activeCategory="All"
        onSelectCategory={vi.fn()}
      />
    );
    const catFilter = screen.getByRole('button', { name: 'Filter by Electronic' });
    expect(catFilter.className).toContain('filter-silver-border');
    expect(catFilter.className).toContain('bg-transparent');

    rerender(<QuickFilters activeFilter="all" onFilterChange={vi.fn()} />);
    const quickFilter = screen.getByRole('button', { name: 'Tracks' });
    expect(quickFilter.className).toContain('filter-silver-border');
    expect(quickFilter.className).toContain('bg-transparent');
  });

  it('renders compacted outline filter buttons in JamSpace JamFeedHeader and CategoryChips', () => {
    const { container: jamHeaderContainer } = render(
      <>
        <JamFeedHeader
          activeTab="for-you"
          onTabChange={vi.fn()}
          contentFilter="all"
          onContentFilterChange={vi.fn()}
          onRefresh={vi.fn()}
          isRefreshing={false}
        />
        <CategoryChips
          categories={['All', 'Artists', 'Drops']}
          activeCategory="All"
          onSelectCategory={vi.fn()}
        />
      </>
    );

    const jamFilterSection = jamHeaderContainer.firstElementChild as HTMLElement;
    expect(jamFilterSection.className).toContain('bg-[#0B0D12]');
    expect(jamFilterSection.className).not.toContain('bg-transparent');
    expect(jamFilterSection.className).toContain('backdrop-blur-none');
    expect(jamFilterSection.className).toContain('backdrop-filter-none');
    expect(jamFilterSection.className).not.toContain('backdrop-blur-md');
    expect(jamFilterSection.className).not.toContain('bg-[#060D1C]/90');

    const tracksChip = screen.getByRole('button', { name: 'Tracks' });
    expect(tracksChip.className).toContain('h-7');
    expect(tracksChip.className).toContain('min-h-[28px]');
    expect(tracksChip.className).toContain('px-2.5');
    expect(tracksChip.className).toContain('text-[11px]');
    expect(tracksChip.className).toContain('bg-transparent');
    expect(tracksChip.className).toContain('border');

    const dropsChip = screen.getByRole('button', { name: 'Drops' });
    expect(dropsChip.className).toContain('h-7');
    expect(dropsChip.className).toContain('min-h-[28px]');
    expect(dropsChip.className).toContain('px-2.5');
    expect(dropsChip.className).toContain('text-[11px]');
    expect(dropsChip.className).toContain('bg-transparent');
    expect(dropsChip.className).toContain('border');

    const jamSpaceSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/JamSpace/index.tsx'), 'utf-8');
    expect(jamSpaceSrc).toContain('h-7 min-h-[28px] px-2.5 py-0.5 rounded-full bg-[#00A3FF]');
    expect(jamSpaceSrc).toContain('text-[11px] font-bold leading-none');

    const { container: pageHeaderContainer } = render(
      <MemoryRouter>
        <PageHeader title="JamSpace" showBack={false} />
      </MemoryRouter>
    );
    const pageHeader = pageHeaderContainer.querySelector('header');
    expect(pageHeader).not.toBeNull();
    expect(pageHeader!.className).toContain('relative');
    expect(pageHeader!.className).not.toContain('sticky');
    expect(pageHeader!.className).not.toContain('fixed');

    const layoutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Layout.tsx'), 'utf-8');
    expect(layoutSrc).toContain('Static (Scroll-away) Global Header');
    expect(layoutSrc).toContain('className="relative w-full z-30 h-14 sm:h-16 px-4 sm:px-6 flex items-center justify-between bg-transparent backdrop-blur-none backdrop-filter-none border-0 shadow-none"');
  });

  it('ensures global Card component explicitly disables backdrop-filter and removes outer card borders', () => {
    render(<Card data-testid="global-card">Card Content</Card>);
    const card = screen.getByTestId('global-card');
    expect(card.className).toContain('backdrop-blur-none');
    expect(card.style.backdropFilter).toBe('none');
    expect(card.style.borderStyle).toBe('none');
  });

  it('configures edge-to-edge horizontal scrolling on filter pill bars', () => {
    const { container: homeContainer } = render(
      <HomeGenreFilterBar activeCategory="All" onSelectCategory={vi.fn()} />
    );
    const homeScroll = homeContainer.querySelector('.overflow-x-auto');
    expect(homeScroll).not.toBeNull();
    expect(homeScroll!.className).toContain('w-full');
    expect(homeScroll!.className).toContain('px-3');
    expect(homeScroll!.className).toContain('touch-pan-x');

    const { container: quickContainer } = render(
      <QuickFilters activeFilter="all" onFilterChange={vi.fn()} />
    );
    const quickScroll = quickContainer.querySelector('.overflow-x-auto');
    expect(quickScroll).not.toBeNull();
    expect(quickScroll!.className).toContain('w-full');
    expect(quickScroll!.className).toContain('px-3');
    expect(quickScroll!.className).toContain('touch-pan-x');

    const { container: catContainer } = render(
      <CategoryFilters
        categories={['All', 'Electronic']}
        activeCategory="All"
        onSelectCategory={vi.fn()}
      />
    );
    const catScroll = catContainer.querySelector('[aria-label="NFT category filters"]');
    expect(catScroll).not.toBeNull();
    expect(catScroll!.className).toContain('overflow-x-auto');
    expect(catScroll!.className).toContain('px-3');
    expect(catScroll!.className).toContain('touch-pan-x');

    const discoverSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Discover.tsx'), 'utf-8');
    expect(discoverSrc).toContain('overflow-x-auto no-scrollbar -mx-3 px-3');

    const marketplaceSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Marketplace/index.tsx'), 'utf-8');
    expect(marketplaceSrc).toContain('overflow-x-auto no-scrollbar scrollbar-none -mx-3 px-3 sm:-mx-4 sm:px-4');

    const settingsSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Settings.tsx'), 'utf-8');
    expect(settingsSrc).toContain('-mx-3 px-3 sm:-mx-6 sm:px-6 overflow-x-auto');

    const librarySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Library/index.tsx'), 'utf-8');
    expect(librarySrc).toContain('overflow-x-auto pb-1 scrollbar-none snap-x -mx-2 px-2');
  });
});
