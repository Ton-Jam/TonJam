import React from 'react';
import fs from 'fs';
import path from 'path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton';
import { OfflineIndicator } from '@/components/pwa/OfflineIndicator';
import { MiniPlayer } from '@/components/player/MiniPlayer';

const mockTogglePlay = vi.fn();
const mockSeek = vi.fn();
const mockSetFullPlayerOpen = vi.fn();
const mockSetIsSeeking = vi.fn();

vi.mock('@/contexts/AudioContext', () => ({
  useAudio: () => ({
    currentTrack: {
      id: 'track-pwa-1',
      title: 'Testnet Echoes',
      artist: 'TON Creator',
      artistVerified: true,
      duration: 195,
      coverUrl: '/pwa-512x512.png',
      audioUrl: '/tonjam-offline-audio.mp3',
      isHighFidelity: true,
    },
    isPlaying: true,
    togglePlay: mockTogglePlay,
    progress: 40,
    seek: mockSeek,
    setIsSeeking: mockSetIsSeeking,
    setFullPlayerOpen: mockSetFullPlayerOpen,
    audioConnectionState: 'connected',
  }),
}));

vi.mock('@/lib/color-utils', () => ({
  useCoverColor: () => '#00B4D8',
}));

vi.mock('@/components/common/VerifiedArtistBadge', () => ({
  default: () => <span data-testid="verified-badge" />,
}));

describe('PWA & Mobile Polish Regression Suite', () => {
  const originalUserAgent = navigator.userAgent;

  beforeEach(() => {
    vi.clearAllMocks();
    if (typeof window.ResizeObserver === 'undefined') {
      (window as unknown as { ResizeObserver: unknown }).ResizeObserver = class ResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
      };
    }
  });

  afterEach(() => {
    Object.defineProperty(window.navigator, 'userAgent', {
      value: originalUserAgent,
      configurable: true,
    });
    Object.defineProperty(window.navigator, 'onLine', {
      value: true,
      configurable: true,
    });
  });

  it('configures index.html viewport-fit=cover and VitePWA plugin with Workbox runtime caching', () => {
    const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('rel="manifest" href="/manifest.json"');

    const viteConfig = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    expect(viteConfig).toContain("from 'vite-plugin-pwa'");
    expect(viteConfig).toContain("registerType: 'autoUpdate'");
    expect(viteConfig).toContain("manifestFilename: 'manifest.json'");
    expect(viteConfig).toContain('navigateFallbackDenylist');
    expect(viteConfig).toContain('/^\\/api\\//');
    expect(viteConfig).toContain('tonjam-ipfs-artwork');
  });

  it('wires OS Media Session API metadata, playbackState, and action handlers in AudioContext', () => {
    const audioContextSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/contexts/AudioContext.tsx'),
      'utf8'
    );
    expect(audioContextSrc).toContain("'mediaSession' in navigator");
    expect(audioContextSrc).toContain('new MediaMetadata(');
    expect(audioContextSrc).toContain("setHandlerSafe('play'");
    expect(audioContextSrc).toContain("setHandlerSafe('pause'");
    expect(audioContextSrc).toContain("setHandlerSafe('previoustrack'");
    expect(audioContextSrc).toContain("setHandlerSafe('nexttrack'");
    expect(audioContextSrc).toContain("setHandlerSafe('seekto'");
    expect(audioContextSrc).toContain('setPositionState');
  });

  it('renders 44x44px minimum touch targets on MiniPlayer controls without borders', () => {
    render(
      <MemoryRouter>
        <MiniPlayer />
      </MemoryRouter>
    );

    const playPauseBtn = screen.getByRole('button', { name: /Pause track/i });
    const queueBtn = screen.getByRole('button', { name: /Track queue/i });

    expect(playPauseBtn.className).toContain('min-w-[44px]');
    expect(playPauseBtn.className).toContain('min-h-[44px]');
    expect(queueBtn.className).toContain('min-w-[44px]');
    expect(queueBtn.className).toContain('min-h-[44px]');

    fireEvent.click(playPauseBtn);
    expect(mockTogglePlay).toHaveBeenCalledTimes(1);
  });

  it('supports Chromium beforeinstallprompt install action and iOS Safari home screen guide', async () => {
    const promptMock = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(<PWAInstallButton />);

    const event = new Event('beforeinstallprompt') as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
    };
    event.prompt = promptMock;
    event.userChoice = Promise.resolve({ outcome: 'accepted', platform: 'web' });

    act(() => {
      window.dispatchEvent(event);
    });

    const installBtn = await screen.findByRole('button', { name: /Install App/i });
    expect(installBtn.className).toContain('min-h-[44px]');
    fireEvent.click(installBtn);

    await waitFor(() => {
      expect(promptMock).toHaveBeenCalledTimes(1);
    });

    // iOS Safari flow
    Object.defineProperty(window.navigator, 'userAgent', {
      value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
      configurable: true,
    });
    rerender(<PWAInstallButton key="ios" />);

    const iosBtn = await screen.findByRole('button', { name: /Install on iOS/i });
    fireEvent.click(iosBtn);
    expect(screen.getByRole('dialog', { name: /Install TonJam on iOS/i })).toBeInTheDocument();
  });

  it('renders accessible OfflineIndicator banner when browser goes offline', () => {
    Object.defineProperty(window.navigator, 'onLine', {
      value: false,
      configurable: true,
    });

    render(
      <MemoryRouter>
        <OfflineIndicator />
      </MemoryRouter>
    );

    const statusBanner = screen.getByRole('status');
    expect(statusBanner).toHaveTextContent(/Offline Mode/i);
    expect(screen.getByRole('link', { name: /Downloads/i })).toHaveAttribute('href', '/library/downloads');
  });
});
