import { describe, expect, it } from 'vitest';
import { buildLibraryItem } from './media';
import { franchiseSets } from './franchise';

describe('franchiseSets', () => {
  it('groups titles that share a collection id', () => {
    const dune = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Dune',
        genres: [],
        releaseState: 'released',
        releaseDate: '2021-10-22',
        collectionId: 'tmdb-col:10',
        collectionName: 'Dune Collection',
      },
    });
    const partTwo = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Dune: Part Two',
        genres: [],
        releaseState: 'released',
        releaseDate: '2024-03-01',
        collectionId: 'tmdb-col:10',
        collectionName: 'Dune Collection',
      },
    });
    const wick = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'John Wick',
        genres: [],
        releaseState: 'released',
        collectionId: 'tmdb-col:99',
        collectionName: 'John Wick Collection',
      },
    });
    const sets = franchiseSets([dune, partTwo, wick]);
    expect(sets).toHaveLength(2);
    expect(sets[0].name).toBe('Dune Collection');
    expect(sets[0].items.map((i) => i.metadata.title)).toEqual(['Dune', 'Dune: Part Two']);
    expect(sets[1].name).toBe('John Wick Collection');
  });

  it('orders a set by collection index, then release date, with missing dates last', () => {
    const two = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Dune: Part Two',
        genres: [],
        releaseState: 'released',
        releaseDate: '2024-03-01',
        collectionId: 'tmdb-col:10',
        collectionIndex: 1,
      },
    });
    const one = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Dune',
        genres: [],
        releaseState: 'released',
        collectionId: 'tmdb-col:10',
        collectionIndex: 0,
      },
    });
    const tba = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Dune Messiah',
        genres: [],
        releaseState: 'upcoming',
        collectionId: 'tmdb-col:10',
      },
    });
    const sets = franchiseSets([two, tba, one]);
    expect(sets[0].items.map((i) => i.metadata.title)).toEqual([
      'Dune',
      'Dune: Part Two',
      'Dune Messiah',
    ]);
  });
});
