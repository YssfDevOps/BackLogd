import { describe, expect, it } from 'vitest';
import { backlogCandidates, estimatedHours, pickFromBacklog } from './picker';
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
});
