/**
 * Domain model for BackLogd.
 *
 * Provider-owned metadata (fetched from TMDB) and user-owned data (progress,
 * notes, ratings, status) are kept separate so that a metadata refresh can
 * never overwrite the user's own data.
 */

export type MediaType = 'tv' | 'movie';

export type ProviderSource = 'tmdb' | 'manual';

export type ReleaseState = 'upcoming' | 'released' | 'unknown';

/** What the user decided. What they *see* is derived from this in `status.ts`. */
export type TrackingState = 'planned' | 'active' | 'paused' | 'completed' | 'dropped';

export type LocaleId = 'system' | 'en' | 'es';

export type ThemeId = 'system' | 'light' | 'dark';

export interface SeasonInfo {
  /** TMDB season number. Season 0 (specials) may exist in old data and is ignored. */
  season: number;
  episodes: number;
  name?: string;
  airDate?: string;
  posterUrl?: string;
}

/** A dated episode, used by the calendar and to know what has aired today. */
export interface ScheduledEpisode {
  season: number;
  episode: number;
  airDate: string;
  name?: string;
}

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
  /** TV: total number of episodes when known (may include unaired ones). */
  totalEpisodes?: number;
  /** Movie runtime, or a typical episode length when TMDB gives one. */
  runtimeMinutes?: number;

  /** Subscription services that carry the title in the user's region. */
  watchProviders?: string[];
  /** Service name → logo. */
  watchProviderLogos?: Record<string, string>;

  seasonEpisodeCounts?: SeasonInfo[];
  /** TV: real minutes per episode, keyed by season; 0 = TMDB does not know. */
  episodeRuntimes?: Record<number, number[]>;
  /** TV: every dated episode from the recent past onwards. */
  schedule?: ScheduledEpisode[];
  /**
   * Anime: windows into a TMDB mega-season (e.g. Jujutsu Kaisen’s 59 episodes
   * dumped as Season 1). Progress still uses TMDB season/episode numbers.
   */
  seasonSlices?: SeasonSlice[];
  /** Anime: theatrical movies that belong with this TV title. */
  relatedTitles?: RelatedTitle[];
  /** ISO 639-1 from TMDB (used to detect anime). */
  originalLanguage?: string;
  /** Saga id, e.g. tmdb-col:10. */
  collectionId?: string;
  collectionName?: string;
  collectionPosterUrl?: string;
  /** Index in the TMDB collection `parts` list. */
  collectionIndex?: number;

  /** Raw provider status, e.g. "Returning Series", "Ended", "Canceled". */
  showStatus?: string;
  /** The most recently aired season/episode at the time of the last refresh. */
  lastAiredSeason?: number;
  lastAiredEpisode?: number;
  /** The next scheduled episode, when the provider has a date. */
  nextEpisodeAirDate?: string;
  nextEpisodeSeason?: number;
  nextEpisodeNumber?: number;
  nextEpisodeName?: string;
  /** The earliest season number beyond the last aired one, if announced. */
  nextSeasonNumber?: number;
  nextSeasonAirDate?: string;

  /** Bumped when a refresh starts collecting something new. See METADATA_VERSION. */
  metadataVersion?: number;
}

/** TV progress: the last episode the user has watched. */
export interface WatchProgress {
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  /** Kept from older versions; no longer edited. */
  positionSeconds?: number;
}

export type ActivityKind = 'added' | 'started' | 'completed' | 'rewatch' | 'watched';

export interface ActivityLogEntry {
  at: string;
  kind: ActivityKind;
  /** `watched` only: how many episodes were ticked off, and how long they last. */
  episodes?: number;
  minutes?: number;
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
  /** Kept from older versions; not shown. */
  favorite: boolean;
  /** 0–10, shown as five stars with halves. */
  personalRating?: number;
  notes?: string;
  /** Kept from older versions; not shown. */
  tags: string[];
  /** Kept from older versions; not shown. */
  priority?: number;
  rewatchCount?: number;
  /**
   * TV: days between the date TMDB has and the day episodes arrive where the
   * user watches them. TMDB keeps one date for the whole world.
   */
  airDateShift?: number;
  activityLog?: ActivityLogEntry[];
  progress?: WatchProgress;

  addedAt: string;
  startedAt?: string;
  completedAt?: string;
  lastActivityAt: string;
  lastProviderRefreshAt?: string;
}

/** A locally-generated notification about a meaningful metadata change. */
export type UpdateKind = 'released' | 'new-episode' | 'new-season' | 'metadata';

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
  theme: ThemeId;
  /** ISO 3166-1 region for streaming services (e.g. US, ES). */
  watchProviderRegion?: string;
  locale?: LocaleId;
}

/** A TMDB movie that belongs in an anime watch order. */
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
  locale: 'system',
};

/** Raise this to make every title refresh once, whatever its age. */
export const METADATA_VERSION = 2;

export const REFRESH_TTL_HOURS = 12;
