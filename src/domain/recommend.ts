import type { LibraryItem } from './types';
import { deriveGamePlayState } from './game';

/** Planned / backlog titles that share genres with favorites, high ratings, or finishes. */
export function becauseYouLiked(items: LibraryItem[], limit = 8): LibraryItem[] {
  const seeds = items.filter(
    (i) => i.favorite || (i.personalRating ?? 0) >= 8 || i.trackingState === 'completed',
  );
  if (seeds.length === 0) return [];
  const weight = new Map<string, number>();
  for (const seed of seeds) {
    for (const genre of seed.metadata.genres) {
      weight.set(genre, (weight.get(genre) ?? 0) + 1);
    }
  }
  const seedIds = new Set(seeds.map((s) => s.localId));
  return items
    .filter((item) => {
      if (seedIds.has(item.localId)) return false;
      if (item.metadata.releaseState === 'upcoming') return false;
      return item.mediaType === 'game'
        ? deriveGamePlayState(item) === 'backlog' || deriveGamePlayState(item) === 'wishlist'
        : item.trackingState === 'planned';
    })
    .map((item) => ({
      item,
      score: item.metadata.genres.reduce((sum, genre) => sum + (weight.get(genre) ?? 0), 0),
    }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.item.metadata.title.localeCompare(b.item.metadata.title))
    .slice(0, limit)
    .map((row) => row.item);
}
