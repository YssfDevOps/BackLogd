import type { GamePlayState, MediaType, PlayMode, TrackingState } from './types';
import type { DurationBucket } from './picker';

export type SortKey = 'added' | 'activity' | 'title' | 'rating' | 'release' | 'hours';
export type TvShelf = 'all' | 'watching' | 'waiting';
export type LayoutMode = 'grid' | 'list';

export interface LibraryPrefs {
  layout: LayoutMode;
  sort: SortKey;
  statusFilter: TrackingState | GamePlayState | 'all';
  tvShelf: TvShelf;
  ownershipFilter: 'all' | 'owned' | 'not-owned';
  playModeFilter: PlayMode | 'all';
  releaseFilter: 'all' | 'released' | 'upcoming';
  duration: DurationBucket;
}

export const DEFAULT_LIBRARY_PREFS: LibraryPrefs = {
  layout: 'grid',
  sort: 'added',
  statusFilter: 'all',
  tvShelf: 'all',
  ownershipFilter: 'all',
  playModeFilter: 'all',
  releaseFilter: 'all',
  duration: 'all',
};

function keyFor(mediaType: MediaType): string {
  return `backlogd-library-prefs-${mediaType}`;
}

function asLayout(value: unknown): LayoutMode {
  return value === 'list' ? 'list' : 'grid';
}

/** Load per-library sort/filter/layout. Falls back to the old global layout key only on a first-ever visit. */
export function loadLibraryPrefs(mediaType: MediaType): LibraryPrefs {
  try {
    const raw = localStorage.getItem(keyFor(mediaType));
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LibraryPrefs>;
      return { ...DEFAULT_LIBRARY_PREFS, ...parsed, layout: asLayout(parsed.layout) };
    }
    const hasTyped = (['tv', 'movie', 'game'] as const).some((type) =>
      Boolean(localStorage.getItem(keyFor(type))),
    );
    if (!hasTyped) {
      const legacy = localStorage.getItem('backlogd-library-layout');
      if (legacy === 'list' || legacy === 'grid') {
        return { ...DEFAULT_LIBRARY_PREFS, layout: legacy };
      }
    }
  } catch {
    /* ignore quota / private mode */
  }
  return { ...DEFAULT_LIBRARY_PREFS };
}

export function saveLibraryPrefs(mediaType: MediaType, prefs: LibraryPrefs): void {
  try {
    localStorage.setItem(keyFor(mediaType), JSON.stringify(prefs));
    localStorage.setItem('backlogd-library-layout', prefs.layout);
  } catch {
    /* ignore */
  }
}
