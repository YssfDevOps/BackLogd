import type { LibraryItem } from './types';

/** Ranked queue: lower positive `priority` is sooner (1 = play next). */

export function isQueued(item: LibraryItem): boolean {
  return (item.priority ?? 0) > 0;
}

export function queuedItems(items: LibraryItem[]): LibraryItem[] {
  return items
    .filter(isQueued)
    .sort(
      (a, b) =>
        (a.priority ?? 99) - (b.priority ?? 99) || a.lastActivityAt.localeCompare(b.lastActivityAt),
    );
}

export function queueRank(item: LibraryItem, items: LibraryItem[]): number | undefined {
  if (!isQueued(item)) return undefined;
  const idx = queuedItems(items).findIndex((i) => i.localId === item.localId);
  return idx >= 0 ? idx + 1 : undefined;
}

export function enqueue(item: LibraryItem, items: LibraryItem[]): Partial<LibraryItem> {
  if (isQueued(item)) return {};
  const max = queuedItems(items).reduce((m, i) => Math.max(m, i.priority ?? 0), 0);
  return { priority: max + 1 };
}

export function dequeue(): Partial<LibraryItem> {
  return { priority: 0 };
}

export function toggleQueue(item: LibraryItem, items: LibraryItem[] = []): Partial<LibraryItem> {
  return isQueued(item) ? dequeue() : enqueue(item, items);
}

export function setRewatchCount(count: number): Partial<LibraryItem> {
  return { rewatchCount: Math.max(0, Math.round(count)) };
}

export interface QueuePatch {
  localId: string;
  changes: Partial<LibraryItem>;
}

/** Swap with the neighbor toward the front (`up`) or back (`down`) of the queue. */
export function moveInQueue(
  item: LibraryItem,
  items: LibraryItem[],
  direction: 'up' | 'down',
): QueuePatch[] {
  const list = queuedItems(items);
  const index = list.findIndex((i) => i.localId === item.localId);
  const swapWith = direction === 'up' ? index - 1 : index + 1;
  if (index < 0 || swapWith < 0 || swapWith >= list.length) return [];
  const a = list[index];
  const b = list[swapWith];
  return [
    { localId: a.localId, changes: { priority: b.priority } },
    { localId: b.localId, changes: { priority: a.priority } },
  ];
}
