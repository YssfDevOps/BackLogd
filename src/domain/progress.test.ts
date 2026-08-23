import { describe, expect, it } from 'vitest';
import {
  advanceEpisode,
  advanceSeason,
  markComplete,
  moviePercent,
  saveWatchPosition,
  setTrackingState,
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

  it('advanceSeason bumps the season and resets to episode 1', () => {
    const item = tvItem();
    item.progress = { seasonNumber: 1, episodeNumber: 8 };
    const changes = advanceSeason(item);
    expect(changes.progress?.seasonNumber).toBe(2);
    expect(changes.progress?.episodeNumber).toBe(1);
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
});
