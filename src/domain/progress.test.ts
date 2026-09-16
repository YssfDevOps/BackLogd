import { describe, expect, it } from 'vitest';
import {
  advanceEpisode,
  advanceSeason,
  cardProgressPercent,
  clampTvProgress,
  logWatchToday,
  markComplete,
  minutesInvested,
  moviePercent,
  saveWatchPosition,
  setTrackingState,
  startRewatch,
  tvEpisodesWatched,
  tvProgressPercent,
  watchUpToEpisode,
} from './progress';
import { buildLibraryItem } from './media';
import type { LibraryItem } from './types';

function tvItem(): LibraryItem {
  return buildLibraryItem({
    mediaType: 'tv',
    provider: 'tmdb',
    providerId: '1',
    metadata: { title: 'Show', genres: [], releaseState: 'released' },
    trackingState: 'planned',
  });
}

describe('progress helpers', () => {
  it('advanceEpisode starts at S1E1 and moves the item into progress', () => {
    const changes = advanceEpisode(tvItem());
    expect(changes.progress?.seasonNumber).toBe(1);
    expect(changes.progress?.episodeNumber).toBe(1);
    expect(changes.progress?.positionSeconds).toBe(0);
    expect(changes.trackingState).toBe('active');
    expect(changes.startedAt).toBeTruthy();
  });

  it('advanceEpisode increments the current episode', () => {
    const item = tvItem();
    item.progress = { seasonNumber: 2, episodeNumber: 4, positionSeconds: 900 };
    const changes = advanceEpisode(item);
    expect(changes.progress?.seasonNumber).toBe(2);
    expect(changes.progress?.episodeNumber).toBe(5);
    expect(changes.progress?.positionSeconds).toBe(0);
  });

  it('does not invent episodes past the season length; rolls to the next season', () => {
    const item = tvItem();
    item.metadata.seasonEpisodeCounts = [
      { season: 1, episodes: 8 },
      { season: 2, episodes: 10 },
    ];
    item.metadata.totalSeasons = 2;
    item.progress = { seasonNumber: 1, episodeNumber: 8 };
    const next = advanceEpisode(item);
    expect(next.progress?.seasonNumber).toBe(2);
    expect(next.progress?.episodeNumber).toBe(1);
  });

  it('stays on the last episode of the last season instead of overflowing', () => {
    const item = tvItem();
    item.metadata.seasonEpisodeCounts = [{ season: 1, episodes: 6 }];
    item.metadata.totalSeasons = 1;
    item.progress = { seasonNumber: 1, episodeNumber: 6 };
    const next = advanceEpisode(item);
    expect(next.progress?.seasonNumber).toBe(1);
    expect(next.progress?.episodeNumber).toBe(6);
  });

  it('clamps typed season/episode values to known counts', () => {
    const item = tvItem();
    item.metadata.seasonEpisodeCounts = [
      { season: 1, episodes: 12 },
      { season: 2, episodes: 10 },
    ];
    item.metadata.totalSeasons = 2;
    expect(clampTvProgress(item, 1, 20)).toEqual({ seasonNumber: 1, episodeNumber: 12 });
    expect(clampTvProgress(item, 9, 3)).toEqual({ seasonNumber: 2, episodeNumber: 3 });
    expect(clampTvProgress(item, 2, 0).episodeNumber).toBe(1);
  });

  it('advanceSeason does not go past the last known season', () => {
    const item = tvItem();
    item.metadata.totalSeasons = 2;
    item.progress = { seasonNumber: 2, episodeNumber: 4 };
    const changes = advanceSeason(item);
    expect(changes.progress?.seasonNumber).toBe(2);
  });

  it('markComplete sets completed state and a completion date', () => {
    const changes = markComplete(tvItem());
    expect(changes.trackingState).toBe('completed');
    expect(changes.completedAt).toBeTruthy();
  });

  it('saveWatchPosition rounds, clamps, and activates a planned item', () => {
    const changes = saveWatchPosition(tvItem(), 1902.7);
    expect(changes.progress?.positionSeconds).toBe(1903);
    expect(changes.trackingState).toBe('active');

    const negative = saveWatchPosition(tvItem(), -5);
    expect(negative.progress?.positionSeconds).toBe(0);
  });

  it('setTrackingState stamps a completion date when completing (for stats)', () => {
    const changes = setTrackingState(tvItem(), 'completed');
    expect(changes.trackingState).toBe('completed');
    expect(changes.completedAt).toBeTruthy();
    expect(changes.startedAt).toBeTruthy();
  });

  it('setTrackingState clears the completion date when reverting to planned', () => {
    const item = tvItem();
    item.completedAt = '2026-01-01T00:00:00Z';
    const changes = setTrackingState(item, 'planned');
    expect(changes.trackingState).toBe('planned');
    expect(changes.completedAt).toBeUndefined();
  });

  it('setTrackingState sets startedAt for active/paused without a completion date', () => {
    const active = setTrackingState(tvItem(), 'active');
    expect(active.startedAt).toBeTruthy();
    expect(active.completedAt).toBeUndefined();
    const dropped = setTrackingState(tvItem(), 'dropped');
    expect(dropped).toEqual({ trackingState: 'dropped' });
  });

  it('moviePercent computes progress from position and runtime', () => {
    const movie = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Film', genres: [], releaseState: 'released', runtimeMinutes: 100 },
    });
    movie.progress = { positionSeconds: 3000 }; // 50 min of 100 min
    expect(moviePercent(movie)).toBe(50);

    const noRuntime = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Film', genres: [], releaseState: 'released' },
    });
    noRuntime.progress = { positionSeconds: 100 };
    expect(moviePercent(noRuntime)).toBeUndefined();
  });

  it('counts TV episodes watched across prior seasons', () => {
    const item = tvItem();
    item.metadata.seasonEpisodeCounts = [
      { season: 1, episodes: 8 },
      { season: 2, episodes: 10 },
    ];
    item.metadata.totalEpisodes = 18;
    item.progress = { seasonNumber: 2, episodeNumber: 3 };
    expect(tvEpisodesWatched(item)).toBe(11);
    expect(tvProgressPercent(item)).toBe(61);
    item.trackingState = 'completed';
    expect(tvProgressPercent(item)).toBe(100);
  });

  it('cardProgressPercent uses movie, TV, and game estimates', () => {
    const movie = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Film', genres: [], releaseState: 'released', runtimeMinutes: 100 },
      trackingState: 'completed',
    });
    expect(cardProgressPercent(movie)).toBe(100);

    const show = tvItem();
    show.metadata.totalEpisodes = 10;
    show.progress = { seasonNumber: 1, episodeNumber: 5 };
    expect(cardProgressPercent(show)).toBe(50);

    const game = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'G', genres: [], releaseState: 'released' },
      game: { hoursPlayed: 5, manualExpectedHours: 10 },
    });
    expect(cardProgressPercent(game)).toBe(50);
  });

  it('minutesInvested uses runtime, episode estimates, and hours played', () => {
    const movie = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Film', genres: [], releaseState: 'released', runtimeMinutes: 90 },
      trackingState: 'completed',
    });
    expect(minutesInvested(movie)).toBe(90);

    const show = tvItem();
    show.metadata.runtimeMinutes = 45;
    show.metadata.seasonEpisodeCounts = [{ season: 1, episodes: 8 }];
    show.progress = { seasonNumber: 1, episodeNumber: 2 };
    expect(minutesInvested(show)).toBe(90);

    const game = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'G', genres: [], releaseState: 'released' },
      game: { hoursPlayed: 2 },
    });
    expect(minutesInvested(game)).toBe(120);
  });

  it('startRewatch bumps the count and resets TV progress', () => {
    const item = tvItem();
    item.trackingState = 'completed';
    item.progress = { seasonNumber: 5, episodeNumber: 8 };
    const next = startRewatch(item);
    expect(next.trackingState).toBe('active');
    expect(next.rewatchCount).toBe(1);
    expect(next.progress?.seasonNumber).toBe(1);
    expect(next.progress?.episodeNumber).toBe(1);
    expect(next.activityLog?.some((e) => e.kind === 'rewatch')).toBe(true);
  });

  it('logWatchToday increments rewatch on an already completed title', () => {
    const movie = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Film', genres: [], releaseState: 'released' },
      trackingState: 'completed',
    });
    movie.completedAt = '2026-01-01T00:00:00Z';
    const next = logWatchToday(movie);
    expect(next.rewatchCount).toBe(1);
    expect(next.activityLog?.some((e) => e.kind === 'rewatch')).toBe(true);
  });

  it('watchUpToEpisode sets the current episode', () => {
    const item = tvItem();
    item.progress = { seasonNumber: 1, episodeNumber: 1 };
    const changes = watchUpToEpisode(item, 2, 4, 'Episode 4');
    expect(changes.progress?.seasonNumber).toBe(2);
    expect(changes.progress?.episodeNumber).toBe(4);
    expect(changes.progress?.episodeTitle).toBe('Episode 4');
    expect(changes.trackingState).toBe('active');
  });
});
