import { describe, expect, it } from 'vitest';
import { computeStats } from './stats';
import { buildLibraryItem } from './media';
import type { LibraryItem, MediaType, TrackingState } from './types';

function make(
  mediaType: MediaType,
  opts: Partial<{
    tracking: TrackingState;
    genres: string[];
    rating: number;
    favorite: boolean;
    completedAt: string;
    hoursPlayed: number;
  }> = {},
): LibraryItem {
  const item = buildLibraryItem({
    mediaType,
    metadata: { title: 'X', genres: opts.genres ?? [], releaseState: 'released' },
    trackingState: opts.tracking ?? 'planned',
    game: mediaType === 'game' ? { hoursPlayed: opts.hoursPlayed } : undefined,
  });
  if (opts.rating !== undefined) item.personalRating = opts.rating;
  if (opts.favorite) item.favorite = true;
  if (opts.completedAt) item.completedAt = opts.completedAt;
  return item;
}

describe('computeStats', () => {
  const now = new Date('2026-08-15T12:00:00Z');

  it('counts totals by type and tracking state', () => {
    const items = [
      make('tv', { tracking: 'active' }),
      make('movie', { tracking: 'completed' }),
      make('game', { tracking: 'planned' }),
      make('game', { tracking: 'planned' }),
    ];
    const s = computeStats(items, now);
    expect(s.total).toBe(4);
    expect(s.byType).toEqual({ tv: 1, movie: 1, game: 2 });
    expect(s.byTracking.planned).toBe(2);
    expect(s.byTracking.active).toBe(1);
    expect(s.completed).toBe(1);
    expect(s.backlog).toBe(2);
  });

  it('sums game hours, favorites, and average rating', () => {
    const items = [
      make('game', { hoursPlayed: 12, rating: 8, favorite: true }),
      make('game', { hoursPlayed: 8, rating: 6 }),
      make('movie', {}),
    ];
    const s = computeStats(items, now);
    expect(s.gameHoursPlayed).toBe(20);
    expect(s.favorites).toBe(1);
    expect(s.averageRating).toBeCloseTo(7);
  });

  it('sums hours invested and queued titles', () => {
    const movie = make('movie', { tracking: 'completed' });
    movie.metadata.runtimeMinutes = 120;
    movie.priority = 10;
    const game = make('game', { hoursPlayed: 3 });
    const s = computeStats([movie, game], now);
    expect(s.hoursInvested).toBe(5);
    expect(s.queued).toBe(1);
    expect(s.hoursByType.movie).toBe(2);
    expect(s.ratingBuckets[7].count).toBeGreaterThanOrEqual(0);
  });

  it('builds a top-genre breakdown sorted by frequency', () => {
    const items = [
      make('tv', { genres: ['Drama', 'Sci-Fi'] }),
      make('movie', { genres: ['Drama'] }),
      make('game', { genres: ['RPG', 'Drama'] }),
    ];
    const s = computeStats(items, now);
    expect(s.topGenres[0]).toEqual({ genre: 'Drama', count: 3 });
    expect(s.topGenres.map((g) => g.genre)).toContain('Sci-Fi');
  });

  it('breaks games down by play state (wishlist / backlog / beaten / 100%)', () => {
    const wish = make('game', { tracking: 'planned' });
    wish.game = { ...wish.game!, ownershipState: 'not-owned', playState: 'wishlist' };
    const backlog = make('game', { tracking: 'planned' });
    const beaten = make('game', { tracking: 'completed' });
    beaten.game = { ...beaten.game!, playState: 'beaten' };
    const hundred = make('game', { tracking: 'completed' });
    hundred.game = { ...hundred.game!, playState: 'completionist' };
    const s = computeStats([wish, backlog, beaten, hundred, make('movie')]);
    expect(s.byGamePlay.wishlist).toBe(1);
    expect(s.byGamePlay.backlog).toBe(1);
    expect(s.byGamePlay.beaten).toBe(1);
    expect(s.byGamePlay.completionist).toBe(1);
    expect(s.gamesBeaten).toBe(2);
    expect(s.gamesOwned).toBe(3);
    expect(s.gamesWanted).toBe(1);
  });

  it('groups completions into the trailing six months', () => {
    const items = [
      make('movie', { completedAt: '2026-08-02T00:00:00Z' }),
      make('movie', { completedAt: '2026-08-20T00:00:00Z' }),
      make('tv', { completedAt: '2026-06-10T00:00:00Z' }),
      make('game', { completedAt: '2020-01-01T00:00:00Z' }), // outside window → ignored
    ];
    const s = computeStats(items, now);
    expect(s.completionsByMonth).toHaveLength(6);
    const aug = s.completionsByMonth.find((m) => m.month === '2026-08');
    const jun = s.completionsByMonth.find((m) => m.month === '2026-06');
    expect(aug?.count).toBe(2);
    expect(jun?.count).toBe(1);
    expect(s.completionsByMonth[s.completionsByMonth.length - 1].month).toBe('2026-08');
  });
});
