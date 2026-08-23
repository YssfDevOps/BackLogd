import type { LibraryItem, TrackingState } from './types';

/**
 * Pure helpers that compute the user-owned changes for common progress actions.
 * Each returns a `Partial<LibraryItem>` to hand to the repository's `update`,
 * so the UI stays declarative and the logic is easy to unit-test.
 */

function nowIso(): string {
  return new Date().toISOString();
}

/** Advance to the next episode of the current season (starts at S1E1). */
export function advanceEpisode(item: LibraryItem): Partial<LibraryItem> {
  const seasonNumber = item.progress?.seasonNumber ?? 1;
  const episodeNumber = (item.progress?.episodeNumber ?? 0) + 1;
  return {
    trackingState: 'active',
    startedAt: item.startedAt ?? nowIso(),
    progress: {
      ...item.progress,
      seasonNumber,
      episodeNumber,
      episodeTitle: undefined,
      positionSeconds: 0,
    },
  };
}

/** Move to the next season, resetting to episode 1. */
export function advanceSeason(item: LibraryItem): Partial<LibraryItem> {
  const seasonNumber = (item.progress?.seasonNumber ?? 0) + 1;
  return {
    trackingState: 'active',
    startedAt: item.startedAt ?? nowIso(),
    progress: {
      ...item.progress,
      seasonNumber,
      episodeNumber: 1,
      episodeTitle: undefined,
      positionSeconds: 0,
    },
  };
}

/** Mark the whole title complete. */
export function markComplete(item: LibraryItem): Partial<LibraryItem> {
  return {
    trackingState: 'completed',
    completedAt: item.completedAt ?? nowIso(),
    startedAt: item.startedAt ?? nowIso(),
  };
}

/**
 * Applies a tracking-state change with the right timestamp side effects, so
 * things like completion dates (used by statistics) stay consistent no matter
 * how the state was changed (dropdown, quick action, etc.).
 */
export function setTrackingState(item: LibraryItem, state: TrackingState): Partial<LibraryItem> {
  const now = nowIso();
  switch (state) {
    case 'completed':
      return {
        trackingState: 'completed',
        completedAt: item.completedAt ?? now,
        startedAt: item.startedAt ?? now,
      };
    case 'active':
    case 'paused':
      return { trackingState: state, startedAt: item.startedAt ?? now };
    case 'planned':
      // Reverting to planned clears the completion date.
      return { trackingState: 'planned', completedAt: undefined };
    case 'dropped':
    default:
      return { trackingState: state };
  }
}

/** Save a playback position (seconds) and move a planned item into progress. */
export function saveWatchPosition(item: LibraryItem, seconds: number): Partial<LibraryItem> {
  return {
    trackingState: item.trackingState === 'planned' ? 'active' : item.trackingState,
    startedAt: item.startedAt ?? nowIso(),
    progress: { ...item.progress, positionSeconds: Math.max(0, Math.round(seconds)) },
  };
}

/**
 * Marks the user as caught up to the latest aired episode (from provider
 * metadata). Ideal for "I finished every released season, now I'm waiting".
 */
export function catchUpToLatest(item: LibraryItem): Partial<LibraryItem> {
  const season = item.metadata.lastAiredSeason;
  const episode = item.metadata.lastAiredEpisode;
  if (season === undefined) return {};
  return {
    trackingState: 'active',
    startedAt: item.startedAt ?? nowIso(),
    progress: {
      ...item.progress,
      seasonNumber: season,
      episodeNumber: episode ?? item.progress?.episodeNumber,
      positionSeconds: 0,
    },
  };
}

/** Percentage watched for a movie, when both position and runtime are known. */
export function moviePercent(item: LibraryItem): number | undefined {
  const runtime = item.metadata.runtimeMinutes;
  const position = item.progress?.positionSeconds;
  if (!runtime || runtime <= 0 || position === undefined) return undefined;
  const pct = Math.round((position / (runtime * 60)) * 100);
  return Math.min(100, Math.max(0, pct));
}
