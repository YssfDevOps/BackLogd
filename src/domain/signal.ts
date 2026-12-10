import type { LibraryItem } from './types';
import {
  compareEpisodes,
  lastAired,
  lastWatched,
  nextDated,
  scheduleOf,
  type EpisodeRef,
} from './episodes';
import { isUpcoming } from './media';
import { deriveStatus } from './status';
import { addDaysIso, todayIsoDate } from '../utils/time';

/**
 * What deserves attention about a title. Each kind has one colour everywhere:
 * new is green, soon is orange, premiere is pink.
 */
export interface Signal {
  kind: 'new' | 'soon' | 'premiere';
  date: string;
  /** The episode it is about; nothing for movies. */
  ref?: EpisodeRef;
}

/** How long something stays new, and how far ahead something is soon. */
const NEW_DAYS = 14;
const SOON_DAYS = 14;

export function signalOf(item: LibraryItem, today = todayIsoDate()): Signal | undefined {
  const status = deriveStatus(item, today);
  if (status === 'dropped' || status === 'paused') return undefined;
  const since = addDaysIso(-NEW_DAYS, today);
  const until = addDaysIso(SOON_DAYS, today);
  const { metadata } = item;

  if (item.mediaType === 'movie') {
    const date = metadata.releaseDate;
    if (status === 'finished' || !date) return undefined;
    if (date <= today) return date >= since ? { kind: 'new', date } : undefined;
    return date <= until ? { kind: 'premiere', date } : undefined;
  }

  const watched = lastWatched(item);
  const aired = lastAired(item, today);
  const airedOn = aired && scheduleOf(item).find((e) => compareEpisodes(e, aired) === 0)?.airDate;
  // An episode of a show nobody started yet is not news, unless it is in its first season.
  const follows = watched || aired?.season === 1;
  const unseen = aired && (!watched || compareEpisodes(aired, watched) > 0);
  if (aired && airedOn && airedOn >= since && follows && unseen) {
    return { kind: 'new', date: airedOn, ref: aired };
  }

  const next = nextDated(item, today);
  if (next) {
    if (next.airDate > until || !(watched || next.season === 1)) return undefined;
    return {
      kind: next.episode === 1 ? 'premiere' : 'soon',
      date: next.airDate,
      ref: { season: next.season, episode: next.episode },
    };
  }
  const date = metadata.releaseDate;
  if (!aired && date && date <= until && isUpcoming(metadata, today)) {
    return { kind: 'premiere', date };
  }
  return undefined;
}
