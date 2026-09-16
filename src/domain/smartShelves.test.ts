import { describe, expect, it } from 'vitest';
import { buildLibraryItem } from './media';
import { smartShelves } from './smartShelves';

function at(iso: string) {
  return new Date(iso);
}

describe('smartShelves', () => {
  it('builds Unreleased, Anime, and Dropped this year when they have titles', () => {
    const unreleased = buildLibraryItem({
      mediaType: 'movie',
      metadata: {
        title: 'Dune Messiah',
        genres: [],
        releaseState: 'upcoming',
        releaseDate: '2027-12-18',
      },
    });
    const anime = buildLibraryItem({
      mediaType: 'tv',
      metadata: {
        title: 'Frieren',
        genres: ['Animation'],
        releaseState: 'released',
        originalLanguage: 'ja',
      },
    });
    const dropped = buildLibraryItem({
      mediaType: 'tv',
      trackingState: 'dropped',
      metadata: { title: 'Lost', genres: [], releaseState: 'released' },
    });
    dropped.lastActivityAt = '2026-03-02T00:00:00Z';
    const oldDrop = buildLibraryItem({
      mediaType: 'movie',
      trackingState: 'dropped',
      metadata: { title: 'Old drop', genres: [], releaseState: 'released' },
    });
    oldDrop.lastActivityAt = '2024-01-01T00:00:00Z';

    const shelves = smartShelves([unreleased, anime, dropped, oldDrop], at('2026-09-16'));
    expect(shelves.map((s) => s.id)).toEqual(['unreleased', 'anime', 'dropped-year']);
    expect(shelves.find((s) => s.id === 'dropped-year')?.items).toHaveLength(1);
    expect(shelves.find((s) => s.id === 'dropped-year')?.items[0].metadata.title).toBe('Lost');
  });
});
