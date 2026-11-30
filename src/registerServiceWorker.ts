// TonJam PWA Service Worker Registration Utility
// Powered by vite-plugin-pwa (Workbox) with safe test/SSR guards.

export const CACHE_CONFIG = {
  strategy: 'network-first-shell' as const,
  maxAgeSeconds: 7 * 24 * 60 * 60, // 7 days
} as const;

export const CORE_UI_ASSETS: readonly string[] = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-tonjam.png',
  '/tonjam-icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/default_tonjam_banner.jpg',
] as const;

let updateCheckIntervalId: ReturnType<typeof setInterval> | null = null;

export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  // Skip virtual Workbox registration in Vitest/unit tests
  if (import.meta.env.MODE === 'test') {
    return;
  }

  // In Vite dev preview, guard against stale manually registered sw.js while allowing dev-sw if enabled
  if (import.meta.env.DEV) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const registration of registrations) {
          if (registration.active?.scriptURL.endsWith('/sw.js')) {
            registration.unregister().catch(() => {});
          }
        }
      })
      .catch(() => {});
  }

  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      const updateSW = registerSW({
        immediate: true,
        onRegisteredSW(_swUrl, registration) {
          if (!registration) return;
          if (updateCheckIntervalId) {
            clearInterval(updateCheckIntervalId);
          }
          // Periodically check for updated Workbox service worker (hourly)
          updateCheckIntervalId = setInterval(() => {
            if (navigator.onLine) {
              registration.update().catch(() => {});
            }
          }, 60 * 60 * 1000);
        },
        onNeedRefresh() {
          // autoUpdate activates automatically; trigger reload hook cleanly when requested
          updateSW(true).catch(() => {});
        },
        onOfflineReady() {
          window.dispatchEvent(new CustomEvent('tonjam:pwa-offline-ready'));
        },
        onRegisterError(error) {
          console.warn('[TonJam PWA] Workbox registration failed:', error);
        },
      });
    })
    .catch((err) => {
      console.warn('[TonJam PWA] Unable to load virtual:pwa-register:', err);
    });
}
