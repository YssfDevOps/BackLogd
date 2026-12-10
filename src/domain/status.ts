import type { LibraryItem, ProviderMetadata } from './types';
import { compareEpisodes, lastAired, lastWatched, nextToWatch } from './episodes';
import { todayIsoDate } from '../utils/time';

/**
 * The status people see. The stored `trackingState` only records decisions;
 * whether a show is being watched, up to date or finished follows from the
 * episodes, so nobody has to keep a dropdown in sync by hand.
 */
export type Status = 'planned' | 'watching' | 'up-to-date' | 'finished' | 'paused' | 'dropped';

export const STATUSES: Status[] = [
  'watching',
  'up-to-date',
  'planned',
  'finished',
  'paused',
  'dropped',
];

export function hasEnded(metadata: ProviderMetadata): boolean {
  return /ended|cancel/i.test(metadata.showStatus ?? '');
}

export function deriveStatus(item: LibraryItem, today = todayIsoDate()): Status {
  if (item.trackingState === 'dropped') return 'dropped';
  if (item.trackingState === 'paused') return 'paused';
  if (item.trackingState === 'planned') return 'planned';

  if (item.mediaType === 'movie') {
    return item.trackingState === 'completed' ? 'finished' : 'watching';
  }

  const watched = lastWatched(item);
  const aired = lastAired(item, today);

  if (item.trackingState === 'completed') {
    // A finished show that came back with a new season is watchable again.
    const cameBack =
      watched && aired && aired.season > watched.season && nextToWatch(item, today)?.episode === 1;
    if (!cameBack) return 'finished';
    return 'watching';
  }

  if (watched && aired && compareEpisodes(watched, aired) >= 0) {
    return hasEnded(item.metadata) ? 'finished' : 'up-to-date';
  }
  return 'watching';
}

/** There is something in it left to watch, and the user has not given up on it. */
export function isPending(item: LibraryItem, today = todayIsoDate()): boolean {
  return ['planned', 'watching', 'paused'].includes(deriveStatus(item, today));
}
