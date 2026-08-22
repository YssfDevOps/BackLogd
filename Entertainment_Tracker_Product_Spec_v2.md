# Personal Entertainment Tracker — Product Specification & Coding-Agent Brief

## 1. Mission

Build a polished, zero-cost, local-first personal entertainment tracker for **TV shows, movies, and video games**.

The product is primarily for personal use, but the source code must be public/reusable so another person can clone the GitHub repository, configure their own API keys, and obtain an independent copy of the same application. No user's personal library or progress should be visible to another user.

This project should also be strong enough to showcase in a software-engineering portfolio: clean architecture, thoughtful UX, maintainable code, tests, documentation, and sensible engineering decisions matter.

## 2. Core constraints

These are non-negotiable:

- The product must be usable without paying for hosting, databases, APIs, authentication providers, or other infrastructure.
- Prefer open-source libraries and free/non-commercial API tiers.
- Do not require a centralized backend for the MVP.
- User data must be stored locally on the user's device/browser.
- The app must not require login or registration in the MVP.
- Each installation/browser profile must be independent.
- Never commit API keys, tokens, or secrets to Git.
- The app must continue displaying the user's existing library if an external API is temporarily unavailable.
- External metadata refreshes must never overwrite user-owned data such as progress, notes, rating, status, tags, or custom fields.

## 3. Recommended product form

Implement the MVP as a **local-first Progressive Web App (PWA)** rather than a traditional hosted multi-user web application or a native desktop application.

Recommended default stack:

- **TypeScript**
- **React**
- **Vite**
- **PWA support** so the app can be installed on desktop and opened like a normal application
- **IndexedDB** for persistent local data, preferably through a small abstraction such as Dexie
- A lightweight state-management solution only if genuinely useful; avoid unnecessary complexity
- Component/unit tests with a modern test runner and end-to-end tests for the most important flows

The coding agent may replace a specific library if there is a strong technical reason, but it should preserve the architecture: static/local-first, zero-cost, installable, and maintainable.

### Why this architecture

A PWA provides the visual experience of an app while remaining easy to develop, run locally, publish as a portfolio project, and optionally deploy on free static hosting. Local browser storage removes the need for a paid database, user accounts, or a server.

## 4. External metadata providers

Create a provider abstraction so external APIs can be replaced later without rewriting the application.

### Movies and TV

Use **TMDB** for movie and TV metadata, including where available:

- Title and original title
- Poster and backdrop
- Description / overview
- Genres
- Release / first-air date
- Seasons and episodes
- Episode names
- Episode air dates
- Runtime
- Status
- Future season/episode information

The application must include the attribution required by TMDB in an About/Credits area.

### Games

Use **RAWG** for video-game metadata, including where available:

- Name
- Cover/background image
- Description
- Release date
- Platforms
- Genres
- Developers/publishers
- Stores or official links
- Ratings / metadata when useful

Respect the provider's free-plan limits and attribution requirements.

### Game completion-time estimates

For games, also support **estimated time to beat** when a reliable zero-cost provider is available. This is especially useful for backlog and future games because the user should be able to understand approximately how large a time commitment a game is before starting it.

Preferred provider: **IGDB Game Time To Beat**. Keep this integration separate from RAWG so RAWG can remain the main game-metadata provider while IGDB supplies completion-time estimates.

Where data is available, store and display:

- Fast / credits-focused completion estimate
- Normal completion estimate, including some optional content
- 100% / completionist estimate
- Number of submitted samples when the provider exposes it
- Provider name and last-refresh timestamp

Display estimates in human-friendly hours, for example:

> Fast: ~18 h · Normal: ~27 h · 100%: ~46 h

Useful UX built on this data:

- Show the estimates on the game detail screen.
- Optionally show the normal estimate directly on backlog/wishlist cards.
- Allow sorting the backlog by estimated completion time.
- Allow a useful filter such as `Under 10 hours`, `10–25 hours`, `25–50 hours`, and `50+ hours` if this remains simple.
- A future dashboard card may surface a short game from the backlog when the user wants something quick to finish.

Do **not** make game-length data mandatory. Many games, especially unreleased titles, multiplayer-only games, DLC, or obscure releases, may not have an estimate. The UI must handle missing data cleanly.

#### HowLongToBeat compatibility and safety

HowLongToBeat is a useful product reference for this feature, but do **not** assume that it has an official stable public API. Do not build the core product around an unofficial scraper or undocumented private endpoint without explicitly documenting the fragility, legal/terms considerations, and maintenance risk.

Prefer an official documented provider such as IGDB. If a future official HowLongToBeat API becomes available under acceptable free-use terms, the provider abstraction should make it possible to add a `HowLongToBeatProvider` later without changing the domain/UI layers.

Also allow a **manual game-length override** so the user can enter their own expected number of hours when no provider data exists or when they disagree with the estimate. Manual user values must never be overwritten by metadata refreshes.

#### IGDB integration constraint

IGDB authentication requires application credentials and its API is not designed for direct browser calls. Therefore, do not expose an IGDB client secret in the PWA. If IGDB completion times are implemented, use one of these approaches:

1. **Preferred:** a tiny zero-cost serverless proxy/function owned by the user, storing the secret server-side.
2. A different official free provider with equivalent completion-time data and browser-safe authentication, if one becomes available and is technically preferable.
3. If neither is appropriate for the MVP, keep the provider interface and manual duration fields, document the limitation, and implement IGDB as a later optional enhancement.

Any optional proxy must preserve the project's zero-cost goal, have minimal scope, and be documented so another person cloning the repository can deploy/configure their own independent instance.

### API credentials

Do not embed the maintainer's personal API credentials in the repository.

Provide a Settings screen where each user can configure their own provider credentials locally. Include clear setup instructions in the README and an optional `.env.example` for development if useful. Make it obvious which values are client-visible in a static PWA.

## 5. Product information architecture

The app has three primary modes:

1. **TV Shows**
2. **Movies**
3. **Games**

A global dashboard should summarize all three.

Avoid modeling every list as a single hardcoded status. In several cases, the user's original categories mix independent concepts such as whether something is released, whether the user owns it, and whether they are currently consuming it.

Prefer separate dimensions where appropriate.

Examples:

- `releaseState`: upcoming / released / unknown
- `trackingState`: planned / active / paused / completed / dropped
- `ownershipState` for games: owned / not-owned / unknown
- `playMode` for games: single-player / online / mixed / unknown

This makes filtering and future features much easier than creating dozens of mutually exclusive statuses.

## 6. Global dashboard

Create a home/dashboard view with useful personal information rather than only three navigation buttons.

Suggested sections:

- Continue Watching
- Continue Playing
- Upcoming Releases
- Waiting for Next Episode / Season
- Recently Added
- Recently Updated
- Backlog summary
- Library counts by category

Cards should be clickable and open a rich detail page or side panel.

## 7. Search and add flow

The user must never need to edit source code to add content.

Provide a global **Add / Search** experience:

1. User chooses TV, Movie, or Game, or uses a unified search.
2. Search the appropriate external provider.
3. Display image, title, year/date, and enough metadata to distinguish duplicate names.
4. User selects an item.
5. App imports the provider metadata automatically.
6. User chooses initial personal state/progress.
7. Item is saved locally.

Requirements:

- Prevent accidental duplicate additions, while allowing intentional duplicates only if there is a legitimate use case.
- Support a **manual/custom item** when an API cannot find something.
- Search should have loading, empty, offline, rate-limit, and API-error states.
- Use debouncing/caching so typing does not waste API quota.

## 8. TV Shows

### Main user needs

Track shows that the user:

- Plans to watch
- Is currently watching
- Has paused
- Is waiting for a new episode
- Is waiting for a new season
- Has completed
- Has dropped

### Progress

For currently watched shows store at least:

- Current season number
- Current episode number
- Episode title when known
- Optional position within the episode

For interrupted viewing, allow the user to save a playback position, preferably internally as seconds while displaying it naturally as `HH:MM:SS` or `MM:SS`.

Example:

> Season 2 · Episode 5 · 31:42

Provide fast actions such as:

- Mark episode complete
- Next episode
- Save current position
- Pause show
- Mark season complete
- Mark series complete

### Automatic TV updates

When metadata becomes stale, refresh it from the provider and detect useful changes such as:

- A new episode now has an air date
- A future season appears
- A show has moved from upcoming to released/airing
- The next episode changes

Display these as in-app updates/badges. Do not depend on a paid background notification service.

## 9. Movies

Support at least these user states:

- Plan to watch — unreleased
- Plan to watch — released
- Watching
- Paused
- Watched
- Dropped

Because `released/unreleased` is objective provider metadata and `plan/watching/watched` is personal state, model them separately when possible rather than duplicating lists.

### Movie progress

For a movie being watched or paused, allow saving the current position in the movie.

Show:

- Current playback position
- Runtime
- Optional percentage progress
- Resume action

## 10. Games

The game tracker needs more dimensions than movies/TV.

Track:

### Release

- Upcoming / unreleased
- Released

### Ownership

- Owned
- Not owned / wishlist

### Play state

- Backlog
- Playing
- Paused
- Completed
- Dropped

### Play mode

- Story / single-player
- Online / multiplayer
- Mixed

Provide convenient filtered views matching the original intent, for example:

- Wishlist — unreleased
- Wishlist — released
- Owned backlog
- Currently playing — story
- Currently playing — online
- Completed games

Useful optional personal fields:

- Platform being played on
- Hours played
- Personal rating
- Notes
- Manual expected completion hours / personal duration override

### Estimated time to beat

When available, game cards/details should surface completion-time estimates from the configured game-length provider. Keep these estimates distinct from `hoursPlayed`, which represents the user's actual progress.

Recommended display fields:

- `fastEstimateSeconds` — credits-focused / minimal-extra estimate
- `normalEstimateSeconds` — typical playthrough with some extras
- `completionistEstimateSeconds` — approximately 100% completion
- `estimateSampleCount` — when available
- `gameLengthProvider`
- `gameLengthLastRefreshAt`
- `manualExpectedHours` — user-owned override

When `manualExpectedHours` exists, make it visually clear that it is the user's own estimate. Provider refreshes must not delete or overwrite it.

For unreleased games, it is acceptable for all provider estimates to be unavailable until enough data exists after release.

## 11. Shared personal metadata

All media types should support user-owned metadata where sensible:

- Personal rating
- Notes
- Tags
- Favorite flag
- Priority
- Date added
- Date started
- Date completed
- Last activity date

These fields must be clearly separated from provider-owned metadata.

## 12. Detail screen

Every item should have a visually rich detail page/overlay using its backdrop/poster artwork.

Common information:

- Artwork
- Title
- Release date/year
- Description
- Genres
- Relevant provider metadata
- Personal status
- Personal progress
- Notes/tags/rating
- Last updated timestamp

Provide obvious edit, refresh-metadata, and remove actions.

Destructive actions should require a clear confirmation.

## 13. Library experience

Each section should support:

- Grid view
- Search within personal library
- Filters
- Sorting
- Empty states

Useful filters/sorts include:

- Status
- Release state
- Genre
- Year/release date
- Date added
- Last activity
- Rating
- Alphabetical
- Platform for games
- Ownership for games

## 14. Release tracking and freshness

The application should know when tracked content changes from upcoming to released and should surface upcoming relevant dates.

Implement a simple metadata-refresh strategy:

- Store provider metadata locally.
- Store `lastProviderRefreshAt`.
- On application start, refresh only items older than a reasonable TTL such as 12–24 hours.
- Also provide manual Refresh actions.
- Rate-limit/constrain parallel requests.
- If the network/API is unavailable, use cached metadata without breaking the app.
- Compare old and new metadata and create local update events for meaningful changes.

Do not build a scraping system if the selected APIs already provide the information.

## 15. Upcoming / calendar view

Include an Upcoming view, either in the MVP if straightforward or immediately after it.

It should combine relevant dates across the library:

- Movie releases
- Game releases
- TV episode air dates
- New TV seasons when the API exposes a date

Allow filtering by media type and time range.

## 16. Data persistence, backup, and portability

Use IndexedDB as the primary local database.

The local database should have an explicit schema version and migration strategy.

Must support:

- Export entire personal library/settings as JSON
- Import a previously exported backup
- Validation before import
- Confirmation before replacing/merging data

Prefer supporting both **replace** and **merge** import modes eventually.

This is important because there is no cloud account or server-side backup.

## 17. Offline behavior

The PWA should remain useful without internet access.

Offline:

- Existing local library must load.
- Existing cached artwork/metadata should be shown when available.
- Progress, statuses, notes, ratings, etc. must remain editable.
- Provider search and metadata refresh can clearly indicate that internet is required.

## 18. Design direction

The visual direction should feel modern, premium, cinematic, and minimal.

Inspiration may come from the product qualities of **Stremio** and **Apple interfaces**, but do not copy their exact layouts, assets, trademarks, or proprietary design.

Desired characteristics:

- Dark mode as the primary theme
- High-quality poster/backdrop-driven UI
- Spacious layout
- Strong typography hierarchy
- Subtle gradients/transparency/blur only where they improve readability
- Smooth micro-interactions
- Clear selected/hover/focus states
- Responsive layout for desktop first, but usable on tablet/mobile
- Accessible contrast
- Keyboard navigation for common actions
- Reduced-motion support

Avoid making every surface glassmorphic or excessively animated.

## 19. Suggested navigation

Desktop example:

- Home
- TV Shows
- Movies
- Games
- Upcoming
- Search / Add
- Settings

Within TV/Movies/Games, use filters/tabs rather than separate pages for every status unless UX testing suggests otherwise.

## 20. Branding

Do not block implementation on final branding. Make app name/logo easy to replace from one configuration/theme area.

Possible working names to explore:

- TrackShelf
- QueueVerse
- Playframe
- WatchPlay
- MediaTrail
- Backlog One
- Continuum
- NextUp

Before adopting a permanent public name, verify domain/trademark conflicts separately.

Logo direction:

- Simple geometric mark combining a play triangle with a bookmark/check/progress motif
- Must work as a small PWA/app icon
- Avoid directly resembling Netflix, Stremio, Apple, Steam, TMDB, RAWG, or other existing brands

## 21. Settings

Provide a Settings area for:

- TMDB credential
- RAWG credential
- Optional game-length provider configuration
- Optional IGDB/proxy endpoint configuration if that integration is enabled
- Theme/preferences
- Metadata refresh controls
- Data export/import
- Clear local data
- About/Credits
- App/version information

Credentials and settings must stay local to the user's installation/browser.

## 22. About / Credits / API attribution

Add a dedicated About/Credits screen and satisfy all provider attribution requirements.

Provider integrations should be isolated behind adapters such as:

- `TmdbProvider`
- `RawgProvider`
- `GameLengthProvider` interface
- `IgdbGameLengthProvider` when configured

The UI and domain model should not depend directly on raw API response objects. A future official HowLongToBeat integration should be addable as another `GameLengthProvider` implementation rather than requiring UI rewrites.

## 23. Suggested internal data model

The exact implementation may vary, but keep provider data and user data conceptually separate.

Example domain shape:

```ts
type MediaType = 'tv' | 'movie' | 'game';

type BaseLibraryItem = {
  localId: string;
  mediaType: MediaType;
  provider: 'tmdb' | 'rawg' | 'manual';
  providerId?: string;

  title: string;
  originalTitle?: string;
  overview?: string;
  posterUrl?: string;
  backdropUrl?: string;
  genres: string[];
  releaseDate?: string;
  releaseState: 'upcoming' | 'released' | 'unknown';

  trackingState: 'planned' | 'active' | 'paused' | 'completed' | 'dropped';
  favorite?: boolean;
  personalRating?: number;
  notes?: string;
  tags: string[];

  addedAt: string;
  startedAt?: string;
  completedAt?: string;
  lastActivityAt?: string;
  lastProviderRefreshAt?: string;
};
```

Extend this with TV/movie/game-specific records rather than putting every possible field in one giant object.

Example game-specific completion-time model:

```ts
type GameLengthEstimate = {
  provider: 'igdb' | 'manual' | 'other';
  fastEstimateSeconds?: number;
  normalEstimateSeconds?: number;
  completionistEstimateSeconds?: number;
  sampleCount?: number;
  providerUpdatedAt?: string;
  lastRefreshAt?: string;
};

type GameUserData = {
  hoursPlayed?: number;
  manualExpectedHours?: number;
};
```

Keep provider estimates and user-entered duration data separate.

## 24. Engineering quality requirements

This project is also a portfolio project. Prioritize code quality, not just visual output.

Required:

- Clear folder/module structure
- Strict TypeScript where practical
- Reusable components
- Provider/API abstraction
- Local database repository/service abstraction
- Form validation
- Error boundaries / graceful error handling
- Loading/skeleton states
- Linting and formatting
- Unit tests for domain logic
- Tests for persistence/migrations
- A small number of meaningful end-to-end tests for critical flows
- No dead code or placeholder functions in the final MVP
- No hardcoded API keys
- README with setup, architecture, screenshots section, API setup, local development, build, deployment, backup, and attribution

Avoid overengineering with microservices, Docker, Kubernetes, a remote relational database, or complex cloud infrastructure unless a later feature genuinely requires them.

## 25. Repository quality

The GitHub repository should look professional.

Include:

- `README.md`
- `.env.example` only if needed
- License selected intentionally
- `CONTRIBUTING.md` if useful
- Architecture overview
- Clear scripts for dev/test/build/lint
- Screenshots/GIF placeholders in README
- Sensible commit-ready `.gitignore`

Never include user data, exported libraries, or credentials in Git.

## 26. MVP acceptance criteria

The MVP is complete only when all of the following work end to end:

1. App runs locally with documented commands.
2. App can be installed as a PWA.
3. User can configure provider API keys without modifying source code.
4. User can search TMDB for a movie and add it.
5. User can search TMDB for a TV show and add it.
6. User can search RAWG for a game and add it.
7. Added content persists after browser/app restart.
8. User can edit each item's personal state.
9. User can remove an item.
10. TV progress can store season + episode + optional playback position.
11. Movie progress can store optional playback position.
12. Games can distinguish ownership, release state, play state, and play mode.
13. Games can store a manual expected completion duration; when an optional game-length provider is configured and returns data, provider estimates are displayed without overwriting manual values.
14. Personal library can be filtered and sorted.
15. Upcoming items are visibly distinguished from released items.
16. Metadata can be refreshed without destroying personal data.
17. App continues to display the existing library when offline/API calls fail.
18. Library can be exported to JSON and restored through import.
19. Required API attribution is visible.
20. Layout is responsive and keyboard-usable for primary flows.
21. Tests/lint/build pass from documented commands.

## 27. Implementation phases

Do not try to build every future idea in one pass.

### Phase 1 — Foundation

- Project setup
- Design tokens/theme
- Navigation
- IndexedDB schema
- Domain models
- Settings/API credentials
- Provider abstractions

### Phase 2 — Core library

- Search/add for all three media types
- Library grids
- Detail screens
- Edit/remove
- Persistence

### Phase 3 — Progress tracking

- TV season/episode/time progress
- Movie time progress
- Game ownership/play-mode/play-state tracking
- Continue Watching/Playing dashboard

### Phase 4 — Release intelligence

- Metadata refresh strategy
- Upcoming dates
- Waiting for episode/season states
- Local change/update badges
- Game completion-time provider integration if the required free/secure setup is available
- Backlog duration sorting/filtering when completion-time data exists

### Phase 5 — Reliability and portfolio quality

- Offline/PWA polish
- Import/export
- Tests
- Accessibility
- Error handling
- README/documentation
- Deployment instructions

## 28. Future ideas — do not block MVP

After the MVP is stable, consider:

- Release calendar with month/week view
- Statistics dashboard: hours watched/played, completions per month, genre breakdown
- Personal activity history
- Custom collections/lists
- “Pick something for me” random selector from backlog with filters
- Recommendations based on the user's own library, without requiring paid AI APIs
- Importers for other services where legally/technically practical
- Browser notifications when feasible without creating paid infrastructure
- Optional encrypted file-based backup workflow
- Multiple local profiles on one device
- Theme customization
- Command palette / keyboard shortcuts

Treat all of these as post-MVP unless they are extremely cheap to implement without destabilizing the core product.

## 29. Coding-agent preflight: access, permissions, accounts, APIs, and installations

Before substantial implementation begins, the coding agent must perform a **preflight check** and tell the user exactly what external access, software, accounts, credentials, or permissions are needed. Do not silently assume access and do not request broad permissions "just in case." Follow least privilege.

The agent should present a concise checklist grouped into:

1. **Required now** — blocking the current implementation phase.
2. **Required later** — needed for a planned phase but not yet blocking.
3. **Optional** — improves deployment/automation but the app can function without it.
4. **Already available** — detected in the environment, so the user does not need to do anything.

For every requested item, explain:

- What is needed
- Why it is needed
- Whether it is required or optional
- The minimum permission/scope needed
- What exact action the user must perform
- Whether a secret/token will be created
- Where that secret should be stored
- Whether the agent needs the value or only needs the user to configure it securely

### GitHub access

If the agent is able to work with GitHub directly, it must first state what GitHub capabilities it wants. Examples may include:

- Repository read access
- Repository contents/code write access
- Permission to create branches
- Permission to create commits
- Permission to push branches
- Permission to open/update pull requests
- GitHub Actions access if CI is being configured
- Permission to edit workflow files if required
- Permission to create or instruct the user to create repository/environment secrets

Rules:

- Request **repository-scoped** access where possible, not account-wide or organization-admin access.
- Do not request organization administration, billing, member management, or unrelated repository access.
- Do not bypass branch protection. Work through branches/pull requests when the repository requires it.
- Prefer asking the user to create sensitive GitHub secrets rather than exposing secret values in chat or source files.
- If GitHub access is unavailable, continue locally when possible and provide the exact Git commands/manual steps needed for the user to publish the changes.

The agent should explicitly say something equivalent to:

> "For the next phase I need X GitHub permissions. I do not need Y or Z. Here is why."

### Local development tools

Before asking the user to install anything, detect what is already installed where the environment permits it. Check the relevant versions and only request missing/incompatible tools.

Likely requirements include:

- Git
- Node.js LTS
- The selected package manager (`npm`, `pnpm`, etc.)
- A modern browser for PWA testing
- Optional browser/dev tooling required by automated end-to-end tests

Do not add Docker, Java, Python, global npm packages, IDE extensions, or other tooling unless there is a concrete reason. Prefer repository-local development dependencies.

### External accounts and API keys

The coding agent must identify which accounts/keys the user needs to create personally and provide step-by-step setup instructions in the README. At minimum, evaluate:

- **TMDB** — credential for movie/TV metadata
- **RAWG** — credential for game metadata
- **IGDB/Twitch Developer** — only if game completion-time estimates are implemented
- **Cloudflare or another zero-cost serverless provider** — only if needed to protect a server-side secret or proxy an API that cannot safely be called from the browser
- **GitHub** — for source hosting and optionally GitHub Pages/Actions

Never invent, auto-generate, or commit third-party API credentials on behalf of the user when account ownership/acceptance of external terms is required. Tell the user exactly where to obtain each credential.

### Secret handling

For every secret:

- Never commit it to Git.
- Ensure relevant local files are included in `.gitignore`.
- Provide `.env.example` with placeholder names only when appropriate.
- Explain whether the key is safe to expose client-side.
- Treat client secrets, private tokens, and server-side credentials as sensitive.
- If a serverless deployment is used, store secrets in that platform's secret/environment-variable system, not in frontend source code.
- Do not print secrets in logs, tests, screenshots, README examples, or error messages.

### IGDB-specific setup if enabled

If the IGDB Game Time To Beat integration is selected, the agent must explain that the user may need to:

1. Create/use a Twitch account.
2. Complete any Twitch Developer prerequisites such as two-factor authentication.
3. Register a Twitch Developer application.
4. Obtain a Client ID and Client Secret.
5. Configure those values only in a secure server-side/serverless environment.
6. Deploy/configure the optional zero-cost proxy if this architecture is used.
7. Put only the proxy URL or other non-secret configuration in the client application.

The agent must not put the Twitch/IGDB Client Secret directly in IndexedDB, frontend environment variables bundled into the app, or committed files.

### Preflight output expected from the coding agent

Before beginning Phase 1, produce something similar to:

```text
Environment & Access Checklist

Already available:
- Git: ...
- Node.js: ...

Required now:
- TMDB API credential — reason: ... — user action: ...
- RAWG API credential — reason: ... — user action: ...

GitHub permissions requested:
- Repository read/write — reason: ...
- Pull request creation — reason: ...
- Actions: not required yet
- Organization admin: NOT required

Required later / optional:
- Twitch Developer app + IGDB credentials — only for game-duration integration
- Cloudflare Worker deployment — only if the IGDB proxy approach is selected
```

Do not block all development because an optional future credential is missing. Implement everything that can be completed safely first and clearly mark the external setup step that remains.

## 30. Instructions to the coding agent

You are responsible for turning this specification into a working, maintainable application.

Before implementing:

1. Read the entire specification.
2. Run the access/tools/accounts/API preflight defined in Section 29.
3. Identify assumptions or conflicts.
4. Prefer simple solutions that preserve the zero-cost/local-first constraints.
5. Produce a concise architecture/project plan and proposed folder structure.
6. Clearly identify which external setup steps require user action and which can be deferred.
7. Then implement the project incrementally.

While implementing:

- Make reasonable product decisions without repeatedly asking for minor clarifications.
- Do not silently remove requirements.
- If a requirement is technically impossible with the selected free/static architecture, document the trade-off and implement the closest robust alternative.
- Keep the application runnable after each major phase.
- Do not use mock data as the final implementation for functionality that should use the configured APIs.
- Keep API-specific response types out of the UI/domain layer.
- Preserve user data on provider refresh.
- Optimize for maintainability and portfolio quality rather than cleverness.

At the end:

- Run lint, tests, and production build.
- Fix failures rather than only reporting them.
- Verify the MVP acceptance criteria manually or through tests.
- Update the README so a new user can clone the repository and use the application without knowing the codebase.
- Summarize the final architecture, important design decisions, known limitations, and future improvements.

## 31. Product principle

The experience should feel like a private personal hub for the question:

**“What am I watching, playing, waiting for, and what should I continue next?”**

The interface should make answering that question immediate and enjoyable.
