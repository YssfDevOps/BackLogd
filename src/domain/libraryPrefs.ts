import { deriveStatus, STATUSES, type Status } from './status';
import { nextToWatch } from './episodes';
import { isUpcoming } from './media';
import type { LibraryItem, MediaType } from './types';

export const SORT_KEYS = ['activity', 'added', 'title', 'release', 'rating'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

/** A status, or what is announced and not out yet, which is a watchlist you cannot watch. */
export type LibraryTab = Status | 'coming';

export const LIBRARY_TABS: LibraryTab[] = [...STATUSES.slice(0, 3), 'coming', ...STATUSES.slice(3)];

export interface LibraryPrefs {
  sort: SortKey;
  status: LibraryTab | 'all';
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
      status: LIBRARY_TABS.find((key) => key === parsed.status) ?? DEFAULT_LIBRARY_PREFS.status,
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

/** The tab a title is listed under. */
export function libraryTabOf(item: LibraryItem): LibraryTab {
  const status = deriveStatus(item);
  const watchable = item.mediaType === 'tv' && nextToWatch(item);
  return status === 'planned' && isUpcoming(item.metadata) && !watchable ? 'coming' : status;
}
