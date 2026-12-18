import type { LibraryItem } from '../domain/types';
import type { CalendarEntry } from '../domain/calendar';
import { tvDisplaySeasons } from '../domain/animeSeasons';
import { releaseYear, todayIsoDate } from '../utils/time';
import type { useI18n } from '../i18n/useI18n';
import {
  airedCount,
  isWatched,
  minutesUpTo,
  lastAired,
  lastWatched,
  nextDated,
  nextToWatch,
  realSeasons,
  watchedCount,
} from '../domain/episodes';
import { signalOf } from '../domain/signal';
import { deriveStatus, hasEnded } from '../domain/status';
import { isUpcoming } from '../domain/media';

type Format = ReturnType<typeof useI18n>;

/** “Quedan 4 episodios, 3 h 20 min”. */
export function remainingLine(item: LibraryItem, f: Format): string | undefined {
  const left = airedCount(item) - watchedCount(item);
  // Titles added by hand have no episode list to count against.
  if (left <= 0) return undefined;
  const episodes = f.count(left, 'leftOne', 'leftMany');
  const total = minutesUpTo(item, lastAired(item));
  if (!total) return episodes;
  const minutes = total - (minutesUpTo(item, lastWatched(item)) ?? 0);
  return minutes > 0 ? f.t('leftTime', { episodes, time: f.duration(minutes) }) : episodes;
}

/** When a show comes back, if anyone knows. */
export function returnLine(item: LibraryItem, f: Format): string | undefined {
  const next = nextDated(item);
  return next
    ? f.t('returnsOn', { code: f.code(item, next), date: f.inlineDate(next.airDate) })
    : undefined;
}

/** On a wide card there is room for the episode and how many are left. */
export function continueLine(item: LibraryItem, f: Format): string {
  const next = item.mediaType === 'tv' ? nextToWatch(item) : undefined;
  if (!next) return f.status(deriveStatus(item), item.mediaType);
  const left = airedCount(item) - watchedCount(item);
  if (left <= 0) return f.code(item, next);
  return f.t(left === 1 ? 'cardLeftOne' : 'cardLeft', { code: f.code(item, next), n: left });
}

/**
 * The line under a poster and its colour. It has to fit in 110px, so it never
 * repeats the day: the badge on the poster already says it.
 */
export function cardStatus(item: LibraryItem, f: Format): { text: string; tone: string } {
  const status = deriveStatus(item);
  const signal = signalOf(item);
  const next = item.mediaType === 'tv' ? nextToWatch(item) : undefined;

  if (status === 'planned' && isUpcoming(item.metadata) && !next) {
    const { releaseDate } = item.metadata;
    if (!releaseDate) return { text: f.t('noDate'), tone: 'premiere' };
    return {
      text: signal ? f.t('release') : f.t('cardOut', { date: f.cardDate(releaseDate) }),
      tone: 'premiere',
    };
  }
  if (status === 'watching' && next) {
    return {
      text: f.t('cardNext', { code: f.code(item, next) }),
      tone: signal?.kind === 'new' ? 'new' : status,
    };
  }
  if (status === 'up-to-date') {
    if (signal?.ref) {
      return { text: f.t('cardComing', { code: f.code(item, signal.ref) }), tone: signal.kind };
    }
    const dated = nextDated(item);
    if (dated) return { text: f.t('cardBack', { date: f.cardDate(dated.airDate) }), tone: status };
  }
  return { text: f.status(status, item.mediaType), tone: status };
}

/** How much of a commitment a title is: “15 temporadas”, “2 h 10 min”. */
export function sizeLine(item: LibraryItem, f: Format): string {
  if (item.mediaType === 'movie') {
    const minutes = item.metadata.runtimeMinutes;
    return minutes ? f.duration(minutes) : releaseYear(item.metadata.releaseDate);
  }
  return f.count(tvDisplaySeasons(item).length, 'seasonsOne', 'seasonsMany');
}

export function entryWatched(entry: CalendarEntry): boolean {
  if (entry.kind === 'release') return entry.item.trackingState === 'completed';
  return entry.episodes.every((episode) => isWatched(entry.item, episode));
}

/** The colour of a dated entry: seen, out and waiting, a premiere, or still to come. */
export function entryTone(
  entry: CalendarEntry,
  today = todayIsoDate(),
): 'seen' | 'new' | 'premiere' | 'soon' {
  if (entryWatched(entry)) return 'seen';
  if (entry.date <= today) return 'new';
  return entry.kind === 'release' || entry.premiere ? 'premiere' : 'soon';
}

/** Where things stand with a title, in one sentence. */
export function situationLine(item: LibraryItem, f: Format): string | undefined {
  const isTv = item.mediaType === 'tv';
  const status = deriveStatus(item);
  const { metadata } = item;
  if (isUpcoming(metadata) && !(isTv && nextToWatch(item))) {
    return metadata.releaseDate
      ? f.t('releasesOn', { date: f.inlineDate(metadata.releaseDate) })
      : f.t('noDate');
  }
  if (status === 'finished' && item.completedAt) {
    return f.t(isTv ? 'finishedOn' : 'watchedOn', { date: f.inlineDate(item.completedAt) });
  }
  if (!isTv || realSeasons(metadata).length === 0) return undefined;
  if (nextToWatch(item)) return remainingLine(item, f);
  if (status === 'finished') return undefined;
  const back = returnLine(item, f) ?? (hasEnded(metadata) ? undefined : f.t('returnsUnknown'));
  return [f.t('allCaughtUp'), back && `${back}.`].filter(Boolean).join(' ');
}

/** Old libraries stored a smaller backdrop; TMDB serves every size from one path. */
export function largeImage(url: string): string {
  return url.replace(/(image\.tmdb\.org\/t\/p\/)w\d+/, '$1w1280');
}
