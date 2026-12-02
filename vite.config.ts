import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import type { Plugin } from 'vite';

function tonjamEarlyBufferPolyfillPlugin(): Plugin {
  return {
    name: 'tonjam-early-buffer-polyfill',
    apply: 'build',
    generateBundle(_options, bundle) {
      const bufferChunk = Object.values(bundle).find(
        (item): item is Extract<typeof item, { type: 'chunk' }> =>
          item.type === 'chunk' && item.name === 'vendor-buffer'
      );
      if (!bufferChunk) return;

      const bufferBaseName = path.posix.basename(bufferChunk.fileName);
      const bufferImportStmt = `import './${bufferBaseName}';\n`;

      for (const item of Object.values(bundle)) {
        if (item.type !== 'chunk' || item === bufferChunk) continue;
        const needsEarlyPolyfill =
          item.isEntry ||
          item.name === 'vendor-ton' ||
          item.name === 'vendor-firebase' ||
          item.name === 'vendor-charts' ||
          /\bBuffer\b/.test(item.code);

        if (!needsEarlyPolyfill) continue;

        const alreadyImportsBuffer =
          item.imports.includes(bufferChunk.fileName) ||
          item.code.includes(`./${bufferBaseName}`);

        if (!alreadyImportsBuffer) {
          item.code = bufferImportStmt + item.code;
          item.imports.unshift(bufferChunk.fileName);
        } else if (item.code.includes(`./${bufferBaseName}`)) {
          // Ensure buffer-shim executes before any other static imports in this chunk
          const importLineRegex = new RegExp(
            `import(?:\\s+[^;]*?\\s+from\\s+|\\s*)['"]\\.\\/${bufferBaseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"];?`
          );
          const match = item.code.match(importLineRegex);
          if (match && match.index && match.index > 0) {
            item.code = bufferImportStmt + item.code;
          }
        }
      }
    },
    transformIndexHtml(html, ctx) {
      if (!ctx?.bundle) return html;
      const bufferChunk = Object.values(ctx.bundle).find(
        (item): item is Extract<typeof item, { type: 'chunk' }> =>
          item.type === 'chunk' && item.name === 'vendor-buffer'
      );
      if (!bufferChunk) return html;
      const preloadHref = `/${bufferChunk.fileName}`;
      if (html.includes(preloadHref)) return html;
      return html.replace(
        /<\/head>/i,
        `  <link rel="modulepreload" crossorigin href="${preloadHref}">\n  </head>`
      );
    },
  };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        allowedHosts: true,
        strictPort: true,
        hmr: false,
        ws: false,
        watch: {
          ignored: ['**/public/uploads/**', '**/.git/**'],
        },
      },
      plugins: [
        react(),
        tailwindcss(),
        tonjamEarlyBufferPolyfillPlugin(),
        VitePWA({
          registerType: 'autoUpdate',
          injectRegister: false,
          manifestFilename: 'manifest.json',
          includeAssets: [
            'apple-touch-icon.png',
            'pwa-192x192.png',
            'pwa-512x512.png',
            'pwa-maskable-512x512.png',
            'icon-tonjam.png',
            'default_tonjam_banner.jpg',
          ],
          manifest: {
            id: '/',
            name: 'TonJam | Decentralized Music Marketplace & NFT Platform',
            short_name: 'TonJam',
            description: 'Decentralized music marketplace on the TON blockchain. Discover, buy, and sell music NFTs from top Web3 artists.',
            theme_color: '#07111F',
            background_color: '#07111F',
            display: 'standalone',
            orientation: 'portrait-primary',
            start_url: '/',
            scope: '/',
            icons: [
              {
                src: '/pwa-192x192.png',
                sizes: '192x192',
                type: 'image/png',
                purpose: 'any',
              },
              {
                src: '/pwa-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'any',
              },
              {
                src: '/pwa-maskable-512x512.png',
                sizes: '512x512',
                type: 'image/png',
                purpose: 'maskable',
              },
            ],
          },
          workbox: {
            globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
            maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
            navigateFallback: '/index.html',
            navigateFallbackDenylist: [/^\/api\//, /^\/auth\//, /^\/uploads\//],
            cleanupOutdatedCaches: true,
            clientsClaim: true,
            skipWaiting: true,
            runtimeCaching: [
              {
                urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                handler: 'StaleWhileRevalidate',
                options: {
                  cacheName: 'google-fonts-stylesheets',
                },
              },
              {
                urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'google-fonts-webfonts',
                  expiration: {
                    maxEntries: 30,
                    maxAgeSeconds: 60 * 60 * 24 * 365,
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
              {
                urlPattern: /^https:\/\/.*\.(?:mypinata\.cloud|ipfs\.io)\/.*\.(?:png|jpg|jpeg|webp|avif|gif)$/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'tonjam-ipfs-artwork',
                  expiration: {
                    maxEntries: 120,
                    maxAgeSeconds: 60 * 60 * 24 * 30,
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
              {
                urlPattern: /\/tonjam-offline-audio\.mp3$/i,
                handler: 'CacheFirst',
                options: {
                  cacheName: 'tonjam-offline-audio',
                  rangeRequests: true,
                  cacheableResponse: {
                    statuses: [0, 200, 206],
                  },
                },
              },
              {
                urlPattern: /^\/api\/(?:tracks|artists|nfts|collections|marketplace)/i,
                handler: 'NetworkFirst',
                options: {
                  cacheName: 'tonjam-catalog-api',
                  networkTimeoutSeconds: 5,
                  expiration: {
                    maxEntries: 60,
                    maxAgeSeconds: 60 * 15,
                  },
                  cacheableResponse: {
                    statuses: [0, 200],
                  },
                },
              },
            ],
          },
          devOptions: {
            enabled: false,
            type: 'module',
          },
        }),
      ],
      logLevel: 'info',
      build: {
        target: 'esnext',
        minify: false,
        sourcemap: false,
        cssCodeSplit: true,
        rollupOptions: {
          maxParallelFileOps: 4,
          output: {
            manualChunks(id) {
              const normalizedId = id.replace(/\\/g, '/');
              if (
                normalizedId.endsWith('/src/buffer-shim.ts') ||
                normalizedId.includes('/node_modules/buffer/') ||
                normalizedId.includes('/node_modules/base64-js/') ||
                normalizedId.includes('/node_modules/ieee754/')
              ) {
                return 'vendor-buffer';
              }
              if (!normalizedId.includes('node_modules')) return undefined;
              if (normalizedId.includes('/react/') || normalizedId.includes('/react-dom/') || normalizedId.includes('/react-router')) {
                return 'vendor-react';
              }
              if (id.includes('@tonconnect') || id.includes('@ton/') || id.includes('viem') || id.includes('wagmi')) {
                return 'vendor-ton';
              }
              if (id.includes('firebase')) {
                return 'vendor-firebase';
              }
              if (id.includes('recharts') || id.includes('/d3-') || id.includes('/d3/')) {
                return 'vendor-charts';
              }
              if (id.includes('motion') || id.includes('lucide-react') || id.includes('@radix-ui')) {
                return 'vendor-ui';
              }
              return undefined;
            },
          },
        }
      },
      define: {
        global: 'globalThis',
      },
      optimizeDeps: {
        entries: [
          'index.html',
          'src/main.tsx',
          'src/App.tsx',
          'src/router/AppRouter.tsx',
          'src/pages/**/*.tsx',
          'src/components/**/*.tsx',
          'src/contexts/**/*.tsx',
          'src/hooks/**/*.ts',
        ],
        include: [
          'react',
          'react-dom',
          'react-dom/client',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          'react-is',
          'react-router',
          'react-router-dom',
          '@tonconnect/ui-react',
          '@ton/appkit',
          '@ton/appkit-react',
          '@ton/core',
          '@ton/crypto',
          '@ton/ton',
          '@orbs-network/ton-access',
          '@tanstack/react-query',
          '@base-ui/react',
          '@heroicons/react/24/outline',
          '@heroicons/react/24/solid',
          '@hookform/resolvers/zod',
          '@hugeicons/react',
          '@hugeicons/core-free-icons/dist/esm/Alert02Icon',
          '@hugeicons/core-free-icons/dist/esm/ArrowDown01Icon',
          '@hugeicons/core-free-icons/dist/esm/ArrowLeft01Icon',
          '@hugeicons/core-free-icons/dist/esm/ArrowRight01Icon',
          '@hugeicons/core-free-icons/dist/esm/ArrowUp01Icon',
          '@hugeicons/core-free-icons/dist/esm/Cancel01Icon',
          '@hugeicons/core-free-icons/dist/esm/CheckmarkCircle02Icon',
          '@hugeicons/core-free-icons/dist/esm/InformationCircleIcon',
          '@hugeicons/core-free-icons/dist/esm/Loading03Icon',
          '@hugeicons/core-free-icons/dist/esm/MultiplicationSignCircleIcon',
          '@hugeicons/core-free-icons/dist/esm/Search01Icon',
          '@hugeicons/core-free-icons/dist/esm/Tick02Icon',
          '@hugeicons/core-free-icons/dist/esm/UnfoldMoreIcon',
          '@phosphor-icons/react',
          '@phosphor-icons/react/dist/ssr/ArrowClockwise',
          '@phosphor-icons/react/dist/ssr/ArrowCounterClockwise',
          '@phosphor-icons/react/dist/ssr/ArrowUp',
          '@phosphor-icons/react/dist/ssr/ArrowsInSimple',
          '@phosphor-icons/react/dist/ssr/ArrowsOutSimple',
          '@phosphor-icons/react/dist/ssr/Bell',
          '@phosphor-icons/react/dist/ssr/ChatCircle',
          '@phosphor-icons/react/dist/ssr/Check',
          '@phosphor-icons/react/dist/ssr/GlobeSimple',
          '@phosphor-icons/react/dist/ssr/Heart',
          '@phosphor-icons/react/dist/ssr/ImageSquare',
          '@phosphor-icons/react/dist/ssr/PaperPlaneRight',
          '@phosphor-icons/react/dist/ssr/Pause',
          '@phosphor-icons/react/dist/ssr/Play',
          '@phosphor-icons/react/dist/ssr/Queue',
          '@phosphor-icons/react/dist/ssr/ShieldCheck',
          '@phosphor-icons/react/dist/ssr/Shuffle',
          '@phosphor-icons/react/dist/ssr/SkipBack',
          '@phosphor-icons/react/dist/ssr/SkipForward',
          '@phosphor-icons/react/dist/ssr/X',
          '@radix-ui/react-accordion',
          '@radix-ui/react-alert-dialog',
          '@radix-ui/react-avatar',
          '@radix-ui/react-checkbox',
          '@radix-ui/react-context-menu',
          '@radix-ui/react-dialog',
          '@radix-ui/react-dropdown-menu',
          '@radix-ui/react-hover-card',
          '@radix-ui/react-label',
          '@radix-ui/react-menubar',
          '@radix-ui/react-navigation-menu',
          '@radix-ui/react-popover',
          '@radix-ui/react-progress',
          '@radix-ui/react-radio-group',
          '@radix-ui/react-scroll-area',
          '@radix-ui/react-select',
          '@radix-ui/react-separator',
          '@radix-ui/react-slider',
          '@radix-ui/react-slot',
          '@radix-ui/react-switch',
          '@radix-ui/react-tabs',
          '@radix-ui/react-toggle',
          '@radix-ui/react-toggle-group',
          '@radix-ui/react-tooltip',
          '@radix-ui/themes',
          '@remixicon/react',
          'radix-ui',
          'lucide-react',
          'motion/react',
          'canvas-confetti',
          'sonner',
          'axios',
          'buffer',
          'clsx',
          'class-variance-authority',
          'tailwind-merge',
          'cmdk',
          'colorthief',
          'd3',
          'date-fns',
          'embla-carousel-auto-scroll',
          'embla-carousel-react',
          'embla-carousel-autoplay',
          'firebase/app',
          'firebase/auth',
          'firebase/firestore',
          'firebase/storage',
          'firebase/analytics',
          'konva',
          'lenis/react',
          'next-themes',
          'qrcode.react',
          'react-day-picker',
          'react-hook-form',
          'react-joyride',
          'react-markdown',
          'react-virtuoso',
          'recharts',
          'socket.io-client',
          'swiper/react',
          'swiper/modules',
          'vaul',
          'viem',
          'wagmi',
          'waveform-data',
          'wavesurfer.js',
          'zod',
          'zustand',
          'zustand/middleware',
        ],
      },
      resolve: {
        alias: [
          { find: '@', replacement: path.resolve(__dirname, './src') },
          { find: /^react$/, replacement: path.resolve(__dirname, './node_modules/react') },
          { find: /^react-dom$/, replacement: path.resolve(__dirname, './node_modules/react-dom') },
          { find: /^react-dom\/client$/, replacement: path.resolve(__dirname, './node_modules/react-dom/client.js') },
          { find: /^react\/jsx-runtime$/, replacement: path.resolve(__dirname, './node_modules/react/jsx-runtime.js') },
          { find: /^react\/jsx-dev-runtime$/, replacement: path.resolve(__dirname, './node_modules/react/jsx-dev-runtime.js') },
          { find: /^react-router$/, replacement: path.resolve(__dirname, './node_modules/react-router') },
          { find: /^react-router-dom$/, replacement: path.resolve(__dirname, './node_modules/react-router-dom') },
        ],
        dedupe: [
          'react',
          'react-dom',
          'react-dom/client',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          'react-is',
          'react-router',
          'react-router-dom',
          '@tonconnect/ui-react',
          '@tanstack/react-query'
        ]
      }
    };
});
