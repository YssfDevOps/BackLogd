import { hoursProgressPercent } from './picker';
import type { LibraryItem, TrackingState } from './types';
import { appendActivity } from './activity';
import { applyGamePlayState } from './game';

/**
 * Pure helpers that compute the user-owned changes for common progress actions.
 * Each returns a `Partial<LibraryItem>` to hand to the repository's `update`,
 * so the UI stays declarative and the logic is easy to unit-test.
 */

function nowIso(): string {
  return new Date().toISOString();
}

/** TV: how many episodes this season has, when the provider told us. */
export function episodeCountForSeason(item: LibraryItem, season: number): number | undefined {
  const row = item.metadata.seasonEpisodeCounts?.find((s) => s.season === season);
  if (row && row.episodes > 0) return row.episodes;
  return undefined;
}

/** Highest numbered real season (ignores specials / season 0). */
export function maxSeasonNumber(item: LibraryItem): number | undefined {
  const fromCounts = (item.metadata.seasonEpisodeCounts ?? [])
    .filter((s) => s.season > 0)
    .reduce((m, s) => Math.max(m, s.season), 0);
  const total = item.metadata.totalSeasons ?? 0;
  const n = Math.max(fromCounts, total);
  return n > 0 ? n : undefined;
}

/** Clamp a season/episode pair to known provider limits. */
export function clampTvProgress(
  item: LibraryItem,
  season: number | undefined,
  episode: number | undefined,
  episodeCountOverride?: number,
): { seasonNumber?: number; episodeNumber?: number } {
  let seasonNumber = season;
  const maxSeason = maxSeasonNumber(item);
  if (seasonNumber !== undefined) {
    const minSeason = 0;
    const cap = maxSeason ?? seasonNumber;
    seasonNumber = Math.min(cap, Math.max(minSeason, Math.round(seasonNumber)));
  }
  let episodeNumber = episode;
  if (episodeNumber !== undefined && seasonNumber !== undefined) {
    const maxEp = episodeCountOverride ?? episodeCountForSeason(item, seasonNumber);
    const cap = maxEp ?? episodeNumber;
    episodeNumber = Math.min(cap, Math.max(1, Math.round(episodeNumber)));
  }
  return { seasonNumber, episodeNumber };
}

/** Advance to the next episode of the current season (starts at S1E1). */
export function advanceEpisode(
  item: LibraryItem,
  episodeCountOverride?: number,
): Partial<LibraryItem> {
  const seasonNumber = item.progress?.seasonNumber ?? 1;
  const current = item.progress?.episodeNumber ?? 0;
  const maxEp = episodeCountOverride ?? episodeCountForSeason(item, seasonNumber);
  const nextEp = current + 1;

  if (maxEp !== undefined && nextEp > maxEp) {
    const maxSeason = maxSeasonNumber(item);
    if (maxSeason !== undefined && seasonNumber < maxSeason) {
      return advanceSeason(item);
    }
    // Last episode of the last known season — do not invent extra episodes.
    return {
      trackingState: 'active',
      startedAt: item.startedAt ?? nowIso(),
      progress: {
        ...item.progress,
        seasonNumber,
        episodeNumber: maxEp,
        episodeTitle: undefined,
        positionSeconds: 0,
      },
    };
  }

  const clamped = clampTvProgress(item, seasonNumber, nextEp || 1, episodeCountOverride);
  return {
    trackingState: 'active',
    startedAt: item.startedAt ?? nowIso(),
    progress: {
      ...item.progress,
      seasonNumber: clamped.seasonNumber,
      episodeNumber: clamped.episodeNumber,
      episodeTitle: undefined,
      positionSeconds: 0,
    },
  };
}

/** Move to the next season, resetting to episode 1. */
export function advanceSeason(item: LibraryItem): Partial<LibraryItem> {
  const current = item.progress?.seasonNumber ?? 0;
  const maxSeason = maxSeasonNumber(item);
  if (maxSeason !== undefined && current >= maxSeason) {
    const clamped = clampTvProgress(
      item,
      current,
      item.progress?.episodeNumber ?? episodeCountForSeason(item, current) ?? 1,
    );
    return {
      trackingState: 'active',
      startedAt: item.startedAt ?? nowIso(),
      progress: {
        ...item.progress,
        seasonNumber: clamped.seasonNumber,
        episodeNumber: clamped.episodeNumber,
        positionSeconds: 0,
      },
    };
  }
  const seasonNumber = current + 1;
  const clamped = clampTvProgress(item, seasonNumber, 1);
  return {
    trackingState: 'active',
    startedAt: item.startedAt ?? nowIso(),
    progress: {
      ...item.progress,
      seasonNumber: clamped.seasonNumber,
      episodeNumber: clamped.episodeNumber ?? 1,
      episodeTitle: undefined,
      positionSeconds: 0,
    },
  };
}

/** Mark the whole title complete. */
export function markComplete(item: LibraryItem): Partial<LibraryItem> {
  const now = nowIso();
  return {
    trackingState: 'completed',
    completedAt: item.completedAt ?? now,
    startedAt: item.startedAt ?? now,
    activityLog: appendActivity(item, 'completed', now),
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
      return markComplete(item);
    case 'active':
    case 'paused':
      return {
        trackingState: state,
        startedAt: item.startedAt ?? now,
        activityLog:
          state === 'active' && !item.startedAt
            ? appendActivity(item, 'started', now)
            : item.activityLog,
      };
    case 'planned':
      // Reverting to planned clears the completion date.
      return { trackingState: 'planned', completedAt: undefined };
    case 'dropped':
    default:
      return { trackingState: state };
  }
}

/** Start the title again, bumping rewatch count and resetting playback progress. */
export function startRewatch(item: LibraryItem): Partial<LibraryItem> {
  const now = nowIso();
  const log = appendActivity(item, 'rewatch', now);
  if (item.mediaType === 'game') {
    return {
      ...applyGamePlayState(item, 'playing'),
      rewatchCount: (item.rewatchCount ?? 0) + 1,
      activityLog: log,
    };
  }
  return {
    trackingState: 'active',
    rewatchCount: (item.rewatchCount ?? 0) + 1,
    startedAt: now,
    progress:
      item.mediaType === 'tv'
        ? { seasonNumber: 1, episodeNumber: 1, positionSeconds: 0 }
        : { ...item.progress, positionSeconds: 0 },
    activityLog: log,
  };
}

/** Log a watch/play for today without forcing a full rewatch reset. */
export function logWatchToday(item: LibraryItem): Partial<LibraryItem> {
  const now = nowIso();
  if (item.trackingState === 'completed') {
    return {
      rewatchCount: (item.rewatchCount ?? 0) + 1,
      activityLog: appendActivity(item, 'rewatch', now),
    };
  }
  return markComplete(item);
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
  const clamped = clampTvProgress(item, season, episode ?? item.progress?.episodeNumber);
  return {
    trackingState: 'active',
    startedAt: item.startedAt ?? nowIso(),
    progress: {
      ...item.progress,
      seasonNumber: clamped.seasonNumber,
      episodeNumber: clamped.episodeNumber,
      positionSeconds: 0,
    },
  };
}

/** Jump progress to a specific episode and treat everything before it as watched. */
export function watchUpToEpisode(
  item: LibraryItem,
  season: number,
  episode: number,
  episodeTitle?: string,
): Partial<LibraryItem> {
  const clamped = clampTvProgress(item, season, episode);
  return {
    trackingState: item.trackingState === 'completed' ? 'completed' : 'active',
    startedAt: item.startedAt ?? nowIso(),
    progress: {
      ...item.progress,
      seasonNumber: clamped.seasonNumber,
      episodeNumber: clamped.episodeNumber,
      episodeTitle,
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

/** Episodes finished so far, counting prior seasons when TMDB gave per-season counts. */
export function tvEpisodesWatched(item: LibraryItem): number {
  const season = item.progress?.seasonNumber;
  const episode = item.progress?.episodeNumber ?? 0;
  if (season === undefined) return 0;
  const counts = item.metadata.seasonEpisodeCounts;
  if (!counts?.length) return Math.max(0, episode);
  let watched = 0;
  for (const row of counts) {
    if (row.season < season) watched += row.episodes;
    else if (row.season === season) watched += Math.min(Math.max(0, episode), row.episodes);
  }
  return watched;
}

/** Series completion as a 0–100 percent, when total episode count is known. */
export function tvProgressPercent(item: LibraryItem): number | undefined {
  const total = item.metadata.totalEpisodes;
  if (!total || total <= 0) return undefined;
  if (item.trackingState === 'completed') return 100;
  const watched = tvEpisodesWatched(item);
  if (!watched) return undefined;
  return Math.min(100, Math.round((watched / total) * 100));
}

/** Best-effort progress bar for library cards. */
export function cardProgressPercent(item: LibraryItem): number | undefined {
  if (item.mediaType === 'movie') {
    if (item.trackingState === 'completed') return 100;
    return moviePercent(item);
  }
  if (item.mediaType === 'tv') return tvProgressPercent(item);
  if (item.mediaType === 'game') return hoursProgressPercent(item);
  return undefined;
}

/** Minutes the user has actually spent, used by Statistics. */
export function minutesInvested(item: LibraryItem): number {
  if (item.mediaType === 'movie') {
    if (item.trackingState === 'completed') return item.metadata.runtimeMinutes ?? 0;
    const pos = item.progress?.positionSeconds;
    return pos ? Math.round(pos / 60) : 0;
  }
  if (item.mediaType === 'tv') {
    const epMin = item.metadata.runtimeMinutes ?? 0;
    if (!epMin) return 0;
    if (item.trackingState === 'completed') {
      return epMin * (item.metadata.totalEpisodes ?? 0);
    }
    return epMin * tvEpisodesWatched(item);
  }
  if (item.mediaType === 'game') {
    return Math.round((item.game?.hoursPlayed ?? 0) * 60);
  }
  return 0;
}
