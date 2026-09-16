# AGENTS.md

## Cursor Cloud specific instructions

BackLogd is a local-first Vite + React PWA. Library data lives in IndexedDB (`backlogd`); there is no backend.

- Dev server: `npm run dev` on port `5173` (`vite --host`). Demo against that origin with a hard refresh — a leftover Playwright preview on `4173` can serve a stale service worker.
- Standard commands are in `package.json` and `README.md`: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build`.
- Optional TMDB / RAWG keys live in Settings (or `VITE_TMDB_API_KEY` / `VITE_RAWG_API_KEY` for local demos). Never commit `.env` or keys.
- Nav under 860px is an off-canvas sidebar (hamburger in the mobile top bar). Library grid vs list is stored in `localStorage` key `backlogd-library-layout`.
- Theme is `settings.theme` (`dark` | `light`) applied as `document.documentElement.dataset.theme`. Accent is `settings.accent` (`sky` | `teal` | `indigo` | `violet` | `cyan` — never gold) as `dataset.accent`. Locale is `settings.locale` (`system` | `en` | `es`) via `document.documentElement.lang` and `src/i18n/messages.ts`. Toggle theme from the sidebar or Settings → Appearance.
- Search / Add defaults to **All** (one box across TV, movies, and games) plus the existing type tiles. Home also has a library-wide search. Duplicate titles (same type + year + normalized name) can be merged in Settings.
- Upcoming is a Monday-first **month/week calendar** with a list fallback. Round nav buttons sit in the calendar header.
- TV Progress: season pills (anime cours when detected), episode number+date grid, hover/focus popover with still + title (portaled so it does not clip or sit under the cinema still), **Watched up to here**, specials hidden by default (`settings.hideSpecials`). Share a poster PNG from Details. Game cards prefer Steam portrait art (`library_600x900`, then `hero_capsule`) and fall back to a cropped screenshot if those 404.
- Shelves include **Sets** (TMDB collections / RAWG series) alongside tags and streaming.
- Up next / Favorite buttons are removed from the UI. Domain fields `priority` and `favorite` still exist for old data. Diary and Surprise Me pages are removed; `activityLog` still feeds the Statistics finish calendar.
- TMDB `getDetails` requests `append_to_response=watch/providers`. Region comes from Settings `watchProviderRegion` or the browser locale. Display/filter names are canonicalized (Apple TV, Prime Video, Max, Disney+).
- Home leads with three **type tiles** (TV / Movies / Games). Continue watching / playing and Want to buy stay poster grids. **Waiting** is a compact two-column list; **View all** opens `/tv?shelf=waiting`. Continue watching **View all** opens `/tv?shelf=watching` (or `/movies?shelf=watching` if the shelf is only movies).
- TV / Movies library shelves: All · Watching · Waiting (TV only). `?shelf=watching|waiting|owned|want` is consumed on load, then stripped from the URL.
- Statistics uses the same type tiles, then paired **insight cards** (Progress|Time, Games|Ratings, months|calendar, genres full width). Do not dump a flat stat-grid of every number.
- Logo is a sky-to-blue tile with a light “B” (`LogoMark` uses unique gradient ids). It must stay visible in both themes. PWA/install PNGs in `public/icons/` are generated from that same mark (`node scripts/generate-icons.mjs`) — do not leave the old bookmark/play raster. Nav/section icons are stroke-only (`src/components/icons.tsx`).
- Title-card close sits in the Progress/Details header row. Do not absolutely position it over the tabs.
- Poster cards show title + two facts + status only. List view needs extra padding between the poster and the title/meta — do not hug the image.
- Title details: cinema still on the left. The right rail has **Progress** and **Details** tabs. TV Progress uses a now-strip (episode title + air date), season pills (browse only; anime cours when detected), and an episode **number + date grid**. Hover/focus a cell for still + title and **Watched up to here**. Specials (season 0) stay hidden unless shown. Unreleased episodes use a dashed, sky-tinted chip (not yellow). Game Progress shows a readable synopsis; Details does not clip the overview. Rating, tags, notes, position, share card, and extras live on Details. Do not show Added/Updated.
- Search / Add uses the same type tiles as Home plus an **All** tile, a search field with icon, and list-style result cards. Manual add sits in a panel under the results.
- Product spec lives at `docs/product-spec.md`. One-click launchers are `scripts/Start-BackLogd.bat` and `scripts/start-backlogd.sh`.
- Shelves (`/collections`) splits **franchise sets**, **#tag shelves**, and **grouped streaming services**. Detail-panel tag chips deep-link to `/collections?tag=`; collection chips go to `/collections?set=`.
- Home **What's new** shows unseen items only. **Got it** deletes the feed (`clearUpdates`). Refresh also prunes IndexedDB to the newest 24 updates so the list cannot grow forever.
- Do not put large radial washes on `body` while `html/body` are `height: 100%` — that paints a faded square that appears to follow scroll. Keep page backgrounds flat (`--bg-0`) and let the document grow with content.
