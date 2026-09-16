/**
 * Domain model for BackLogd.
 *
 * Provider-owned metadata (fetched from TMDB / RAWG) and user-owned data
 * (progress, notes, ratings, status) are kept conceptually separate so that a
 * metadata refresh can never overwrite the user's own data.
 */

export type MediaType = 'tv' | 'movie' | 'game';

export type ProviderSource = 'tmdb' | 'rawg' | 'manual';

export type ReleaseState = 'upcoming' | 'released' | 'unknown';

export type TrackingState = 'planned' | 'active' | 'paused' | 'completed' | 'dropped';

/** Cool accents only — never gold/yellow. */
export type AccentId = 'sky' | 'teal' | 'indigo' | 'violet' | 'cyan';

export type LocaleId = 'system' | 'en' | 'es';

/** Games only — how the user is actually tracking the title. */
export type GamePlayState =
  'wishlist' | 'backlog' | 'playing' | 'on-hold' | 'beaten' | 'completionist' | 'dropped';

/** Games only. */
export type OwnershipState = 'owned' | 'not-owned' | 'unknown';

/** Games only. */
export type PlayMode = 'single-player' | 'online' | 'mixed' | 'unknown';

/** Provider-owned metadata. Safe to overwrite on refresh. */
export interface ProviderMetadata {
  title: string;
  originalTitle?: string;
  overview?: string;
  posterUrl?: string;
  backdropUrl?: string;
  genres: string[];
  releaseDate?: string;
  releaseState: ReleaseState;
  /** TV: total number of seasons when known (may include an announced future season). */
  totalSeasons?: number;
  /** TV: total number of episodes when known. */
  totalEpisodes?: number;
  /** Movie: runtime in minutes when known. */
  runtimeMinutes?: number;
  /** Games: platforms when known. */
  platforms?: string[];
  /** Games: RAWG/community tags such as Singleplayer, Multiplayer, Co-op. */
  gameplayTags?: string[];
  /** Games: inferred from gameplay tags; user playMode is stored separately. */
  suggestedPlayMode?: PlayMode;
  developers?: string[];
  publishers?: string[];
  websiteUrl?: string;
  metacritic?: number;
  esrbRating?: string;
  /** RAWG average playtime in hours, when the API provides it. */
  communityPlaytimeHours?: number;
  storeLinks?: { name: string; url?: string }[];
  /** RAWG `added_by_status` counts, when the API provides them. */
  communityStatusCounts?: {
    yet?: number;
    owned?: number;
    beaten?: number;
    toplay?: number;
    dropped?: number;
    playing?: number;
  };

  /** TV / movie: streaming services from TMDB watch/providers, when known. */
  watchProviders?: string[];

  /** TV: episode counts per season (season 0 = specials). */
  seasonEpisodeCounts?: { season: number; episodes: number; name?: string; airDate?: string }[];
  /**
   * Anime: windows into a TMDB mega-season (e.g. Jujutsu Kaisen’s 59 episodes
   * dumped as Season 1). Progress still uses TMDB season/episode numbers.
   */
  seasonSlices?: SeasonSlice[];
  /** Anime: theatrical movies that belong with this TV title. */
  relatedTitles?: RelatedTitle[];
  /** ISO 639-1 from TMDB (used to detect anime cours). */
  originalLanguage?: string;
  /** Franchise / collection id, e.g. tmdb-col:10 or rawg-series:28. */
  collectionId?: string;
  collectionName?: string;
  collectionPosterUrl?: string;
  /** Index in the TMDB collection `parts` list — watch order, not a scramble by year. */
  collectionIndex?: number;
  /** Portrait box art when it differs from a landscape screenshot (games). */
  coverUrl?: string;

  // ----- TV airing status (used to derive "waiting for next episode/season") -----
  /** Raw provider status, e.g. "Returning Series", "Ended", "Canceled". */
  showStatus?: string;
  /** The most recently aired season/episode. */
  lastAiredSeason?: number;
  lastAiredEpisode?: number;
  /** The next scheduled episode, when the provider has a date. */
  nextEpisodeAirDate?: string;
  nextEpisodeSeason?: number;
  nextEpisodeNumber?: number;
  nextEpisodeName?: string;
  /** The earliest season number beyond the last aired one, if announced. */
  nextSeasonNumber?: number;
  /** Air date of that next season, when known (null/undefined ⇒ TBA). */
  nextSeasonAirDate?: string;
}

/** TV / movie playback progress. Times stored internally as seconds. */
export interface WatchProgress {
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  /** Position within the current episode/movie, in seconds. */
  positionSeconds?: number;
}

/** Game completion-time estimates from a length provider. Provider-owned. */
export interface GameLengthEstimate {
  provider: 'igdb' | 'manual' | 'other';
  fastEstimateSeconds?: number;
  normalEstimateSeconds?: number;
  completionistEstimateSeconds?: number;
  sampleCount?: number;
  lastRefreshAt?: string;
}

/** Game-specific user + provider data. */
export interface GameData {
  ownershipState: OwnershipState;
  playMode: PlayMode;
  /** User-facing game status; richer than the shared TV/movie trackingState. */
  playState?: GamePlayState;
  platform?: string;
  hoursPlayed?: number;
  /** User-owned override; never overwritten by a provider refresh. */
  manualExpectedHours?: number;
  lengthEstimate?: GameLengthEstimate;
}

/** A single tracked item in the local library. */
export interface LibraryItem {
  localId: string;
  mediaType: MediaType;
  provider: ProviderSource;
  providerId?: string;

  metadata: ProviderMetadata;

  // User-owned personal data below.
  trackingState: TrackingState;
  favorite: boolean;
  personalRating?: number;
  notes?: string;
  tags: string[];
  /** > 0 means the title is on the user's Up next queue. */
  priority?: number;
  /** How many times the user has rewatched a completed title. */
  rewatchCount?: number;
  /** Diary of user actions (Letterboxd-style log). Optional; older items synthesize from timestamps. */
  activityLog?: ActivityLogEntry[];

  /** TV/movie progress. */
  progress?: WatchProgress;
  /** Game-only data. */
  game?: GameData;

  addedAt: string;
  startedAt?: string;
  completedAt?: string;
  lastActivityAt: string;
  lastProviderRefreshAt?: string;
}

/** A locally-generated notification about a meaningful metadata change. */
export type UpdateKind = 'released' | 'new-episode' | 'new-season' | 'metadata';

export type ActivityKind = 'added' | 'started' | 'completed' | 'rewatch';

export interface ActivityLogEntry {
  at: string;
  kind: ActivityKind;
}

export interface UpdateEvent {
  id: string;
  localId: string;
  mediaType: MediaType;
  title: string;
  kind: UpdateKind;
  message: string;
  createdAt: string;
  seen: boolean;
}

export interface AppSettings {
  id: 'app';
  tmdbApiKey?: string;
  rawgApiKey?: string;
  gameLengthProxyUrl?: string;
  theme: 'dark' | 'light';
  refreshTtlHours: number;
  /** ISO 3166-1 region for TMDB watch providers (e.g. US, ES). */
  watchProviderRegion?: string;
  locale?: LocaleId;
  accent?: AccentId;
  /** Accent used in dark theme. Falls back to `accent`. */
  accentDark?: AccentId;
  /** Accent used in light theme — kept independent of dark. */
  accentLight?: AccentId;
  /** Hide TV season 0 (specials) in the episode grid unless toggled. */
  hideSpecials?: boolean;
  density?: 'comfortable' | 'compact';
}

/** A TMDB movie (or extra TV title) that belongs in an anime watch order. */
export interface RelatedTitle {
  providerId: string;
  mediaType: 'movie';
  title: string;
  originalTitle?: string;
  releaseDate?: string;
  posterUrl?: string;
}

/** One display season carved out of a TMDB season by air-date gaps. */
export interface SeasonSlice {
  tmdbSeason: number;
  startEpisode: number;
  endEpisode: number;
  label: string;
  airDate?: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  theme: 'dark',
  refreshTtlHours: 24,
  locale: 'system',
  accent: 'sky',
  accentDark: 'sky',
  accentLight: 'sky',
  hideSpecials: true,
  density: 'comfortable',
  // Same-origin local proxy provided by the dev/preview server (see vite.config).
  gameLengthProxyUrl: '/api/igdb/time-to-beat',
};
