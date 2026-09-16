import { describe, expect, it } from 'vitest';
import {
  artUrlCandidates,
  gameArtFromStores,
  isPortraitGameArtUrl,
  steamAppIdFromUrl,
  steamHeroCapsuleUrl,
  steamLibraryCoverUrl,
} from './covers';

describe('game covers', () => {
  it('extracts a Steam app id and builds a portrait library capsule', () => {
    expect(steamAppIdFromUrl('https://store.steampowered.com/app/1174180/RDR2/')).toBe('1174180');
    expect(steamLibraryCoverUrl('1174180')).toContain('/apps/1174180/library_600x900.jpg');
    expect(steamHeroCapsuleUrl('1174180')).toContain('/apps/1174180/hero_capsule.jpg');
  });

  it('prefers Steam cover over a landscape screenshot', () => {
    const art = gameArtFromStores('https://media.rawg.io/shot.jpg', [
      { name: 'Steam', url: 'https://store.steampowered.com/app/1145360' },
    ]);
    expect(art.coverUrl).toContain('library_600x900');
    expect(art.posterUrl).toBe(art.coverUrl);
    expect(art.backdropUrl).toBe('https://media.rawg.io/shot.jpg');
  });

  it('walks library capsule, hero capsule, then the screenshot', () => {
    const urls = artUrlCandidates({
      coverUrl: steamLibraryCoverUrl('1174180'),
      posterUrl: steamLibraryCoverUrl('1174180'),
      backdropUrl: 'https://media.rawg.io/shot.jpg',
      storeLinks: [{ name: 'Steam', url: 'https://store.steampowered.com/app/1174180' }],
    });
    expect(urls[0]).toContain('library_600x900');
    expect(urls.some((url) => url.includes('hero_capsule'))).toBe(true);
    expect(urls[urls.length - 1]).toBe('https://media.rawg.io/shot.jpg');
    expect(isPortraitGameArtUrl(urls[0])).toBe(true);
    expect(isPortraitGameArtUrl('https://media.rawg.io/shot.jpg')).toBe(false);
  });
});
