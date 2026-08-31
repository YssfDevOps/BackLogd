import type { LibraryItem } from './types';

export const QUEUED_PRIORITY = 10;

export function isQueued(item: LibraryItem): boolean {
  return (item.priority ?? 0) > 0;
}

/** User-owned patch to put an item on (or take it off) the Up next queue. */
export function toggleQueue(item: LibraryItem): Partial<LibraryItem> {
  return { priority: isQueued(item) ? 0 : QUEUED_PRIORITY };
}

export function setRewatchCount(count: number): Partial<LibraryItem> {
  return { rewatchCount: Math.max(0, Math.round(count)) };
}
