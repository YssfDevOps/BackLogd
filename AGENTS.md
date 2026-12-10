# AGENTS.md

## Cursor Cloud specific instructions

BackLogd is a local-first Vite + React PWA for shows and movies. Library data lives in IndexedDB (`backlogd`); there is no backend. Read `docs/ARCHITECTURE.md` for the layers and `docs/product-spec.md` for what each screen is for.

- Dev server: `npm run dev` on port `5173`. Checks: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm run test`, `npm run build`. A leftover preview on `4173` can serve a stale service worker.
- The TMDB key lives in Settings (or `VITE_TMDB_API_KEY` for local demos). Never commit `.env`, keys or a library copy.
- **Never lose user data.** Keep old databases and copies readable. A refresh writes `metadata` only. Fields that are not shown (`favorite`, `priority`, `tags`) and old game rows stay in storage.
- **Games and specials (season 0) are gone on purpose.** Do not bring them back.
- Count episodes only through `src/domain/episodes.ts`, and read the status through `deriveStatus`. Do not compare `trackingState` in the UI to decide whether a show is being watched or up to date.
- Progress is stored in TMDB numbering. Show it through `f.code(item, ref)`, which maps mega-seasons (Jujutsu Kaisen, Black Clover) to the seasons people know.
- The calendar uses `metadata.schedule` (all dated episodes). `nextEpisode*` is only a fallback for titles not refreshed yet.
- Raise `METADATA_VERSION` when `getDetails` starts storing something new, so every title refreshes once.
- All text goes in `src/i18n/messages.ts` as `[English, Spanish]`. Sentence case, no middle dots between facts, no arrows in links.
- Changes to a title go through `useTitleActions`, which shows the message and Undo.

### Interface

- Tokens are at the top of `src/styles/global.css`. Dark is true black, light is `#f5f5f7`. `--accent` is only for progress, selection, links and today. The theme is `data-theme` on `<html>`.
- The same five places are a floating bar on top, and a tab bar at the bottom under 800px. Search, statistics and settings are always at the top right.
- `Hero` is always dark, in both themes, and must not clip: its menus open over the page.
- Episode viewer: pointing at a number previews it, clicking keeps it. Its lines have fixed heights so that nothing on the page moves. Never go back to popovers over the grid.
- Season tabs up to 6 seasons, a menu beyond that. Watch order is a `Shelf`, so it can be any length.
- Check both themes, 390px and 1440px, and the long cases: Supernatural (15 seasons), My Hero Academia (seasons and movies), Black Clover (mega-season).
- The logo is `public/favicon.svg`. Change it there and run `npm run icons`; raise the `v2` in the icon names (script, `vite.config.ts`, `index.html`), or installed apps keep the old icon.
