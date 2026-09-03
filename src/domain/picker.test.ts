import { describe, expect, it } from 'vitest';
import {
  backlogCandidates,
  compareByEstimatedHours,
  estimatedHours,
  hoursProgressPercent,
  matchesDurationBucket,
  pickFromBacklog,
} from './picker';
import { buildLibraryItem } from './media';
import type { LibraryItem } from './types';

function game(title: string, opts: { planned?: boolean; manualHours?: number } = {}): LibraryItem {
  return buildLibraryItem({
    mediaType: 'game',
    metadata: { title, genres: [], releaseState: 'released' },
    trackingState: opts.planned === false ? 'active' : 'planned',
    game: { manualExpectedHours: opts.manualHours },
  });
}

function movie(title: string, runtimeMinutes?: number): LibraryItem {
  return buildLibraryItem({
    mediaType: 'movie',
    metadata: { title, genres: [], releaseState: 'released', runtimeMinutes },
    trackingState: 'planned',
  });
}

describe('estimatedHours', () => {
  it('uses manual expected hours for games and runtime for movies', () => {
    expect(estimatedHours(game('G', { manualHours: 30 }))).toBe(30);
    expect(estimatedHours(movie('M', 120))).toBe(2);
    expect(estimatedHours(movie('No runtime'))).toBeUndefined();
  });

  it('falls back to RAWG community playtime when no manual/IGDB estimate exists', () => {
    const item = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'G', genres: [], releaseState: 'released', communityPlaytimeHours: 22 },
    });
    expect(estimatedHours(item)).toBe(22);
  });
});

describe('hoursProgressPercent', () => {
  it('caps hours played against the estimate at 100%', () => {
    const item = game('G', { manualHours: 20 });
    item.game!.hoursPlayed = 10;
    expect(hoursProgressPercent(item)).toBe(50);
    item.game!.hoursPlayed = 40;
    expect(hoursProgressPercent(item)).toBe(100);
  });
});

describe('backlogCandidates', () => {
  const items = [
    game('Short', { manualHours: 8 }),
    game('Long', { manualHours: 60 }),
    game('Playing now', { planned: false, manualHours: 5 }),
    movie('Planned movie', 100),
  ];

  it('includes only planned items', () => {
    const titles = backlogCandidates(items).map((i) => i.metadata.title);
    expect(titles).toContain('Short');
    expect(titles).not.toContain('Playing now');
  });

  it('filters by media type', () => {
    const games = backlogCandidates(items, { mediaType: 'game' });
    expect(games.every((i) => i.mediaType === 'game')).toBe(true);
  });

  it('filters by max hours (excluding unknown-length items)', () => {
    const under10 = backlogCandidates(items, { maxHours: 10 });
    const titles = under10.map((i) => i.metadata.title);
    expect(titles).toContain('Short');
    expect(titles).not.toContain('Long');
  });

  it('excludes unreleased and upcoming titles', () => {
    const upcoming = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Not out yet',
        genres: [],
        releaseState: 'upcoming',
        releaseDate: '2099-12-25',
      },
      trackingState: 'planned',
    });
    const futureUnknown = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Future date',
        genres: [],
        releaseState: 'unknown',
        releaseDate: '2099-01-01',
      },
      trackingState: 'planned',
    });
    const titles = backlogCandidates([...items, upcoming, futureUnknown]).map(
      (i) => i.metadata.title,
    );
    expect(titles).not.toContain('Not out yet');
    expect(titles).not.toContain('Future date');
    expect(titles).toContain('Planned movie');
  });
});

describe('matchesDurationBucket', () => {
  const short = game('Short', { manualHours: 8 });
  const mid = game('Mid', { manualHours: 18 });
  const long = game('Long', { manualHours: 40 });
  const epic = game('Epic', { manualHours: 80 });
  const unknown = game('Unknown');

  it('keeps every item for the all bucket', () => {
    expect([short, mid, long, epic, unknown].every((i) => matchesDurationBucket(i, 'all'))).toBe(
      true,
    );
  });

  it('places items in the matching hour range', () => {
    expect(matchesDurationBucket(short, 'under-10')).toBe(true);
    expect(matchesDurationBucket(mid, '10-25')).toBe(true);
    expect(matchesDurationBucket(long, '25-50')).toBe(true);
    expect(matchesDurationBucket(epic, '50-plus')).toBe(true);
    expect(matchesDurationBucket(unknown, 'unknown')).toBe(true);
  });

  it('excludes items outside the selected bucket', () => {
    expect(matchesDurationBucket(short, '50-plus')).toBe(false);
    expect(matchesDurationBucket(epic, 'under-10')).toBe(false);
    expect(matchesDurationBucket(unknown, 'under-10')).toBe(false);
    expect(matchesDurationBucket(mid, 'unknown')).toBe(false);
  });
});

describe('compareByEstimatedHours', () => {
  it('sorts shortest first and unknown last', () => {
    const items = [game('B', { manualHours: 40 }), game('C'), game('A', { manualHours: 8 })];
    const titles = [...items].sort(compareByEstimatedHours).map((i) => i.metadata.title);
    expect(titles).toEqual(['A', 'B', 'C']);
  });
});

describe('pickFromBacklog', () => {
  const items = [
    game('A', { manualHours: 5 }),
    game('B', { manualHours: 6 }),
    game('C', { manualHours: 7 }),
  ];

  it('returns a candidate using the injected rng deterministically', () => {
    expect(pickFromBacklog(items, {}, () => 0)?.metadata.title).toBe('A');
    expect(pickFromBacklog(items, {}, () => 0.99)?.metadata.title).toBe('C');
  });

  it('returns undefined when nothing matches', () => {
    expect(pickFromBacklog(items, { maxHours: 1 })).toBeUndefined();
    expect(pickFromBacklog([], {})).toBeUndefined();
  });

  it('prefers titles on the Up next queue', () => {
    const queued = game('Queued', { manualHours: 5 });
    queued.priority = 10;
    const pool = [game('A', { manualHours: 5 }), queued, game('C', { manualHours: 5 })];
    expect(pickFromBacklog(pool, {}, () => 0)?.metadata.title).toBe('Queued');
    expect(pickFromBacklog(pool, {}, () => 0.99)?.metadata.title).toBe('Queued');
  });
});
