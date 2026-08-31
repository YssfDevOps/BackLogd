import type { GamePlayState, LibraryItem, MediaType, TrackingState } from './types';
import { TRACKING_STATES } from './media';
import { deriveGamePlayState, deriveOwnership, GAME_PLAY_STATES } from './game';
import { minutesInvested } from './progress';
import { isQueued } from './queue';

export interface GenreCount {
  genre: string;
  count: number;
}

export interface MonthCount {
  /** YYYY-MM */
  month: string;
  /** Short human label, e.g. "Mar". */
  label: string;
  count: number;
}

export interface LibraryStats {
  total: number;
  byType: Record<MediaType, number>;
  byTracking: Record<TrackingState, number>;
  byGamePlay: Record<GamePlayState, number>;
  completed: number;
  backlog: number;
  gamesBeaten: number;
  gamesOwned: number;
  gamesWanted: number;
  favorites: number;
  gameHoursPlayed: number;
  hoursInvested: number;
  queued: number;
  averageRating?: number;
  topGenres: GenreCount[];
  completionsByMonth: MonthCount[];
}

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Builds the trailing `count` months (chronological) ending with `now`. */
function trailingMonths(now: Date, count: number): { month: string; label: string }[] {
  const months: { month: string; label: string }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ month: monthKey(d), label: MONTH_LABELS[d.getMonth()] });
  }
  return months;
}

/** Computes derived library statistics. Pure and time-injectable for testing. */
export function computeStats(items: LibraryItem[], now: Date = new Date()): LibraryStats {
  const byType: Record<MediaType, number> = { tv: 0, movie: 0, game: 0 };
  const byTracking = Object.fromEntries(TRACKING_STATES.map((s) => [s, 0])) as Record<
    TrackingState,
    number
  >;
  const byGamePlay = Object.fromEntries(GAME_PLAY_STATES.map((s) => [s, 0])) as Record<
    GamePlayState,
    number
  >;

  const genreTally = new Map<string, number>();
  let favorites = 0;
  let gameHoursPlayed = 0;
  let minutes = 0;
  let queued = 0;
  let ratingSum = 0;
  let ratingCount = 0;

  const months = trailingMonths(now, 6);
  const monthCounts = new Map(months.map((m) => [m.month, 0]));

  for (const item of items) {
    byType[item.mediaType] += 1;
    byTracking[item.trackingState] += 1;
    if (item.mediaType === 'game') byGamePlay[deriveGamePlayState(item)] += 1;
    if (item.favorite) favorites += 1;
    if (isQueued(item)) queued += 1;
    minutes += minutesInvested(item);
    if (item.mediaType === 'game' && item.game?.hoursPlayed) {
      gameHoursPlayed += item.game.hoursPlayed;
    }
    if (typeof item.personalRating === 'number') {
      ratingSum += item.personalRating;
      ratingCount += 1;
    }
    for (const genre of item.metadata.genres) {
      genreTally.set(genre, (genreTally.get(genre) ?? 0) + 1);
    }
    if (item.completedAt) {
      const key = item.completedAt.slice(0, 7); // YYYY-MM
      if (monthCounts.has(key)) monthCounts.set(key, (monthCounts.get(key) ?? 0) + 1);
    }
  }

  const topGenres = [...genreTally.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
    .slice(0, 8);

  return {
    total: items.length,
    byType,
    byTracking,
    byGamePlay,
    completed: byTracking.completed,
    backlog: items.filter((item) =>
      item.mediaType === 'game'
        ? deriveGamePlayState(item) === 'backlog'
        : item.trackingState === 'planned',
    ).length,
    gamesBeaten: byGamePlay.beaten + byGamePlay.completionist,
    gamesOwned: items.filter(
      (item) => item.mediaType === 'game' && deriveOwnership(item) === 'owned',
    ).length,
    gamesWanted: items.filter(
      (item) => item.mediaType === 'game' && deriveOwnership(item) === 'not-owned',
    ).length,
    favorites,
    gameHoursPlayed,
    hoursInvested: Math.round((minutes / 60) * 10) / 10,
    queued,
    averageRating: ratingCount > 0 ? ratingSum / ratingCount : undefined,
    topGenres,
    completionsByMonth: months.map((m) => ({ ...m, count: monthCounts.get(m.month) ?? 0 })),
  };
}
