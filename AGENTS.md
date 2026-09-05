# AGENTS.md

## Cursor Cloud specific instructions

BackLogd is a local-first Vite + React PWA. Library data lives in IndexedDB (`backlogd`); there is no backend.

- Dev server: `npm run dev` on port `5173` (`vite --host`). Demo against that origin with a hard refresh — a leftover Playwright preview on `4173` can serve a stale service worker.
- Standard commands are in `package.json` and `README.md`: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build`.
- Optional TMDB / RAWG keys live in Settings (or `VITE_TMDB_API_KEY` / `VITE_RAWG_API_KEY` for local demos). Never commit `.env` or keys.
- Nav under 860px is an off-canvas sidebar (hamburger in the mobile top bar). Library grid vs list is stored in `localStorage` key `backlogd-library-layout`.
- Theme is `settings.theme` (`dark` | `light`) applied as `document.documentElement.dataset.theme`. Toggle it from the sidebar or Settings → Appearance. Palettes are separate, not inverted copies.
- Up next / Favorite buttons are removed from the UI. Domain fields `priority` and `favorite` still exist for old data and Surprise still prefers queued backlog items internally.
- TMDB `getDetails` requests `append_to_response=watch/providers`. Region comes from Settings `watchProviderRegion` or the browser locale. Display/filter names are canonicalized (Apple TV, Prime Video, Max, Disney+).
- Diary (`/activity`) is built from `activityLog`. If an item has a log but `completedAt` / `startedAt` never made it in (older game finishes), those timestamps are still shown.
- Home leads with three **type tiles** (TV / Movies / Games) — no “Total titles”. Shelves below stay grids: Continue watching / playing, Want to buy, Waiting, Recent.
- Statistics uses the same type tiles, then grouped **insight cards** (Progress, Time, Games, calendar). Do not dump a flat stat-grid of every number.
- Logo is a sky-to-blue tile with a light “B” (`LogoMark` uses unique gradient ids). It must stay visible in both themes.
- Poster cards show title + two facts + status only. Game cards do not list play mode, tags, or providers on the face.
- Title details: cinema still on the left. The right rail is type-specific and compact — TV now-strip + season pills + episode list; movies use matching Position/Runtime **metric** tiles; games show ownership, play state, hours. Rating, tags, notes, and extra metadata live under **More**.
- Product spec lives at `docs/product-spec.md`. One-click launchers are `scripts/Start-BackLogd.bat` and `scripts/start-backlogd.sh`.
- Shelves (`/collections`) splits **#tag shelves** from **grouped streaming services**. Detail-panel tag chips deep-link to `/collections?tag=`.
- Surprise me (`pickFromBacklog`) skips `releaseState === 'upcoming'` and any `releaseDate` still in the future.
- Home **What's new** shows unseen items only. **Got it** deletes the feed (`clearUpdates`). Refresh also prunes IndexedDB to the newest 24 updates so the list cannot grow forever.
