import { isAnime } from './anime';
import { deriveGamePlayState } from './game';
import type { LibraryItem } from './types';
import { todayIsoDate } from '../utils/time';
import { deriveTvStatus } from './tvStatus';

export type SmartShelfId = 'unreleased' | 'anime' | 'dropped-year' | 'completed-year' | 'waiting';

export interface SmartShelf {
  id: SmartShelfId;
  items: LibraryItem[];
}

function yearOf(iso: string | undefined): string | undefined {
  return iso?.slice(0, 4);
}

function isDropped(item: LibraryItem): boolean {
  if (item.mediaType === 'game') return deriveGamePlayState(item) === 'dropped';
  return item.trackingState === 'dropped';
}

function isUnreleased(item: LibraryItem, today: string): boolean {
  if (item.metadata.releaseState === 'upcoming') return true;
  return Boolean(item.metadata.releaseDate && item.metadata.releaseDate > today);
}

function droppedThisYear(item: LibraryItem, year: string): boolean {
  if (!isDropped(item)) return false;
  return yearOf(item.lastActivityAt) === year || yearOf(item.completedAt) === year;
}

function completedThisYear(item: LibraryItem, year: string): boolean {
  if (item.trackingState !== 'completed' && deriveGamePlayState(item) !== 'beaten') {
    if (deriveGamePlayState(item) !== 'completionist') return false;
  }
  return yearOf(item.completedAt) === year || yearOf(item.lastActivityAt) === year;
}

/** Auto collections derived from library state — not user tags. */
export function smartShelves(items: LibraryItem[], now = new Date()): SmartShelf[] {
  const today = todayIsoDate(now);
  const year = String(now.getFullYear());
  const shelves: SmartShelf[] = [
    { id: 'unreleased', items: items.filter((item) => isUnreleased(item, today)) },
    { id: 'anime', items: items.filter((item) => item.mediaType === 'tv' && isAnime(item)) },
    { id: 'dropped-year', items: items.filter((item) => droppedThisYear(item, year)) },
    { id: 'completed-year', items: items.filter((item) => completedThisYear(item, year)) },
    { id: 'waiting', items: items.filter((item) => deriveTvStatus(item).waiting) },
  ];
  return shelves.filter((shelf) => shelf.items.length > 0);
}
