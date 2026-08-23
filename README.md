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

- **Three modes + dashboard** — TV Shows, Movies, Games, plus Home with counts, Favorites, Continue Watching/Playing, waiting-for-next, Upcoming, and Recently Added.
- **Search & add** — TMDB (TV/movies, including anime) and RAWG (games), or a **custom entry with no API key**. Overviews truncate; original titles are shown.
- **Progress tracking** — TV season/episode/title + playback position, movie % watched, game ownership/play mode/hours. Catch up to latest; waiting-for-next-episode/season is derived automatically.
- **Game length** — IGDB fast/normal/100% estimates via a local proxy, plus a manual expected-hours override that refresh never overwrites. Games and movies can be **filtered and sorted by estimated length** (`Under 10 hours`, `10–25`, `25–50`, `50+`).
- **Library tools** — search (including original titles and tags), status/release/favorites filters, sorting, command palette (`⌘/Ctrl+K`).
- **Freshness** — TTL metadata refresh, local “What’s new” events, Upcoming dates across movies, games, and TV airings.
- **Stats & Surprise me** — completions, genres, hours, and a random backlog pick with length filters.
- **Local-first** — IndexedDB via Dexie, JSON export/import (merge or replace), installable PWA, usable offline.
- **Accessible dark UI** — keyboard-navigable, focus-trapped dialogs, reduced-motion aware.

## Use it on your computer

After you merge the pull request into `main`:

1. Install [Node.js 20+](https://nodejs.org/) (includes npm).
2. Clone and run:

   ```bash
   git clone https://github.com/YssfDevOps/BackLogd.git
   cd BackLogd
   git checkout main
   npm ci
   npm run dev
   ```

3. Open **http://localhost:5173** in your browser.
4. Go to **Settings** and paste your free keys (optional — custom entries work with none):
   - **TMDB** — [themoviedb.org → Settings → API](https://www.themoviedb.org/settings/api)
   - **RAWG** — [rawg.io/apidocs](https://rawg.io/apidocs)
5. Press **＋ Add something**, search a title, and add it. Your library stays in this browser.

To pre-fill keys during local dev only, copy `.env.example` to `.env` (never commit `.env`). Anything prefixed `VITE_` is baked into the client bundle.

Optional IGDB time-to-beat: create a free Twitch app at [dev.twitch.tv/console/apps](https://dev.twitch.tv/console/apps), put `TWITCH_CLIENT_ID` and `TWITCH_CLIENT_SECRET` in `.env` (not `VITE_`), restart `npm run dev`, then open a game and click **⏱ Fetch time to beat**.

Install as an app: in Chrome, use **Install BackLogd** from the address bar. Backup anytime from **Settings → Backup & data**.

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

`npm run build` produces a fully static site in `dist/` that can be hosted for free on GitHub Pages, Cloudflare Pages, Netlify, Vercel, or any static host. No database is required. IGDB time-to-beat on a hosted static build needs your own tiny serverless proxy (the bundled Vite proxy only runs in `npm run dev` / `npm run preview`).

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
