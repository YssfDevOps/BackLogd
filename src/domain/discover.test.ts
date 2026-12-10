import { describe, expect, it } from 'vitest';
import type { ProviderSearchResult } from '../providers/types';
import { buildRows, listPlans, pickSeeds, type RowId } from './discover';
import { buildLibraryItem } from './media';
import type { Marks } from './marks';
import type { LibraryItem, MediaType } from './types';

const DAY = '2026-12-10';

const result = (id: number, changes: Partial<ProviderSearchResult> = {}): ProviderSearchResult => ({
  provider: 'tmdb',
  providerId: String(id),
  mediaType: 'movie',
  metadata: { title: `T${id}`, posterUrl: 'p', genres: [], releaseState: 'released' },
  score: 8,
  votes: 5000,
  genreIds: [18],
  language: 'en',
  ...changes,
});
const many = (from: number, n = 10) => Array.from({ length: n }, (_, i) => result(from + i));

const item = (
  id: string,
  trackingState: LibraryItem['trackingState'],
  changes: Partial<LibraryItem> = {},
  mediaType: MediaType = 'movie',
): LibraryItem => ({
  ...buildLibraryItem({
    mediaType,
    provider: 'tmdb',
    providerId: id,
    metadata: { title: `L${id}`, genres: [], releaseState: 'released' },
    trackingState,
  }),
  ...changes,
});

const list = (id: RowId, ...results: ProviderSearchResult[][]) => ({
  plan: listPlans('movie', DAY).find((p) => p.id === id)!,
  results,
});
const idsOf = (rows: ReturnType<typeof buildRows>, id: RowId) =>
  rows.find((r) => r.id === id)?.results.map((r) => Number(r.providerId));

describe('pickSeeds', () => {
  it('starts from what the user liked, including what was seen before the app', () => {
    const marks: Marks = {
      'movie-7': { state: 'seen', at: '' },
      'movie-8': { state: 'hidden', at: '' },
      'tv-9': { state: 'seen', at: '' },
    };
    const seeds = pickSeeds(
      [
        item('1', 'completed'),
        item('2', 'dropped'),
        item('3', 'completed', { personalRating: 3 }),
        item('4', 'planned'),
        item('5', 'completed', {}, 'tv'),
      ],
      marks,
      'movie',
      DAY,
    );
    expect(seeds.map((s) => s.providerId).sort()).toEqual(['1', '4', '7']);
    // “Because you watched” needs something that was watched.
    expect(seeds.filter((s) => s.title).map((s) => s.title)).toEqual(['L1']);
  });
});

describe('buildRows', () => {
  it('leaves out what is in the library, seen or hidden, and repeats nothing', () => {
    const rows = buildRows(
      { seeds: [], lists: [list('crime', many(3)), list('essentials', many(1))] },
      [item('1', 'planned')],
      {
        'movie-2': { state: 'seen', at: '' },
        'movie-3': { state: 'hidden', at: '' },
        'movie-4': { state: 'none', at: '' },
      },
    );
    expect(idsOf(rows, 'essentials')).toEqual([4, 5, 6, 7, 8, 9, 10]);
    // Only two are left for the second row: too few to show.
    expect(rows).toHaveLength(1);
  });

  it('puts first what several titles lead to', () => {
    const seed = (id: string) => ({ key: `movie-${id}`, providerId: id, weight: 1 });
    const rows = buildRows(
      {
        seeds: [
          { seed: seed('a'), results: [...many(1, 5), result(50)] },
          { seed: seed('b'), results: [...many(20, 5), result(50)] },
          { seed: seed('c'), results: [result(60, { score: 5 }), result(61, { votes: 10 })] },
        ],
        lists: [],
      },
      [],
      {},
    );
    expect(idsOf(rows, 'forYou')?.[0]).toBe(50);
    expect(idsOf(rows, 'forYou')).not.toContain(60);
    expect(idsOf(rows, 'forYou')).not.toContain(61);
  });

  it('keeps sitcoms, reality and American politics out of the lists', () => {
    const tv = (id: number, genreIds: number[], language = 'en') =>
      result(id, { mediaType: 'tv', genreIds, language });
    const rows = buildRows(
      {
        seeds: [],
        lists: [
          list('essentials', [
            tv(1, [35]),
            tv(2, [35, 10749]),
            tv(3, [10764]),
            tv(4, [18, 10768]),
            tv(5, [18, 10768], 'da'),
            tv(6, [35, 18]),
            tv(7, [35, 16]),
            tv(8, [80]),
          ]),
        ],
      },
      [],
      {},
    );
    expect(idsOf(rows, 'essentials')).toEqual([5, 6, 7, 8]);
  });

  it('mixes the languages of the world row', () => {
    const rows = buildRows({ seeds: [], lists: [list('world', many(1, 3), many(10, 3))] }, [], {});
    expect(idsOf(rows, 'world')).toEqual([1, 10, 2, 11, 3, 12]);
  });
});
