import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';

const readFile = (relPath: string) => fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf-8');

describe('Smooth Scrolling Across TonJam Screens', () => {
  it('configures smooth scrolling and removes paint-blocking fixed body background in index.css', () => {
    const css = readFile('src/index.css');
    expect(css).toContain('scroll-behavior: smooth;');
    expect(css).toContain('-webkit-overflow-scrolling: touch;');
    expect(css).toContain('overscroll-behavior-x: contain;');
    expect(css).toContain('overscroll-behavior-y: contain;');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).not.toContain('background-attachment: fixed;');
  });

  it('avoids overflow-x-hidden scroll traps and redundant scroll-state churn in Layout and PageLayout', () => {
    const layoutSrc = readFile('src/components/Layout.tsx');
    const pageLayoutSrc = readFile('src/components/layout/PageLayout.tsx');

    expect(layoutSrc).toContain('overflow-x-clip');
    expect(layoutSrc).not.toContain('setIsFabActive');
    expect(layoutSrc).not.toContain('setIsCompact');
    expect(layoutSrc).toContain('delta >= 6');

    expect(pageLayoutSrc).toContain('overflow-x-clip');
    expect(pageLayoutSrc).not.toContain('overflow-x-hidden');
  });

  it('uses passive touch listeners and conditional transform on HomePullToRefresh', () => {
    const ptrSrc = readFile('src/components/home/HomePullToRefresh.tsx');
    expect(ptrSrc).toContain("el.addEventListener('touchmove', onTouchMove, { passive: true })");
    expect(ptrSrc).not.toContain('{ passive: false }');
    expect(ptrSrc).toContain('pullDistance > 0 ? `translateY(${pullDistance}px)` : undefined');
  });

  it('uses instant scroll restoration and respects early user scroll in ScrollToTop', () => {
    const scrollToTopSrc = readFile('src/components/ScrollToTop.tsx');
    expect(scrollToTopSrc).toContain("behavior: 'instant' as ScrollBehavior");
    expect(scrollToTopSrc).toContain('if (userScrolled) return;');
  });

  it('keeps major screen root wrappers on overflow-x-clip instead of nested scroll traps', () => {
    const screens = [
      'src/pages/HomePage.tsx',
      'src/pages/Discover.tsx',
      'src/pages/Marketplace/index.tsx',
      'src/pages/TrackDetail.tsx',
      'src/pages/NFTDetail.tsx',
      'src/pages/CollectionDetails.tsx',
      'src/pages/UploadTrack.tsx',
      'src/pages/ArtistDashboard.tsx',
    ];

    for (const file of screens) {
      const src = readFile(file);
      expect(src).toContain('overflow-x-clip');
    }

    const uploadSrc = readFile('src/pages/UploadTrack.tsx');
    expect(uploadSrc).not.toContain('min-h-screen bg-[#080D1A] text-white pb-48 relative overflow-y-auto');
  });
});
