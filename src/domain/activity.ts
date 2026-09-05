import type { ActivityKind, ActivityLogEntry, LibraryItem, MediaType } from './types';
import { canonicalizeWatchProvider } from './watchProviders';

export interface DiaryEntry {
  key: string;
  at: string;
  kind: ActivityKind;
  item: LibraryItem;
}

export const ACTIVITY_LABELS: Record<ActivityKind, string> = {
  added: 'Added',
  started: 'Started',
  completed: 'Finished',
  rewatch: 'Rewatched',
};

export function appendActivity(
  item: LibraryItem,
  kind: ActivityKind,
  at: string = new Date().toISOString(),
): ActivityLogEntry[] {
  return [...(item.activityLog ?? []), { at, kind }];
}

function dayKeyLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Builds a newest-first diary from explicit logs, or from timestamps on older items. */
export function buildDiary(items: LibraryItem[]): DiaryEntry[] {
  const entries: DiaryEntry[] = [];
  for (const item of items) {
    if (item.activityLog && item.activityLog.length > 0) {
      item.activityLog.forEach((log, idx) => {
        entries.push({ key: `${item.localId}-${idx}`, at: log.at, kind: log.kind, item });
      });
      const kinds = new Set(item.activityLog.map((log) => log.kind));
      // Older game completions set completedAt without appending to activityLog.
      if (
        item.startedAt &&
        item.startedAt !== item.addedAt &&
        item.startedAt !== item.completedAt &&
        !kinds.has('started')
      ) {
        entries.push({ key: `${item.localId}-started`, at: item.startedAt, kind: 'started', item });
      }
      if (item.completedAt && !kinds.has('completed')) {
        entries.push({
          key: `${item.localId}-completed`,
          at: item.completedAt,
          kind: 'completed',
          item,
        });
      }
      continue;
    }
    entries.push({ key: `${item.localId}-added`, at: item.addedAt, kind: 'added', item });
    if (item.startedAt && item.startedAt !== item.addedAt) {
      entries.push({ key: `${item.localId}-started`, at: item.startedAt, kind: 'started', item });
    }
    if (item.completedAt) {
      entries.push({
        key: `${item.localId}-completed`,
        at: item.completedAt,
        kind: 'completed',
        item,
      });
    }
  }
  return entries.sort(
    (a, b) => b.at.localeCompare(a.at) || a.item.localId.localeCompare(b.item.localId),
  );
}

export function groupDiaryByMonth(
  entries: DiaryEntry[],
): { month: string; label: string; entries: DiaryEntry[] }[] {
  const groups = new Map<string, DiaryEntry[]>();
  for (const entry of entries) {
    const month = entry.at.slice(0, 7);
    const list = groups.get(month) ?? [];
    list.push(entry);
    groups.set(month, list);
  }
  return [...groups.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([month, list]) => {
      const [y, m] = month.split('-');
      const date = new Date(Number(y), Number(m) - 1, 1);
      const label = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      return { month, label, entries: list };
    });
}

export interface HeatDay {
  date: string;
  count: number;
}

/** Sunday-aligned week columns covering the trailing `weeks` weeks. */
export function activityHeatmap(
  items: LibraryItem[],
  now: Date = new Date(),
  weeks = 16,
): HeatDay[] {
  const counts = new Map<string, number>();
  for (const entry of buildDiary(items)) {
    if (entry.kind !== 'completed' && entry.kind !== 'rewatch') continue;
    const key = dayKeyLocal(entry.at);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(today);
  start.setDate(today.getDate() - today.getDay() - (weeks - 1) * 7);

  const days: HeatDay[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    days.push({ date: key, count: counts.get(key) ?? 0 });
  }
  return days;
}

export function uniqueTags(items: LibraryItem[]): { tag: string; count: number }[] {
  const tally = new Map<string, number>();
  for (const item of items) {
    for (const tag of item.tags) {
      const t = tag.trim();
      if (!t) continue;
      tally.set(t, (tally.get(t) ?? 0) + 1);
    }
  }
  return [...tally.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

export function uniqueWatchProviders(items: LibraryItem[]): string[] {
  const names = new Set<string>();
  for (const item of items) {
    for (const name of item.metadata.watchProviders ?? []) {
      names.add(canonicalizeWatchProvider(name));
    }
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

export function libraryPathFor(mediaType: MediaType): string {
  if (mediaType === 'movie') return '/movies';
  if (mediaType === 'game') return '/games';
  return '/tv';
}
