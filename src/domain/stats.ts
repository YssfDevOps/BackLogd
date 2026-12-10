import type { LibraryItem } from './types';
import { airedCount, lastAired, lastWatched, minutesUpTo, watchedCount } from './episodes';
import { deriveStatus } from './status';
import { todayIsoDate } from '../utils/time';

export interface TimeRow {
  item: LibraryItem;
  minutes: number;
}

export interface GenreRow {
  genre: string;
  minutes: number;
}

export interface WeekRow {
  /** Monday, YYYY-MM-DD. */
  start: string;
  episodes: number;
  movies: number;
  minutes: number;
}

export interface LibraryStats {
  tvMinutes: number;
  movieMinutes: number;
  episodes: number;
  movies: number;
  /** Titles ordered by time spent. */
  topTitles: TimeRow[];
  genres: GenreRow[];
  /** What is already out and still unwatched in titles not dropped. */
  backlogMinutes: number;
  backlogTitles: number;
  /** Titles with progress whose length TMDB does not know (yet). */
  missingRuntime: LibraryItem[];
  weeks: WeekRow[];
  hasActivity: boolean;
}

/**
 * Ticking off more than this at once is catching the library up with the past,
 * not an evening on the sofa, so it stays out of the weekly chart.
 */
export const MAX_SITTING = 12;

const WEEKS = 12;

/** Minutes the user has spent on a title, rewatches included. */
export function minutesWatched(item: LibraryItem): number | undefined {
  const rewatches = item.rewatchCount ?? 0;
  if (item.mediaType === 'movie') {
    if (item.trackingState !== 'completed') return 0;
    const runtime = item.metadata.runtimeMinutes;
    return runtime ? runtime * (1 + rewatches) : undefined;
  }
  const watched = lastWatched(item);
  if (!watched && !rewatches) return 0;
  const current = minutesUpTo(item, watched);
  if (current === undefined) return undefined;
  return current + rewatches * (minutesUpTo(item, lastAired(item)) ?? 0);
}

function remainingMinutes(item: LibraryItem, today: string): number {
  const status = deriveStatus(item, today);
  if (status === 'dropped' || status === 'finished' || status === 'up-to-date') return 0;
  if (item.mediaType === 'movie') {
    const out = item.metadata.releaseDate && item.metadata.releaseDate <= today;
    return out ? (item.metadata.runtimeMinutes ?? 0) : 0;
  }
  const aired = minutesUpTo(item, lastAired(item, today)) ?? 0;
  return Math.max(0, aired - (minutesUpTo(item, lastWatched(item)) ?? 0));
}

function mondayOf(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return todayIsoDate(d);
}

function weeklyActivity(items: LibraryItem[], now: Date): WeekRow[] {
  const rows: WeekRow[] = Array.from({ length: WEEKS }, (_, i) => ({
    start: mondayOf(
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - (WEEKS - 1 - i) * 7),
    ),
    episodes: 0,
    movies: 0,
    minutes: 0,
  }));
  const byStart = new Map(rows.map((row) => [row.start, row]));
  for (const item of items) {
    for (const entry of item.activityLog ?? []) {
      const row = byStart.get(mondayOf(new Date(entry.at)));
      if (!row) continue;
      if (entry.kind === 'watched' && (entry.episodes ?? 0) <= MAX_SITTING) {
        row.episodes += entry.episodes ?? 0;
        row.minutes += entry.minutes ?? 0;
      } else if (
        item.mediaType === 'movie' &&
        (entry.kind === 'completed' || entry.kind === 'rewatch')
      ) {
        row.movies += 1;
        row.minutes += item.metadata.runtimeMinutes ?? 0;
      }
    }
  }
  return rows;
}

export function computeStats(items: LibraryItem[], now: Date = new Date()): LibraryStats {
  const today = todayIsoDate(now);
  const stats: LibraryStats = {
    tvMinutes: 0,
    movieMinutes: 0,
    episodes: 0,
    movies: 0,
    topTitles: [],
    genres: [],
    backlogMinutes: 0,
    backlogTitles: 0,
    missingRuntime: [],
    weeks: weeklyActivity(items, now),
    hasActivity: false,
  };
  stats.hasActivity = stats.weeks.some((w) => w.episodes + w.movies > 0);
  const genreMinutes = new Map<string, number>();

  for (const item of items) {
    const minutes = minutesWatched(item);
    if (minutes === undefined) stats.missingRuntime.push(item);
    if (item.mediaType === 'tv') {
      stats.episodes += watchedCount(item) + (item.rewatchCount ?? 0) * airedCount(item, today);
      stats.tvMinutes += minutes ?? 0;
    } else {
      if (item.trackingState === 'completed') stats.movies += 1 + (item.rewatchCount ?? 0);
      stats.movieMinutes += minutes ?? 0;
    }
    if (minutes) {
      stats.topTitles.push({ item, minutes });
      for (const genre of item.metadata.genres) {
        genreMinutes.set(genre, (genreMinutes.get(genre) ?? 0) + minutes);
      }
    }
    const left = remainingMinutes(item, today);
    if (left > 0) {
      stats.backlogMinutes += left;
      stats.backlogTitles += 1;
    }
  }

  stats.topTitles.sort((a, b) => b.minutes - a.minutes);
  stats.genres = [...genreMinutes]
    .map(([genre, minutes]) => ({ genre, minutes }))
    .sort((a, b) => b.minutes - a.minutes);
  return stats;
}
