import { describe, expect, it } from 'vitest';
import { buildLibraryItem } from './media';
import {
  airedCount,
  lastAired,
  minutesUpTo,
  nextDated,
  nextToWatch,
  progressPercent,
  watchedCount,
} from './episodes';
import {
  markMovieWatched,
  setTrackingState,
  startRewatch,
  unwatchFrom,
  watchNext,
  watchUpTo,
} from './progress';
import { deriveStatus, isPending } from './status';
import type { LibraryItem, ProviderMetadata } from './types';
import { addDaysIso } from '../utils/time';

function show(metadata: Partial<ProviderMetadata> = {}, changes: Partial<LibraryItem> = {}) {
  const item = buildLibraryItem({
    mediaType: 'tv',
    metadata: {
      title: 'Show',
      genres: [],
      releaseState: 'released',
      showStatus: 'Returning Series',
      seasonEpisodeCounts: [
        { season: 0, episodes: 9 },
        { season: 1, episodes: 3 },
        { season: 2, episodes: 4 },
      ],
      lastAiredSeason: 2,
      lastAiredEpisode: 2,
      ...metadata,
    },
  });
  return { ...item, ...changes };
}

const at = (seasonNumber: number, episodeNumber: number) => ({
  trackingState: 'active' as const,
  progress: { seasonNumber, episodeNumber },
});

describe('episodes', () => {
  it('counts without specials and rolls into the next season', () => {
    const item = show({}, at(1, 3));
    expect(watchedCount(item)).toBe(3);
    expect(airedCount(item)).toBe(5);
    expect(nextToWatch(item)).toEqual({ season: 2, episode: 1 });
    expect(progressPercent(item)).toBe(60);
  });

  it('never offers an episode that has not aired', () => {
    expect(nextToWatch(show({}, at(2, 2)))).toBeUndefined();
  });

  it('moves on by itself as scheduled episodes air', () => {
    const schedule = [
      { season: 2, episode: 3, airDate: addDaysIso(-1) },
      { season: 2, episode: 4, airDate: addDaysIso(6) },
    ];
    const item = show({ schedule }, at(2, 2));
    expect(lastAired(item)).toEqual({ season: 2, episode: 3 });
    expect(nextToWatch(item)).toEqual({ season: 2, episode: 3 });
    expect(nextDated(item)).toMatchObject({ episode: 4 });
  });

  it('adds up real episode lengths and estimates only the gaps', () => {
    const item = show({ episodeRuntimes: { 1: [60, 50, 0], 2: [30, 30, 30, 30] } });
    expect(minutesUpTo(item, { season: 1, episode: 2 })).toBe(110);
    // The unknown third episode takes the average of its season.
    expect(minutesUpTo(item, { season: 2, episode: 1 })).toBe(110 + 55 + 30);
    expect(minutesUpTo(show(), { season: 1, episode: 1 })).toBeUndefined();
  });

  it('keeps counting custom shows that have no episode list', () => {
    const item = show(
      { seasonEpisodeCounts: undefined, lastAiredSeason: undefined, lastAiredEpisode: undefined },
      at(1, 5),
    );
    expect(nextToWatch(item)).toEqual({ season: 1, episode: 6 });
  });
});

describe('status', () => {
  it('follows from the episodes', () => {
    expect(deriveStatus(show())).toBe('planned');
    expect(deriveStatus(show({}, at(1, 1)))).toBe('watching');
    expect(deriveStatus(show({}, at(2, 2)))).toBe('up-to-date');
    expect(deriveStatus(show({ showStatus: 'Ended' }, at(2, 2)))).toBe('finished');
    expect(deriveStatus(show({}, { ...at(1, 1), trackingState: 'dropped' }))).toBe('dropped');
  });

  it('brings a finished show back when a new season airs', () => {
    const done = { ...at(1, 3), trackingState: 'completed' as const };
    expect(deriveStatus(show({}, done))).toBe('watching');
    expect(deriveStatus(show({ lastAiredSeason: 1, lastAiredEpisode: 3 }, done))).toBe('finished');
  });

  it('only calls pending what still has something to watch', () => {
    expect(isPending(show())).toBe(true);
    expect(isPending(show({}, at(2, 2)))).toBe(false);
  });
});

describe('progress', () => {
  it('starts at the first episode and logs what was watched', () => {
    const changes = watchNext(show({ episodeRuntimes: { 1: [60, 50, 40] } }));
    expect(changes.trackingState).toBe('active');
    expect(changes.progress).toMatchObject({ seasonNumber: 1, episodeNumber: 1 });
    expect(changes.activityLog?.at(-1)).toMatchObject({
      kind: 'watched',
      episodes: 1,
      minutes: 60,
    });
  });

  it('finishes an ended show on its last episode, but not one that continues', () => {
    const last = { season: 2, episode: 2 };
    expect(watchUpTo(show({ showStatus: 'Ended' }), last).trackingState).toBe('completed');
    expect(watchUpTo(show(), last).trackingState).toBe('active');
  });

  it('unwatches across a season boundary and down to nothing', () => {
    const item = show({}, at(2, 2));
    expect(unwatchFrom(item, { season: 2, episode: 1 }).progress).toMatchObject({
      seasonNumber: 1,
      episodeNumber: 3,
    });
    expect(unwatchFrom(item, { season: 1, episode: 1 })).toMatchObject({
      trackingState: 'planned',
      progress: undefined,
    });
  });

  it('marks everything released when a show is set as finished', () => {
    const changes = setTrackingState(show(), 'completed');
    expect(changes.progress).toMatchObject({ seasonNumber: 2, episodeNumber: 2 });
    expect(changes.completedAt).toBeTruthy();
  });

  it('keeps the episode when pausing or dropping', () => {
    expect(setTrackingState(show({}, at(1, 2)), 'paused')).toEqual({ trackingState: 'paused' });
    expect(setTrackingState(show({}, at(1, 2)), 'dropped')).toEqual({ trackingState: 'dropped' });
  });

  it('restarts a show from zero and counts the rewatch', () => {
    const changes = startRewatch(show({}, at(2, 2)));
    expect(changes).toMatchObject({ rewatchCount: 1, trackingState: 'active' });
    expect(changes.progress).toBeUndefined();
  });

  it('marks a movie as watched today', () => {
    const movie = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Movie', genres: [], releaseState: 'released' },
    });
    const changes = markMovieWatched(movie);
    expect(changes.trackingState).toBe('completed');
    expect(changes.completedAt).toBeTruthy();
  });
});
