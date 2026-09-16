import type { LibraryItem } from './types';
import { displayPosterUrl } from './covers';

export interface FranchiseSet {
  id: string;
  name: string;
  posterUrl?: string;
  items: LibraryItem[];
}

/** Groups library items that share a TMDB collection or RAWG series id. */
export function franchiseSets(items: LibraryItem[]): FranchiseSet[] {
  const buckets = new Map<string, LibraryItem[]>();
  for (const item of items) {
    const id = item.metadata.collectionId;
    if (!id) continue;
    const list = buckets.get(id) ?? [];
    list.push(item);
    buckets.set(id, list);
  }
  return [...buckets.entries()]
    .map(([id, group]) => {
      const named = group.find((i) => i.metadata.collectionName)?.metadata.collectionName;
      const poster =
        group.find((i) => i.metadata.collectionPosterUrl)?.metadata.collectionPosterUrl ??
        displayPosterUrl(group[0].metadata);
      return {
        id,
        name: named ?? group[0].metadata.title,
        posterUrl: poster,
        items: group.sort((a, b) =>
          (a.metadata.releaseDate ?? '').localeCompare(b.metadata.releaseDate ?? ''),
        ),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
