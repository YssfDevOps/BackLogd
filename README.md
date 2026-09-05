<p align="center">
  <img src="docs/hero.svg" alt="BackLogd — Watch. Play. Track." width="720" />
</p>

<p align="center">
  <img alt="Local-first" src="https://img.shields.io/badge/data-local--first-5eead4?style=for-the-badge&labelColor=0a0a0d" />
  <img alt="PWA" src="https://img.shields.io/badge/install-PWA-67e8f9?style=for-the-badge&labelColor=0a0a0d" />
  <img alt="No accounts" src="https://img.shields.io/badge/accounts-none-f5d56e?style=for-the-badge&labelColor=0a0a0d" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-8f8c84?style=for-the-badge&labelColor=0a0a0d" />
</p>

<h1 align="center">BackLogd</h1>

<p align="center">
  <strong>A cinematic, local-first tracker for TV, movies, and games.</strong><br />
  Know what you are watching, playing, waiting for — and what to put on next.
</p>

<p align="center">
  <a href="https://yssfdevops.github.io/BackLogd/"><b>Live app</b></a>
  ·
  <a href="#use-it">Install</a>
  ·
  <a href="#features">Features</a>
  ·
  <a href="./docs/ARCHITECTURE.md">Architecture</a>
</p>

---

BackLogd is a static Progressive Web App. Your library lives in **your browser** (IndexedDB). There is no server account, no cloud lock-in, and no hosting bill for your data. Clone it, add free API keys, and you have an independent copy.

|         |                                                                                   |
| ------- | --------------------------------------------------------------------------------- |
| Privacy | Nothing leaves the device unless you export a backup or call TMDB / RAWG yourself |
| Feel    | Cool dark + light themes, wide cinema title cards, poster grids                   |
| Offline | Installable PWA; the library keeps working without a network                      |

## Features

- **Home that feels like a catalog** — Continue watching / playing, want-to-buy, waiting-for-next, and Recent as grids. Empty sections stay hidden.
- **Search & add** — TMDB (TV, movies, anime) and RAWG (games), or a **manual entry with no key**. Movie/TV details include **Where to watch**.
- **Progress that stays honest** — TV season/episode caps, movie percent watched, games split **Owned vs Want to buy**. Status dropdowns are the source of truth.
- **Diary & shelves** — a Letterboxd-style log plus **#tag shelves** and grouped streaming services.
- **Stats & Surprise me** — finish calendar, hours invested, ratings, and a random **released** backlog pick.
- **What's new** — refresh events appear on Home. **Got it** deletes them. Storage is capped at the newest 24.
- **Local-first** — Dexie/IndexedDB, JSON export/import, installable PWA.

## Use it

### Website + Install as app

1. Enable **Settings → Pages → Source = GitHub Actions** on this repo (once).
2. Open **https://yssfdevops.github.io/BackLogd/**.
3. In Chrome, **Install BackLogd** from the address bar.

Paste TMDB / RAWG keys once in **Settings**. Time-to-beat is optional (see IGDB below).

### One-click on this PC

Install [Node.js 20+](https://nodejs.org/), clone, then:

- **Windows:** `scripts/Start-BackLogd.bat`
- **Mac/Linux:** `chmod +x scripts/start-backlogd.sh && ./scripts/start-backlogd.sh`
- or `npm ci` once, then `npm start`

That serves **http://localhost:4173**. Leave the window open while you use the app.

### Why a tiny server exists

Browsers will not run a raw folder of files. GitHub Pages or `npm start` only _serves_ the app. Your **library is not on that server**.

### IGDB (optional)

TMDB and RAWG keys belong in Settings. IGDB needs a Twitch **Client Secret**, so it never ships in the public site.

- Skip it and type **My expected hours**.
- Local: copy `.env.example` → `.env`, add `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET`, then `npm start`.

## Tech stack

| Concern       | Choice                               |
| ------------- | ------------------------------------ |
| Language      | TypeScript (strict)                  |
| UI            | React 19 + React Router              |
| Build         | Vite 6                               |
| Offline / PWA | `vite-plugin-pwa` (Workbox)          |
| Database      | IndexedDB via Dexie                  |
| Metadata      | TMDB, RAWG, optional IGDB            |
| Tests         | Vitest + Testing Library, Playwright |
| Quality       | ESLint + Prettier                    |

```bash
npm start                 # production app + open http://localhost:4173
npm run dev               # hot-reload at http://localhost:5173
npm run build             # type-check + production build
npm run test              # Vitest
npm run test:e2e          # Playwright
```

## Architecture

Provider metadata and your progress are stored separately, so a refresh cannot overwrite ratings, notes, or hours. The UI talks to `LibraryRepository` and provider interfaces — not raw API payloads.

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for the layer-by-layer tour and [`docs/product-spec.md`](./docs/product-spec.md) for the original product brief.

## Backup

**Settings → Backup & data** exports a JSON file (merge or replace on import). API keys are excluded on purpose. Exporting is your backup.

## Attribution

This product uses the **TMDB** API but is not endorsed or certified by TMDB. Game metadata is from **RAWG**. Completion-time estimates, when configured, are from **IGDB**. Trademarks belong to their owners.

## License

[MIT](./LICENSE)
