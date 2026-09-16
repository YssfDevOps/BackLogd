import { describe, expect, it } from 'vitest';
import { groupAnimeCours, isAnime } from './anime';
import { buildLibraryItem } from './media';

describe('anime cours', () => {
  it('detects Japanese-language animation as anime', () => {
    const item = buildLibraryItem({
      mediaType: 'tv',
      metadata: {
        title: 'Frieren',
        genres: ['Animation', 'Fantasy'],
        releaseState: 'released',
        originalLanguage: 'ja',
      },
    });
    expect(isAnime(item)).toBe(true);
  });

  it('labels consecutive 12-episode seasons as cours', () => {
    const groups = groupAnimeCours([
      { season: 1, episodes: 12, name: 'Season 1' },
      { season: 2, episodes: 12, name: 'Season 2' },
      { season: 0, episodes: 4, name: 'Specials' },
    ]);
    expect(groups.map((g) => g.label)).toEqual(['Cour 1', 'Cour 2']);
    expect(groups[0].seasons).toEqual([1]);
  });

  it('keeps explicit Cour names', () => {
    const groups = groupAnimeCours([
      { season: 1, episodes: 12, name: 'Cour 1' },
      { season: 2, episodes: 12, name: 'Cour 2' },
    ]);
    expect(groups[0].label).toBe('Cour 1');
  });
});
