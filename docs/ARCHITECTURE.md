# Architecture

BackLogd is a **local-first, static Progressive Web App**. The library lives in
the browser's IndexedDB. External metadata is fetched from provider APIs using
keys the user supplies at runtime. The only server-side piece is an **optional
local Vite proxy** for IGDB time-to-beat (`/api/igdb/time-to-beat`) so the Twitch
client secret never reaches the browser.

The codebase is organized in clear layers so any developer can find their way
around quickly. Dependencies point **inward**: UI depends on hooks/services,
which depend on the domain and data layers, which depend on nothing app-specific.

```
UI (pages, components)
        │  React, presentation only
        ▼
hooks / context / services      ← orchestration, side effects
        │
        ▼
domain (types + pure logic)     ← framework-agnostic business rules
        │
        ▼
db (Dexie repository)  +  providers (TMDB/RAWG adapters)
        │                         │
     IndexedDB                External APIs
```

## Directory guide

| Path              | Responsibility                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/domain/`     | Framework-agnostic types and **pure logic**. `types.ts` (data model, splitting provider-owned vs. user-owned fields), `media.ts` (item builders + `mergeProviderMetadata` + library search), `progress.ts` (TV/movie progress transitions), `tvStatus.ts` (derives "waiting for next episode/season"), `picker.ts` (backlog picker + estimated-hours buckets), `stats.ts`. All easily unit-tested. |
| `src/db/`         | Persistence. `database.ts` defines the **versioned** Dexie schema (bump a new `.version(n)` block, never edit an old one). `repository.ts` is the storage abstraction the app depends on instead of Dexie directly.                                                                                                                                                                                |
| `src/providers/`  | External metadata behind interfaces (`MetadataProvider`, `GameLengthProvider`). `tmdb.ts`, `rawg.ts`, `gameLength.ts` (IGDB via a user-owned proxy), and `registry.ts` which builds the active set from settings. Raw API shapes never leak past this layer.                                                                                                                                       |
| `src/services/`   | Cross-cutting orchestration. `refresh.ts` runs the TTL-bounded, concurrency-limited, offline-safe metadata refresh and computes update events.                                                                                                                                                                                                                                                     |
| `src/context/`    | React context. `SettingsContext` loads/saves settings and exposes the provider registry.                                                                                                                                                                                                                                                                                                           |
| `src/hooks/`      | Reactive glue. `useLibrary` (live queries + item mutations), `useRefresh` (auto/manual refresh + update badges), `useOnlineStatus`.                                                                                                                                                                                                                                                                |
| `src/components/` | Reusable UI: `Layout`, `MediaCard`, `DetailPanel`, `ErrorBoundary`, `CommandPalette`, `ExpandableText`.                                                                                                                                                                                                                                                                                            |
| `src/pages/`      | Route screens: `Dashboard`, `LibraryPage`, `AddPage`, `UpcomingPage`, `StatsPage`, `SurprisePage`, `SettingsPage`.                                                                                                                                                                                                                                                                                 |
| `src/utils/`      | Small pure helpers: `id`, `time`, `backup` (JSON export/import + validation), `commands` (palette), `text` (word-safe truncate).                                                                                                                                                                                                                                                                   |
| `src/styles/`     | Design tokens + global styles (`global.css`).                                                                                                                                                                                                                                                                                                                                                      |
| `e2e/`            | Playwright end-to-end specs.                                                                                                                                                                                                                                                                                                                                                                       |
| `scripts/`        | Build-time tooling (e.g. `generate-icons.mjs`).                                                                                                                                                                                                                                                                                                                                                    |

## Key design decisions

- **Provider-owned vs. user-owned data are separated** in `LibraryItem`. Metadata
  refreshes only touch provider fields (`mergeProviderMetadata` / `repository.patchMetadata`),
  so user progress, notes, ratings, tags, and manual overrides are never lost.
- **The UI depends on abstractions.** Storage goes through `LibraryRepository`;
  external data goes through the provider interfaces. Either could be swapped
  (e.g. a different DB, or a `HowLongToBeatProvider`) without touching the UI.
- **Business rules are pure functions** in `domain/` (progress transitions,
  `deriveTvStatus`, backup validation, change detection), which keeps them
  trivially testable and keeps components declarative.
- **The database schema is explicitly versioned** to support forward migrations.
- **Secrets stay client-side.** API keys live only in the browser (or `VITE_*`
  env for local dev) and are excluded from backups; the IGDB integration is
  designed to run through a user-owned server-side proxy.

## Data flow example — adding a title

1. `AddPage` calls `registry.search()` → the relevant `MetadataProvider`.
2. On add, it fetches full details (`getDetails`) so genres/runtime/airing info
   auto-fill, builds a `LibraryItem` via `buildLibraryItem`, and persists it with
   `LibraryRepository`.
3. `useLiveQuery` pushes the new item into every screen reactively.
4. On next launch, `useAutoRefresh` refreshes stale items; `detectChanges`
   records `UpdateEvent`s surfaced as "What's new" plus a nav badge.

## Testing

- **Unit/component** (Vitest + Testing Library, jsdom, `fake-indexeddb`): domain
  logic, the repository, providers (mocked `fetch`), and the add flow.
- **End-to-end** (Playwright): the critical add → persist → edit journey against
  a production build.

See the root `README.md` for setup and scripts.
