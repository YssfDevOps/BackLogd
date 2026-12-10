import type { ActivityKind, ActivityLogEntry, LibraryItem } from './types';

export function appendActivity(
  item: LibraryItem,
  kind: ActivityKind,
  at: string = new Date().toISOString(),
): ActivityLogEntry[] {
  return [...(item.activityLog ?? []), { at, kind }];
}
