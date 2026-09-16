import { describe, expect, it } from 'vitest';
import { gameArtFromStores, steamAppIdFromUrl, steamLibraryCoverUrl } from './covers';

describe('game covers', () => {
  it('extracts a Steam app id and builds a portrait library capsule', () => {
    expect(steamAppIdFromUrl('https://store.steampowered.com/app/1174180/RDR2/')).toBe('1174180');
    expect(steamLibraryCoverUrl('1174180')).toContain('/apps/1174180/library_600x900.jpg');
  });

  it('prefers Steam cover over a landscape screenshot', () => {
    const art = gameArtFromStores('https://media.rawg.io/shot.jpg', [
      { name: 'Steam', url: 'https://store.steampowered.com/app/1145360' },
    ]);
    expect(art.coverUrl).toContain('library_600x900');
    expect(art.posterUrl).toBe(art.coverUrl);
    expect(art.backdropUrl).toBe('https://media.rawg.io/shot.jpg');
  });
});
