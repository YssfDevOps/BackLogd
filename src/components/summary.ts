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
export function returnLine(
  item: LibraryItem,
  f: Format,
  month: 'long' | 'short' = 'long',
): string | undefined {
  const next = nextDated(item);
  return next
    ? f.t('returnsOn', { code: f.code(item, next), date: f.inlineDate(next.airDate, month) })
    : undefined;
}

/** The one line under a poster: what matters about this title right now. */
export function cardLine(item: LibraryItem, f: Format): string {
  const status = deriveStatus(item);
  if (status === 'planned' && isUpcoming(item.metadata)) {
    const { releaseDate } = item.metadata;
    return releaseDate
      ? f.t('releasesOn', { date: f.inlineDate(releaseDate, 'short') })
      : f.t('noDate');
  }
  if (item.mediaType === 'movie') return f.status(status, 'movie');
  if (status === 'watching') {
    const next = nextToWatch(item);
    const left = airedCount(item) - watchedCount(item);
    if (next && left <= 0) return f.code(item, next);
    if (next) {
      return f.t(left === 1 ? 'cardLeftOne' : 'cardLeft', { code: f.code(item, next), n: left });
    }
  }
  if (status === 'up-to-date') return returnLine(item, f, 'short') ?? f.status(status, 'tv');
  return f.status(status, 'tv');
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
