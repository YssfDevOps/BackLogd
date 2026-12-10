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
