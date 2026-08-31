# AGENTS.md

## Cursor Cloud specific instructions

BackLogd is a local-first Vite + React PWA. Library data lives in IndexedDB (`backlogd`); there is no backend.

- Dev server: `npm run dev` on port `5173` (`vite --host`). Demo against that origin with a hard refresh — a leftover Playwright preview on `4173` can serve a stale service worker.
- Standard commands are in `package.json` and `README.md`: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build`.
- Optional TMDB / RAWG keys live in Settings (or `VITE_TMDB_API_KEY` / `VITE_RAWG_API_KEY` for local demos). Never commit `.env` or keys.
- Nav under 860px is an off-canvas sidebar (hamburger in the mobile top bar). Library grid vs list is stored in `localStorage` key `backlogd-library-layout`.
- **Up next** is the existing `priority` field (`> 0` = queued). Surprise me prefers queued backlog titles when any exist.
- TMDB `getDetails` requests `append_to_response=watch/providers` and stores names on `metadata.watchProviders`.
