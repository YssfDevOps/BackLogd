import type { LibraryItem } from './types';
import { displayPosterUrl } from './covers';

export interface FranchiseSet {
  id: string;
  name: string;
  posterUrl?: string;
  items: LibraryItem[];
}

/** TMDB collection part order, then release date (missing dates last), then title. */
export function watchOrderCompare(a: LibraryItem, b: LibraryItem): number {
  const ia = a.metadata.collectionIndex;
  const ib = b.metadata.collectionIndex;
  if (ia !== undefined && ib !== undefined && ia !== ib) return ia - ib;
  if (ia !== undefined && ib === undefined) return -1;
  if (ia === undefined && ib !== undefined) return 1;
  const da = a.metadata.releaseDate || '9999-99-99';
  const db = b.metadata.releaseDate || '9999-99-99';
  if (da !== db) return da.localeCompare(db);
  return a.metadata.title.localeCompare(b.metadata.title);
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
        items: group.sort(watchOrderCompare),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
