import { describe, expect, it } from 'vitest';
import { buildLibraryItem } from './media';
import {
  duplicateKey,
  findCrossTypeDuplicateGroups,
  findDuplicateGroups,
  mergeLibraryItems,
  normalizeTitle,
  preferKeep,
} from './duplicates';

describe('duplicates', () => {
  it('folds articles and punctuation for matching', () => {
    expect(normalizeTitle('The Last of Us')).toBe('last of us');
    expect(normalizeTitle('Dune: Part Two')).toBe('dune part two');
  });

  it('groups two Dune entries with the same year', () => {
    const a = buildLibraryItem({
      mediaType: 'movie',
      provider: 'tmdb',
      providerId: '1',
      metadata: { title: 'Dune', genres: [], releaseState: 'released', releaseDate: '2021-10-22' },
    });
    const b = buildLibraryItem({
      mediaType: 'movie',
      provider: 'manual',
      metadata: {
        title: 'Dune',
        genres: ['Sci-Fi'],
        releaseState: 'released',
        releaseDate: '2021',
      },
    });
    expect(duplicateKey(a)).toBe(duplicateKey(b));
    const groups = findDuplicateGroups([a, b]);
    expect(groups).toHaveLength(1);
    expect(groups[0].items).toHaveLength(2);
  });

  it('merges tags, notes, and prefers provider-backed keep', () => {
    const provider = buildLibraryItem({
      mediaType: 'movie',
      provider: 'tmdb',
      providerId: '1',
      metadata: { title: 'Dune', genres: ['Drama'], releaseState: 'released', releaseDate: '2021' },
      trackingState: 'planned',
    });
    provider.tags = ['epic'];
    const manual = buildLibraryItem({
      mediaType: 'movie',
      provider: 'manual',
      metadata: {
        title: 'Dune',
        genres: ['Sci-Fi'],
        releaseState: 'released',
        releaseDate: '2021',
      },
      trackingState: 'completed',
    });
    manual.notes = 'Saw it in IMAX';
    manual.personalRating = 9;
    const keep = preferKeep(provider, manual);
    expect(keep.localId).toBe(provider.localId);
    const merged = mergeLibraryItems(manual, provider);
    expect(merged.tags).toContain('epic');
    expect(merged.notes).toContain('IMAX');
    expect(merged.personalRating).toBe(9);
    expect(merged.provider).toBe('tmdb');
    expect(merged.metadata.genres).toEqual(expect.arrayContaining(['Drama', 'Sci-Fi']));
  });

  it('detects a TV show and movie that share a folded title', () => {
    const show = buildLibraryItem({
      mediaType: 'tv',
      metadata: {
        title: 'The Last of Us',
        genres: [],
        releaseState: 'released',
        releaseDate: '2023-01-15',
      },
    });
    const film = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Last of Us',
        genres: [],
        releaseState: 'released',
        releaseDate: '2023-03-01',
      },
    });
    const groups = findCrossTypeDuplicateGroups([show, film]);
    expect(groups).toHaveLength(1);
    expect(groups[0].items.map((i) => i.mediaType).sort()).toEqual(['movie', 'tv']);
  });
});
