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
  /** TV: total number of seasons when known. */
  totalSeasons?: number;
  /** TV: total number of episodes when known. */
  totalEpisodes?: number;
  /** Movie: runtime in minutes when known. */
  runtimeMinutes?: number;
  /** Games: platforms when known. */
  platforms?: string[];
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
  priority?: number;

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
  theme: 'dark';
  refreshTtlHours: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'app',
  theme: 'dark',
  refreshTtlHours: 24,
};
