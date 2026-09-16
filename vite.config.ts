import type { IncomingMessage, ServerResponse } from 'node:http';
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

/**
 * Local, personal-use IGDB "time to beat" proxy.
 *
 * IGDB (owned by Twitch) is free but requires an OAuth client secret and does
 * not allow direct browser calls. This middleware keeps the secret server-side
 * (read from TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET, which are NOT exposed to
 * the client bundle) and exposes a same-origin `/api/igdb/time-to-beat?title=`
 * endpoint. It runs in the Vite dev and preview servers only — perfect for
 * running BackLogd on your own machine.
 */
function igdbProxyPlugin(): Plugin {
  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  let token: { value: string; expiresAt: number } | null = null;

  async function getToken(): Promise<string> {
    if (token && token.expiresAt > Date.now() + 60_000) return token.value;
    const url = `https://id.twitch.tv/oauth2/token?client_id=${clientId}&client_secret=${clientSecret}&grant_type=client_credentials`;
    const res = await fetch(url, { method: 'POST' });
    if (!res.ok) throw new Error(`Twitch token error ${res.status}`);
    const data = (await res.json()) as { access_token: string; expires_in: number };
    token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
    return token.value;
  }

  async function igdb<T>(endpoint: string, body: string): Promise<T> {
    const accessToken = await getToken();
    const res = await fetch(`https://api.igdb.com/v4/${endpoint}`, {
      method: 'POST',
      headers: {
        'Client-ID': clientId as string,
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
      body,
    });
    if (!res.ok) throw new Error(`IGDB ${endpoint} error ${res.status}`);
    return (await res.json()) as T;
  }

  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!req.url || !req.url.startsWith('/api/igdb/time-to-beat')) return next();
    res.setHeader('Content-Type', 'application/json');
    if (!clientId || !clientSecret) {
      res.statusCode = 501;
      res.end(
        JSON.stringify({
          error:
            'IGDB not configured. Set TWITCH_CLIENT_ID and TWITCH_CLIENT_SECRET, then restart.',
        }),
      );
      return;
    }
    try {
      const url = new URL(req.url, 'http://localhost');
      const title = (url.searchParams.get('title') ?? '').replace(/"/g, '').trim();
      if (!title) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Missing title parameter.' }));
        return;
      }
      const games = await igdb<{ id: number }[]>(
        'games',
        `search "${title}"; fields id,name; limit 1;`,
      );
      if (!games?.length) {
        res.end(JSON.stringify({}));
        return;
      }
      const ttb = await igdb<
        { hastily?: number; normally?: number; completely?: number; count?: number }[]
      >(
        'game_time_to_beats',
        `fields game_id,hastily,normally,completely,count; where game_id = ${games[0].id};`,
      );
      const row = ttb?.[0];
      if (!row) {
        res.end(JSON.stringify({}));
        return;
      }
      res.end(
        JSON.stringify({
          fastSeconds: row.hastily,
          normalSeconds: row.normally,
          completionistSeconds: row.completely,
          sampleCount: row.count,
        }),
      );
    } catch (err) {
      res.statusCode = 502;
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'IGDB proxy error.' }));
    }
  };

  return {
    name: 'backlogd-igdb-proxy',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}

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
    igdbProxyPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'BackLogd — Entertainment Tracker',
        short_name: 'BackLogd',
        description:
          'Local-first tracker for your TV shows, movies, and games. Your data stays on your device.',
        theme_color: '#070b14',
        background_color: '#070b14',
        display: 'standalone',
        start_url: base,
        scope: base,
        shortcuts: [
          {
            name: 'Glance',
            short_name: 'Glance',
            description: 'Widget-style library glance',
            url: `${base}glance`.replace(/\/{2,}/g, '/'),
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Search / Add',
            short_name: 'Add',
            url: `${base}add`.replace(/\/{2,}/g, '/'),
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Upcoming',
            short_name: 'Upcoming',
            url: `${base}upcoming`.replace(/\/{2,}/g, '/'),
            icons: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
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
