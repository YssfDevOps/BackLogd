# BackLogd

A polished, **local-first** personal tracker for your **TV shows, movies, and games** — so you always know what you're watching, playing, waiting for, and what to continue next.

BackLogd is a static Progressive Web App (PWA). Your entire library lives in your browser (IndexedDB); there is no server, no account, and no hosting bill. Clone it, add your own free API keys, and you have an independent copy of the app.

**Status: MVP complete** (spec Phases 1–5), including IGDB time-to-beat, statistics, Surprise me, and a command palette.

## Screenshots

<p>
  <img src="docs/screenshots/detail.webp" alt="Hades detail panel with a collapsed overview and See more" width="420" />
  <img src="docs/screenshots/command-palette.webp" alt="Command palette jumping to a library title" width="420" />
</p>
<p>
  <img src="docs/screenshots/search-add.webp" alt="TMDB search results with truncated overviews" width="420" />
  <img src="docs/screenshots/library-games.webp" alt="Games library with Favorites filter" width="420" />
</p>

## Features

- **Three modes + dashboard** — TV Shows, Movies, Games, plus Home with counts, **Continue watching/playing** first, then ranked **Up next**, Favorites, waiting-for-next, and a single **Recent** rail. Empty rails stay hidden. Dated releases live on **Upcoming**. Movies show the **release day**, not just the year. What’s new stays until you mark it read.
- **Search & add** — TMDB (TV/movies, including anime) and RAWG (games), or a **custom entry with no API key**. Overviews truncate; original titles are shown. Movie/TV details include **Where to watch** (TMDB providers, region in Settings).
- **Progress tracking** — TV season/episode numbers stay inside the real season length. Movies: % watched. Games: **Owned vs Want to buy**. Status and play-state dropdowns are the source of truth; completed titles get **Log rewatch** (diary stamp) and **Start over** / **New playthrough** (reset progress).
- **Diary & collections** — `/activity` is a Letterboxd-style log of added/started/finished/rewatched. `/collections` shows tags as **#shelves** (click to open) and streaming services as a separate list.
- **Library tools** — search, status/release/favorites/Up next/**genre/tag/streaming** filters, **grid or list view**, sort by queue rank, command palette (`⌘/Ctrl+K`).
- **Stats & Surprise me** — completions, ratings histogram, a labeled finish calendar (linked to Diary), hours invested vs backlog hours left, rewatches, and a random **released** backlog pick that prefers Up next.
- **Game length** — IGDB fast/normal/100% estimates via a local proxy, plus a manual expected-hours override that refresh never overwrites. Games and movies can be **filtered and sorted by estimated length** (`Under 10 hours`, `10–25`, `25–50`, `50+`).
- **Freshness** — TTL metadata refresh, local “What’s new” events, Upcoming dates grouped into **This week** vs **Later**.
- **Local-first** — IndexedDB via Dexie, JSON export/import (merge or replace), installable PWA, usable offline.
- **Accessible dark UI** — SVG nav (including a proper home mark), off-canvas mobile sidebar, keyboard-navigable, focus-trapped dialogs, reduced-motion aware.

## Use it on your computer

You do **not** need a developer terminal open all day, and you do **not** need IGDB.

### Recommended: website + Install as app (no local server)

After this pull request is merged into `main`:

1. On GitHub: **Settings → Pages → Source = GitHub Actions**.
2. Wait for the **Deploy GitHub Pages** workflow (or run it from the Actions tab).
3. Open **https://yssfdevops.github.io/BackLogd/**.
4. In Chrome: install icon in the address bar → **Install BackLogd**. You get a desktop/app icon. Close the extra browser window. **No Node process, no terminal.**

Paste TMDB/RAWG keys once in **Settings** (stored in this browser). Search, add, track, backup — all of that works. Your library stays on this PC.

Time-to-beat numbers will be missing on the hosted site (see IGDB below). Type **My expected hours** on a game if you want length filters.

### Alternative: one-click on this PC (includes optional IGDB)

Install [Node.js 20+](https://nodejs.org/) once, clone the repo, then:

- **Windows:** double-click `Start BackLogd.bat`
- **Mac/Linux:** `chmod +x start-backlogd.sh && ./start-backlogd.sh`
- or `npm ci` once, then anytime: `npm start`

That builds the app (first time), opens **http://localhost:4173**, and is a small production server — not `npm run dev`. **Leave that window open while you use BackLogd; close it to quit.** Chrome can still **Install BackLogd** from that local URL.

### Why a server exists at all

Browsers will not run this as a raw folder of files (security). Something has to serve it: GitHub Pages (recommended) or the tiny local `npm start` process. Your **data** is not on that server; it lives in the browser (IndexedDB).

### Why IGDB is optional / why you paste Twitch keys yourself

TMDB and RAWG are designed for browser apps, so those keys go in Settings.

IGDB (Twitch) **requires a Client Secret**. Putting that secret in a public website or GitHub repo would let anyone steal it. BackLogd therefore never ships a shared IGDB key.

- **Easiest:** skip IGDB. Use **My expected hours**.
- **Local with IGDB:** copy `.env.example` to `.env`, fill `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` (from a free [Twitch app](https://dev.twitch.tv/console/apps)), then `npm start`. The secret stays in Node, not in the browser.
- **Hosted with IGDB:** you’d need your own tiny serverless proxy. Not required for daily use.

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

## Scripts

```bash
npm start              # production app + open browser (http://localhost:4173)
npm run dev            # hot-reload development server (http://localhost:5173)
npm run build          # type-check + production build (outputs to dist/)
npm run preview        # preview the production build (no auto-open)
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
  domain/        # Framework-agnostic types + builders + stats/picker/progress
  db/            # Dexie database (versioned schema) + repository abstraction
  providers/     # TMDB / RAWG / game-length adapters behind clean interfaces
  services/      # TTL metadata refresh + update events
  context/       # SettingsProvider (keys, provider registry)
  hooks/         # Reactive library queries, refresh, online status
  components/    # Layout, MediaCard, DetailPanel, CommandPalette, ExpandableText
  pages/         # Dashboard, Library, Add, Upcoming, Stats, Surprise, Settings
  utils/         # id, time, JSON backup/import, command palette, text
  styles/        # Design tokens + global styles
```

Key design principles:

- **Provider-owned vs. user-owned data are separated** in the domain model, so a metadata refresh can never clobber your progress, notes, ratings, or manual overrides (`mergeProviderMetadata`).
- **The UI depends on abstractions**, not on raw API responses: storage goes through `LibraryRepository`, and external metadata goes through the `MetadataProvider` / `GameLengthProvider` interfaces, so engines/providers can be swapped later.
- **The database schema is explicitly versioned** in `src/db/database.ts` to support forward migrations.

For a full layer-by-layer tour, see [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md).

## Deployment

`npm run build` produces a fully static site in `dist/` that can be hosted for free on GitHub Pages, Cloudflare Pages, Netlify, Vercel, or any static host. This repo deploys to GitHub Pages from `main` (enable **Settings → Pages → GitHub Actions**). No database is required. IGDB time-to-beat is not available on a static host unless you add your own proxy; local `npm start` includes the built-in proxy.

## Backup & data safety

Use **Settings → Backup & data** to export your whole library as a JSON file and to import it again in **merge** or **replace** mode (imports are validated first). Because there is no cloud account, exporting is your backup. Secret API keys are intentionally excluded from exports.

## Roadmap (optional, post-MVP)

The spec’s “future ideas” that are **not** built yet:

- Month/week release calendar
- Personal activity history
- Custom collections/lists
- Library-based recommendations
- Importers from other services
- Browser notifications
- Encrypted file backups / multiple local profiles
- Theme customization

## Attribution

This product uses the **TMDB** API but is not endorsed or certified by TMDB. Game metadata is provided by **RAWG**. Game completion-time estimates, when configured, are powered by **IGDB**. All trademarks belong to their respective owners. Attribution is also shown in the in-app **Settings → About & credits** screen.

## License

[MIT](./LICENSE)
