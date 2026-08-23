import type { LibraryItem, MediaType } from './types';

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
    return normal ? normal / 3600 : undefined;
  }
  if (item.mediaType === 'movie' && item.metadata.runtimeMinutes) {
    return item.metadata.runtimeMinutes / 60;
  }
  return undefined;
}

/** Items in the "backlog" (planned) matching the given filters. */
export function backlogCandidates(
  items: LibraryItem[],
  filters: PickerFilters = {},
): LibraryItem[] {
  let list = items.filter((i) => i.trackingState === 'planned');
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
  const index = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
  return candidates[index];
}
