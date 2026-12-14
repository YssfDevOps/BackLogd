# Architecture

BackLogd is a static, local-first PWA. The library lives in IndexedDB and metadata comes from TMDB, with a key the user enters in Settings. There is no backend. If the user connects it, a private GitHub repository of theirs holds a shared copy of the library.

Dependencies point inward:

```
pages, components        presentation
hooks, context, services orchestration and side effects
domain                   types and pure rules, no React
db, providers            IndexedDB and TMDB
```

| Path                                                                      | What lives there                                                                                                                                                              |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/episodes.ts`                                                  | Everything that counts episodes: what is watched, what has aired, what is next, how long it takes. Cards, pages, calendar and statistics all use it, so they cannot disagree. |
| `src/domain/status.ts`                                                    | The status people see, derived from the episodes and the stored `trackingState`.                                                                                              |
| `src/domain/progress.ts`                                                  | What each action changes. Returns a `Partial<LibraryItem>`.                                                                                                                   |
| `src/domain/animeSeasons.ts`, `animeMovies.ts`                            | Splits TMDB mega-seasons into the seasons people know, and builds the watch order.                                                                                            |
| `src/domain/calendar.ts`, `stats.ts`, `watchProviders.ts`, `franchise.ts` | One module per screen that needs rules.                                                                                                                                       |
| `src/db/`                                                                 | `database.ts` is the versioned Dexie schema (add a `.version(n)` block, never edit an old one). `repository.ts` is the only way in.                                           |
| `src/providers/tmdb.ts`                                                   | TMDB adapter. Raw API shapes do not leave this file.                                                                                                                          |
| `src/services/refresh.ts`                                                 | Background refresh: limited by age and concurrency, one failure never stops the rest.                                                                                         |
| `src/hooks/useTitleActions.ts`                                            | Every change a user can make to a title, with its message and Undo.                                                                                                           |
| `src/i18n/`                                                               | `messages.ts` holds every string as `[English, Spanish]`; `format.ts` turns dates, durations and episodes into text.                                                          |
| `src/styles/global.css`                                                   | Design tokens and all styles.                                                                                                                                                 |

## Decisions worth knowing

- **Provider data and user data are separate.** A refresh only writes `metadata`; progress, ratings, notes and dates are never touched.
- **Progress is linear.** `progress` stores the last episode watched, in TMDB numbering. Display seasons are only a view over it.
- **Episodes are stored with the title.** `getDetails` asks for the seasons in the same call (`append_to_response=season/1,season/2…`) and keeps each episode’s length and the dated schedule. Finished seasons are not downloaded again.
- **`METADATA_VERSION`** makes every title refresh once when the stored details gain a field. Raise it instead of migrating the database.
- **Sync is a three-way merge.** Each device remembers a fingerprint of every title as it was at the last sync (`base`). A title that differs from `base` on one side takes that side; on both sides, the latest change. Missing titles were deleted only if the other side has not touched them. Saving names the version it read, so two devices cannot overwrite each other: the second one merges again.
- **Loading.** The five places are in the first download; other pages load the first time they open, and the router waits for them. Libraries are a separate file, so a new version only downloads the app. The service worker keeps TMDB images for 30 days and Discover's lists for 8 hours.
- **Discover never stores suggestions.** It asks TMDB for recommendations from up to 12 titles the user liked and for lists of well rated titles, and filters them locally.
- **Old data stays readable.** Fields that are no longer shown (`favorite`, `priority`, `tags`) and game entries from earlier versions are left in the database and ignored.

## Tests

Vitest covers the domain, repository, TMDB adapter (with a stubbed `fetch`), refresh and copies. Playwright covers adding, marking, reloading, removing and undoing against a production build.
