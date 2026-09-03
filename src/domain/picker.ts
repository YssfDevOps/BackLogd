import type { LibraryItem, MediaType } from './types';
import { deriveGamePlayState } from './game';
import { isQueued } from './queue';

export interface PickerFilters {
  mediaType?: MediaType | 'all';
  /** Only include titles whose estimated length is at most this many hours. */
  maxHours?: number;
}

/**
 * Best-effort estimate of how long a title takes, in hours:
 * - games: manual expected hours, else the provider "normal" estimate;
 * - movies: runtime;
 * - TV: unknown (too variable) → undefined.
 */
export function estimatedHours(item: LibraryItem): number | undefined {
  if (item.mediaType === 'game') {
    if (item.game?.manualExpectedHours) return item.game.manualExpectedHours;
    const normal = item.game?.lengthEstimate?.normalEstimateSeconds;
    if (normal) return normal / 3600;
    if (item.metadata.communityPlaytimeHours) return item.metadata.communityPlaytimeHours;
    return undefined;
  }
  if (item.mediaType === 'movie' && item.metadata.runtimeMinutes) {
    return item.metadata.runtimeMinutes / 60;
  }
  return undefined;
}

/** Hour buckets used to filter the games/movies library by estimated length. */
export type DurationBucket = 'all' | 'under-10' | '10-25' | '25-50' | '50-plus' | 'unknown';

export const DURATION_BUCKETS: { key: DurationBucket; label: string }[] = [
  { key: 'all', label: 'Any length' },
  { key: 'under-10', label: 'Under 10 hours' },
  { key: '10-25', label: '10–25 hours' },
  { key: '25-50', label: '25–50 hours' },
  { key: '50-plus', label: '50+ hours' },
  { key: 'unknown', label: 'Unknown length' },
];

/** True when the item's estimated hours fall in the selected bucket. */
export function matchesDurationBucket(item: LibraryItem, bucket: DurationBucket): boolean {
  if (bucket === 'all') return true;
  const hrs = estimatedHours(item);
  if (hrs === undefined) return bucket === 'unknown';
  if (bucket === 'unknown') return false;
  if (bucket === 'under-10') return hrs < 10;
  if (bucket === '10-25') return hrs >= 10 && hrs < 25;
  if (bucket === '25-50') return hrs >= 25 && hrs < 50;
  return hrs >= 50;
}

/** Shortest first; items with no estimate sort last. */
export function compareByEstimatedHours(a: LibraryItem, b: LibraryItem): number {
  const ha = estimatedHours(a);
  const hb = estimatedHours(b);
  if (ha === undefined && hb === undefined) return 0;
  if (ha === undefined) return 1;
  if (hb === undefined) return -1;
  return ha - hb;
}

/** Hours played as a 0–100 percent of the best available estimate. */
export function hoursProgressPercent(item: LibraryItem): number | undefined {
  const target = estimatedHours(item);
  const played = item.game?.hoursPlayed;
  if (!target || target <= 0 || played === undefined) return undefined;
  return Math.min(100, Math.max(0, Math.round((played / target) * 100)));
}

function todayIsoDate(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** True when the title is out (or has no future date) — Surprise me should not pick unreleased films. */
export function isReleasedNow(item: LibraryItem, today: string = todayIsoDate()): boolean {
  if (item.metadata.releaseState === 'upcoming') return false;
  const date = item.metadata.releaseDate?.slice(0, 10);
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date > today) return false;
  return true;
}

/** Items in the "backlog" (planned) matching the given filters. */
export function backlogCandidates(
  items: LibraryItem[],
  filters: PickerFilters = {},
): LibraryItem[] {
  let list = items.filter((i) =>
    i.mediaType === 'game' ? deriveGamePlayState(i) === 'backlog' : i.trackingState === 'planned',
  );
  list = list.filter((i) => isReleasedNow(i));
  if (filters.mediaType && filters.mediaType !== 'all') {
    list = list.filter((i) => i.mediaType === filters.mediaType);
  }
  if (filters.maxHours !== undefined) {
    const cap = filters.maxHours;
    list = list.filter((i) => {
      const hrs = estimatedHours(i);
      return hrs !== undefined && hrs <= cap;
    });
  }
  return list;
}

/**
 * Picks a random backlog item matching the filters. `rng` is injectable so the
 * behavior is deterministic in tests.
 */
export function pickFromBacklog(
  items: LibraryItem[],
  filters: PickerFilters = {},
  rng: () => number = Math.random,
): LibraryItem | undefined {
  const candidates = backlogCandidates(items, filters);
  if (candidates.length === 0) return undefined;
  const queued = candidates.filter(isQueued);
  const pool = queued.length > 0 ? queued : candidates;
  const index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[index];
}
