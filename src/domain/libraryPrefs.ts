import type { MediaType } from './types';
import { STATUSES, type Status } from './status';

export const SORT_KEYS = ['activity', 'added', 'title', 'release', 'rating'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export interface LibraryPrefs {
  sort: SortKey;
  status: Status | 'all';
}

export const DEFAULT_LIBRARY_PREFS: LibraryPrefs = { sort: 'activity', status: 'all' };

function keyFor(mediaType: MediaType): string {
  return `backlogd-library-prefs-${mediaType}`;
}

/** Loads the sort and status tab of one library, ignoring values from older versions. */
export function loadLibraryPrefs(mediaType: MediaType): LibraryPrefs {
  try {
    const parsed = JSON.parse(localStorage.getItem(keyFor(mediaType)) ?? '{}') as Record<
      string,
      unknown
    >;
    return {
      sort: SORT_KEYS.find((key) => key === parsed.sort) ?? DEFAULT_LIBRARY_PREFS.sort,
      status: STATUSES.find((key) => key === parsed.status) ?? DEFAULT_LIBRARY_PREFS.status,
    };
  } catch {
    return { ...DEFAULT_LIBRARY_PREFS };
  }
}

export function saveLibraryPrefs(mediaType: MediaType, prefs: LibraryPrefs): void {
  try {
    localStorage.setItem(keyFor(mediaType), JSON.stringify(prefs));
  } catch {
    /* private mode */
  }
}
