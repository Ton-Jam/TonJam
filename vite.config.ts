import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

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
              if (!id.includes('node_modules')) return undefined;
              if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router')) {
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
        include: [
          'react',
          'react-dom',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          'react-router',
          'react-router-dom',
          '@tonconnect/ui-react',
          '@tanstack/react-query',
          'lucide-react',
          'motion/react',
          'canvas-confetti',
          'sonner',
        ],
      },
      resolve: {
        alias: [
          { find: '@', replacement: path.resolve(__dirname, './src') },
          { find: /^react$/, replacement: path.resolve(__dirname, './node_modules/react') },
          { find: /^react-dom$/, replacement: path.resolve(__dirname, './node_modules/react-dom') },
          { find: /^react\/jsx-runtime$/, replacement: path.resolve(__dirname, './node_modules/react/jsx-runtime.js') },
          { find: /^react\/jsx-dev-runtime$/, replacement: path.resolve(__dirname, './node_modules/react/jsx-dev-runtime.js') },
        ],
        dedupe: [
          'react',
          'react-dom',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          'react-router',
          'react-router-dom',
          '@tonconnect/ui-react',
          '@tanstack/react-query'
        ]
      }
    };
});
