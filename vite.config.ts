import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/** Public path. GitHub Pages sets BASE_PATH=/BackLogd/ during deploy. */
function publicBase(): string {
  const raw = process.env.BASE_PATH?.trim();
  if (!raw || raw === '/') return '/';
  return raw.endsWith('/') ? raw : `${raw}/`;
}

const base = publicBase();

/** GitHub Pages serves 404.html for unknown paths; copy index so the SPA can boot. */
function spa404Plugin(): Plugin {
  return {
    name: 'backlogd-spa-404',
    closeBundle() {
      const index = join('dist', 'index.html');
      if (existsSync(index)) copyFileSync(index, join('dist', '404.html'));
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  base,
  build: {
    rollupOptions: {
      output: {
        // Libraries change far less often than the app: a new version only downloads the app.
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom', 'dexie', 'dexie-react-hooks'],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // src/utils/appUpdate.ts registers it, and reloads when there is a new version.
      injectRegister: false,
      includeAssets: ['favicon.svg', 'icons/icon-v3-apple.png'],
      manifest: {
        name: 'BackLogd',
        short_name: 'BackLogd',
        description: 'Keep track of your shows and movies. Your library stays on your device.',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        start_url: base,
        scope: base,
        shortcuts: [
          {
            name: 'Search and add',
            short_name: 'Search',
            url: `${base}search`.replace(/\/{2,}/g, '/'),
            icons: [{ src: 'icons/icon-v3-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Calendar',
            short_name: 'Calendar',
            url: `${base}calendar`.replace(/\/{2,}/g, '/'),
            icons: [{ src: 'icons/icon-v3-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          ...[48, 96, 192, 256, 512].map((size) => ({
            src: `icons/icon-v3-${size}.png`,
            sizes: `${size}x${size}`,
            type: 'image/png',
          })),
          {
            src: 'icons/icon-v3-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Both are needed for open pages to hear about a new version.
        skipWaiting: true,
        clientsClaim: true,
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // The browser only asks for the alphabets it meets; installing them all is waste.
        globIgnores: ['**/inter-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*'],
        runtimeCaching: [
          {
            // Posters and backdrops never change at the same address.
            urlPattern: ({ url }) => url.hostname === 'image.tmdb.org',
            handler: 'CacheFirst',
            options: {
              cacheName: 'tmdb-images',
              expiration: { maxEntries: 800, maxAgeSeconds: 60 * 60 * 24 * 30 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Discover's lists, so opening it again the same day is instant. Details are
            // never kept here: a refresh must get the latest.
            urlPattern: ({ url }) =>
              url.hostname === 'api.themoviedb.org' &&
              /\/(discover\/|recommendations$|collection\/|search\/(keyword|collection))/.test(
                url.pathname,
              ),
            handler: 'CacheFirst',
            options: {
              cacheName: 'tmdb-discover',
              expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 8 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
        navigateFallback: `${base}index.html`.replace(/\/{2,}/g, '/'),
      },
      devOptions: {
        enabled: false,
      },
    }),
    spa404Plugin(),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    css: false,
  },
});
