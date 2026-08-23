# BackLogd

A polished, **local-first** personal tracker for your **TV shows, movies, and games** — so you always know what you're watching, playing, waiting for, and what to continue next.

BackLogd is a static Progressive Web App (PWA). Your entire library lives in your browser (IndexedDB); there is no server, no account, and no hosting bill. Clone it, add your own free API keys, and you have an independent copy of the app.

> Status: this repository currently contains the **Phase 1–2 foundation** (project setup, theming, navigation, local database + migrations, provider abstractions, dashboard, library views, search/add including a no-API-key manual flow, detail/edit/remove, and JSON backup/restore), wired end to end and covered by unit, component, and e2e tests. See [Roadmap](#roadmap).

## Features

- **Three modes + dashboard** — TV Shows, Movies, Games, plus a Home dashboard with library counts, Continue Watching/Playing, Upcoming, and Recently Added.
- **Search & add** — search TMDB (TV/movies) and RAWG (games) with debounced queries, or add a **custom entry with no API key required**.
- **Local-first persistence** — everything is stored in IndexedDB via Dexie, with an explicit schema version and migration path.
- **Rich detail panel** — edit status, progress (season/episode/playback position), rating, notes, tags, favorites; games track ownership, play mode, platform, hours played, and a manual expected-hours override.
- **Provider refresh that respects your data** — refreshing metadata never overwrites your progress, notes, ratings, or manual overrides.
- **Backup & portability** — export your library to JSON and re-import it (merge or replace). Exports never include your secret API keys.
- **Installable & offline-ready** — installable PWA with a service worker so your library keeps loading without a network connection.
- **Accessible, cinematic dark UI** — keyboard-navigable, responsive, and reduced-motion aware.

## Tech stack

| Concern        | Choice                                                      |
| -------------- | ----------------------------------------------------------- |
| Language       | TypeScript (strict)                                         |
| UI             | React 19 + React Router                                     |
| Build tool     | Vite 6                                                      |
| Offline / PWA  | `vite-plugin-pwa` (Workbox)                                 |
| Local database | IndexedDB via Dexie (+ `dexie-react-hooks`)                 |
| Metadata       | TMDB (movies/TV), RAWG (games), IGDB (game length)          |
| Tests          | Vitest + Testing Library (unit/component), Playwright (e2e) |
| Quality        | ESLint (flat config) + Prettier                             |

## Getting started

### Prerequisites

- Node.js 20+ and npm
- A modern browser

### Install & run

```bash
npm ci            # or: npm install
npm run dev       # start the dev server at http://localhost:5173
```

Open the app, then go to **Settings** to paste your provider API keys (optional — the manual "add custom entry" flow works with no keys at all).

## API keys

BackLogd is a static client app, so **you** bring your own free keys. They are entered in the in-app **Settings** screen and stored only in your browser's IndexedDB — never bundled into the app and never committed to Git.

| Provider | Used for                       | Where to get a key                                                                              |
| -------- | ------------------------------ | ----------------------------------------------------------------------------------------------- |
| TMDB     | Movie & TV metadata            | [themoviedb.org → Settings → API](https://www.themoviedb.org/settings/api) (v3 key or v4 token) |
| RAWG     | Game metadata                  | [rawg.io/apidocs](https://rawg.io/apidocs)                                                      |
| IGDB     | Game "time to beat" (optional) | Via a small server-side proxy you own; see below                                                |

For local development only, you may copy `.env.example` to `.env` and set `VITE_TMDB_API_KEY` / `VITE_RAWG_API_KEY` to pre-fill the Settings form. Anything prefixed `VITE_` is embedded in the client bundle at build time, so only use it for your own local builds.

### IGDB "time to beat" (optional, free)

Game completion-time estimates come from **IGDB** (owned by Twitch), which is free but requires a client secret and can't be called directly from a browser. BackLogd keeps this behind a `GameLengthProvider` interface and ships a **built-in local proxy** for personal use:

1. Create a free app at [dev.twitch.tv/console/apps](https://dev.twitch.tv/console/apps) (enable 2FA), then copy the **Client ID** and generate a **Client Secret**.
2. Provide them to the dev/preview server as environment variables (server-side only — they are **not** `VITE_`-prefixed, so they never reach the browser):

   ```bash
   TWITCH_CLIENT_ID=your_client_id
   TWITCH_CLIENT_SECRET=your_client_secret
   ```

   (You can put these in a local `.env` — see `.env.example`.)

3. Run `npm run dev`. The Vite server exposes a same-origin endpoint `/api/igdb/time-to-beat`, which the app calls by default (configurable in Settings). In a game's detail panel, click **⏱ Fetch time to beat**.

The secret stays in the Node server process and is never bundled or committed. For a **hosted** static build there's no local server, so point the Settings "Game-length proxy URL" at your own equivalent serverless proxy instead. Either way, the manual expected-hours override is always available and is never overwritten by provider data.

## Scripts

```bash
npm run dev            # dev server
npm run build          # type-check + production build (outputs to dist/)
npm run preview        # preview the production build
npm run lint           # ESLint
npm run typecheck      # tsc --noEmit
npm run format         # Prettier (write)
npm run test           # unit + component tests (Vitest)
npm run test:e2e       # end-to-end tests (Playwright)
npm run test:e2e:install  # install the Playwright browser (first run only)
```

## Architecture

```
src/
  domain/        # Framework-agnostic types + builders (LibraryItem, media helpers)
  db/            # Dexie database (versioned schema) + repository abstraction
  providers/     # TMDB / RAWG / game-length adapters behind clean interfaces
  context/       # SettingsProvider (keys, provider registry)
  hooks/         # Reactive library queries + shared item mutations
  components/    # Layout, MediaCard, DetailPanel, ErrorBoundary
  pages/         # Dashboard, LibraryPage, AddPage, UpcomingPage, SettingsPage
  utils/         # id, time formatting, JSON backup/import
  styles/        # Design tokens + global styles
```

Key design principles:

- **Provider-owned vs. user-owned data are separated** in the domain model, so a metadata refresh can never clobber your progress, notes, ratings, or manual overrides (`mergeProviderMetadata`).
- **The UI depends on abstractions**, not on raw API responses: storage goes through `LibraryRepository`, and external metadata goes through the `MetadataProvider` / `GameLengthProvider` interfaces, so engines/providers can be swapped later.
- **The database schema is explicitly versioned** in `src/db/database.ts` to support forward migrations.

For a full layer-by-layer tour (directory responsibilities, dependency direction, and data flow), see [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Deployment

`npm run build` produces a fully static site in `dist/` that can be hosted for free on GitHub Pages, Cloudflare Pages, Netlify, Vercel, or any static host. No server or database is required.

## Backup & data safety

Use **Settings → Backup & data** to export your whole library as a JSON file and to import it again in **merge** or **replace** mode (imports are validated first). Because there is no cloud account, exporting is your backup. Secret API keys are intentionally excluded from exports.

## Roadmap

- Phase 3 — richer progress tracking (episode navigation, resume actions).
- Phase 4 — TTL-based metadata refresh scheduling, upcoming calendar, "waiting for episode/season" states, IGDB length integration.
- Phase 5 — deeper offline polish, statistics, and additional accessibility passes.

## Attribution

This product uses the **TMDB** API but is not endorsed or certified by TMDB. Game metadata is provided by **RAWG**. Game completion-time estimates, when configured, are powered by **IGDB**. All trademarks belong to their respective owners. Attribution is also shown in the in-app **Settings → About & credits** screen.

## License

[MIT](./LICENSE)
