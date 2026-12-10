import type { ActivityLogEntry, LibraryItem, TrackingState } from './types';
import { appendActivity } from './activity';
import {
  compareEpisodes,
  countUpTo,
  episodeBefore,
  lastAired,
  lastWatched,
  minutesUpTo,
  nextToWatch,
  type EpisodeRef,
} from './episodes';
import { hasEnded } from './status';

/**
 * Pure helpers that compute the user-owned changes for each action. They return
 * a `Partial<LibraryItem>` for the repository, so the logic is easy to test.
 */

function nowIso(): string {
  return new Date().toISOString();
}

/** Logs what was just watched, so statistics can show activity over time. */
function logWatched(item: LibraryItem, to: EpisodeRef, at: string): ActivityLogEntry[] {
  const from = lastWatched(item);
  const episodes = countUpTo(item, to) - countUpTo(item, from);
  if (episodes <= 0) return item.activityLog ?? [];
  const minutes = (minutesUpTo(item, to) ?? 0) - (minutesUpTo(item, from) ?? 0);
  return [
    ...(item.activityLog ?? []),
    { at, kind: 'watched', episodes, minutes: Math.max(0, Math.round(minutes)) },
  ];
}

/** Marks everything through `ref` as watched, or rewinds to it. */
export function watchUpTo(
  item: LibraryItem,
  ref: EpisodeRef | undefined,
  episodeTitle?: string,
): Partial<LibraryItem> {
  const now = nowIso();
  if (!ref) {
    return { trackingState: 'planned', progress: undefined, completedAt: undefined };
  }
  const aired = lastAired(item);
  const finished = Boolean(aired && compareEpisodes(ref, aired) >= 0 && hasEnded(item.metadata));
  const log = logWatched(item, ref, now);
  return {
    trackingState: finished ? 'completed' : 'active',
    startedAt: item.startedAt ?? now,
    completedAt: finished ? (item.completedAt ?? now) : undefined,
    progress: { seasonNumber: ref.season, episodeNumber: ref.episode, episodeTitle },
    activityLog:
      finished && item.trackingState !== 'completed'
        ? [...log, { at: now, kind: 'completed' as const }]
        : log,
  };
}

/** Un-watches `ref` and everything after it. */
export function unwatchFrom(item: LibraryItem, ref: EpisodeRef): Partial<LibraryItem> {
  return watchUpTo(item, episodeBefore(item, ref));
}

export function watchNext(item: LibraryItem): Partial<LibraryItem> {
  const next = nextToWatch(item);
  return next ? watchUpTo(item, next) : {};
}

export function markMovieWatched(item: LibraryItem): Partial<LibraryItem> {
  const now = nowIso();
  return {
    trackingState: 'completed',
    startedAt: item.startedAt ?? now,
    completedAt: now,
    activityLog: appendActivity(item, 'completed', now),
  };
}

/** Applies a status the user picked by hand, keeping dates and episodes coherent. */
export function setTrackingState(item: LibraryItem, state: TrackingState): Partial<LibraryItem> {
  const now = nowIso();
  switch (state) {
    case 'completed': {
      if (item.mediaType === 'movie') return markMovieWatched(item);
      const aired = lastAired(item);
      const changes = aired ? watchUpTo(item, aired) : {};
      const log = changes.activityLog ?? item.activityLog ?? [];
      const logged = log.some((entry) => entry.kind === 'completed' && entry.at >= now);
      return {
        ...changes,
        trackingState: 'completed',
        startedAt: item.startedAt ?? now,
        completedAt: item.completedAt ?? now,
        activityLog:
          logged || item.trackingState === 'completed'
            ? log
            : [...log, { at: now, kind: 'completed' }],
      };
    }
    case 'active':
      return {
        trackingState: 'active',
        startedAt: item.startedAt ?? now,
        completedAt: undefined,
        activityLog: item.startedAt ? item.activityLog : appendActivity(item, 'started', now),
      };
    case 'planned':
      return { trackingState: 'planned', completedAt: undefined };
    default:
      return { trackingState: state };
  }
}

/** Start again from the beginning; the earlier viewing stays in the log. */
export function startRewatch(item: LibraryItem): Partial<LibraryItem> {
  const now = nowIso();
  const base = {
    rewatchCount: (item.rewatchCount ?? 0) + 1,
    activityLog: appendActivity(item, 'rewatch', now),
  };
  if (item.mediaType === 'movie') return { ...base, completedAt: now };
  return {
    ...base,
    trackingState: 'active',
    startedAt: now,
    completedAt: undefined,
    progress: undefined,
  };
}
