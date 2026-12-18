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
- TMDB has one air date for the whole world (Dexter: Resurrection is Sunday there and Saturday in Spain). The user corrects it per show with `airDateShift`, a field of theirs that no refresh touches. Read air dates through `scheduleOf` or `localAirDate`, never from `metadata` directly, and never store a shifted date.
- Sync (`src/domain/sync.ts`, `src/services/sync.ts`, `src/providers/github.ts`) keeps one file in the user's private `backlogd-data` repository and merges title by title against `base`, what each title looked like at the last sync. The connection and `base` must stay in the same database as the library: if `base` outlived it, lost titles would look deleted. Only user data counts as a change, never `metadata`. Erasing the library disconnects the device first. Never put the GitHub key in a copy.
- Titles added from TMDB get the id `tmdb-<type>-<id>`, the same on every device. Older ones keep their random id.
- Discover (`src/domain/discover.ts`) lives on the search page while the box is empty. Each card has a + that adds it to the watchlist without opening it, and the preview has the trailer. Its sagas open `SagaDialog`, which only marks them; adding parts to the library happens on the saga page. What the user saw before the app, or does not want, is a mark (`src/domain/marks.ts`), not a library item: it must not reach the library or the statistics.
- `src/utils/appUpdate.ts` registers the service worker and reloads open pages when a new version arrives, unless the user is typing.
- Raise `METADATA_VERSION` when `getDetails` starts storing something new, so every title refreshes once.
- All text goes in `src/i18n/messages.ts` as `[English, Spanish]`. Sentence case, no middle dots between facts, no arrows in links.
- Changes to a title go through `useTitleActions`, which shows the message and Undo.

### Interface

- Tokens are at the top of `src/styles/global.css`. Dark is true black, light is `#f5f5f7`. Colour always means something: blue is progress, selection and today, green is out and not watched, orange is an episode with a date, pink is a premiere, yellow is a rating. Use the `tone-*` classes, which set `--tone`. `signalOf` in `src/domain/signal.ts` decides which one a title gets. The theme is `data-theme` on `<html>`.
- The same five places are a floating bar on top, and a floating glass tab bar at the bottom under 800px that shrinks to its icons while scrolling down (`.topbar.reading`). Anything above it adds `--tabs-height` and the safe area. Search, statistics and settings are always at the top right.
- `Ambient` puts the blurred artwork of the page behind it. Content sits on `.panel`.
- What is announced and not out yet is pink everywhere, with or without a date, and has its own Coming soon tab (`libraryTabOf`), apart from the watchlist of things you can watch now.
- Motion lives in `src/hooks/useMotion.ts` (poster tilt, sliding pill, counting, parallax) and in view transitions: links between pages take `viewTransition`. Everything stops with reduced motion. Never give `view-transition-name` to the parent of something with `backdrop-filter`, or to that thing itself: the blur is lost and it flashes as a flat box. Pressing anything during a page change ends it (`src/utils/viewTransitions.ts`), so going back at once works.
- A page only scrolls when it has more to show. From 1041px wide the calendar is exactly as tall as the window and only its list scrolls; `CalendarPage` works out how many titles fit in a day from the same heights as the CSS.
- `Shelf` rows scroll sideways; their arrows sit in the row's header, never over a card, and keep their place even when there is nothing to scroll, so the page does not move. A phone swipes and shows none.
- Images go through `Poster`, which gives TMDB every size (`srcset`) and how wide it is shown, so each screen downloads the smallest sharp one. Pass `width` when the class does not say it. The home spotlight only loads the artwork of slides already shown and the next one.
- Under a poster there are about 110px on a phone: `cardStatus` gives one short line in the colour of its status, the same as the tabs, and it must never be cut off. The day goes on the badge and the rating on the poster.
- `BackButton` shows on every page that is not one of the five places. State a page should still have when the user comes back (filters, month, row position) goes in `useKeptState`, not `useState`.
- `Hero` is always dark, in both themes, and must not clip: its menus open over the page.
- Episode viewer: pointing at a number previews it, clicking keeps it. Its lines have fixed heights so that nothing on the page moves. Never go back to popovers over the grid.
- Season tabs up to 6 seasons, a menu beyond that. Watch order is a `Shelf`, so it can be any length.
- Check both themes, 390px and 1440px, and the long cases: Supernatural (15 seasons), My Hero Academia (seasons and movies), Black Clover (mega-season).
- The user uses Firefox: check there too, not only in Chromium.
- The logo is `public/favicon.svg`, two screens stacked into a B; `LogoMark` draws the same paths without the tile. Change both and run `npm run icons`; raise the `v3` in the icon names (script, `vite.config.ts`, `index.html`), or installed apps keep the old icon.
