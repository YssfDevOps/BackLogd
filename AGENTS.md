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
- Home uses **grids**, not horizontal rails: Continue watching / playing, Want to buy, Waiting, Recent.
- Shelves (`/collections`) splits **#tag shelves** from **grouped streaming services**. Detail-panel tag chips deep-link to `/collections?tag=`.
- Surprise me (`pickFromBacklog`) skips `releaseState === 'upcoming'` and any `releaseDate` still in the future.
- Movies show a full release day via `formatReleaseLabel`. TV episode lists in the detail panel sit above the overview and window long seasons around the current episode.
- Title details open as a **wide landscape cinema card** (not a tall form and not a right drawer): backdrop + poster on the left, compact tracking on the right. Backdrop click, Escape, and the close button dismiss it; the page behind does not scroll. Notes, source, and remove live under **Notes & more**.
- Home **What's new** shows unseen items only. **Got it** deletes the feed (`clearUpdates`). Refresh also prunes IndexedDB to the newest 24 updates so the list cannot grow forever.
