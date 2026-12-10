import type { LibraryItem, ProviderMetadata, ScheduledEpisode, SeasonInfo } from './types';
import { addDaysIso, todayIsoDate } from '../utils/time';

/**
 * Everything that counts episodes lives here, so cards, the title page, the
 * calendar and statistics can never disagree with each other.
 */

export interface EpisodeRef {
  season: number;
  episode: number;
}

type HasMetadata = Pick<LibraryItem, 'metadata' | 'airDateShift'>;

/** A TMDB date as the day it really arrives for this user. Every air date goes through here. */
export function localAirDate(item: Pick<LibraryItem, 'airDateShift'>, airDate: string): string {
  return item.airDateShift ? addDaysIso(item.airDateShift, airDate) : airDate;
}

export function compareEpisodes(a: EpisodeRef, b: EpisodeRef): number {
  return a.season - b.season || a.episode - b.episode;
}

/** Real seasons in order. Specials (season 0) are never tracked. */
export function realSeasons(metadata: ProviderMetadata): SeasonInfo[] {
  return (metadata.seasonEpisodeCounts ?? [])
    .filter((s) => s.season > 0 && s.episodes > 0)
    .sort((a, b) => a.season - b.season);
}

/** The last episode the user has seen, or undefined when they have not started. */
export function lastWatched(item: Pick<LibraryItem, 'progress'>): EpisodeRef | undefined {
  const season = item.progress?.seasonNumber;
  const episode = item.progress?.episodeNumber;
  if (!season || !episode) return undefined;
  return { season, episode };
}

/** Dated episodes, on the days they arrive for this user. */
export function scheduleOf(item: HasMetadata): ScheduledEpisode[] {
  return (item.metadata.schedule ?? [])
    .filter((e) => e.season > 0)
    .map((e) => ({ ...e, airDate: localAirDate(item, e.airDate) }));
}

/**
 * The most recent episode that is out *today*. Uses the stored schedule, so a
 * weekly show moves on by itself between refreshes.
 */
export function lastAired(item: HasMetadata, today = todayIsoDate()): EpisodeRef | undefined {
  const { metadata } = item;
  const schedule = scheduleOf(item);
  let best: EpisodeRef | undefined;
  const consider = (ref: EpisodeRef) => {
    if (!best || compareEpisodes(ref, best) > 0) best = ref;
  };
  if (metadata.lastAiredSeason && metadata.lastAiredSeason > 0) {
    let ref: EpisodeRef | undefined = {
      season: metadata.lastAiredSeason,
      episode: metadata.lastAiredEpisode ?? 1,
    };
    // Out for TMDB, but this user gets it later: go back to what they do have.
    const pending = (r: EpisodeRef) =>
      schedule.some((e) => compareEpisodes(e, r) === 0 && e.airDate > today);
    while (item.airDateShift && ref && pending(ref)) ref = episodeBefore(item, ref);
    if (!ref) return undefined;
    consider(ref);
  }
  for (const entry of schedule) {
    if (entry.airDate <= today) consider({ season: entry.season, episode: entry.episode });
  }
  if (
    metadata.nextEpisodeAirDate &&
    localAirDate(item, metadata.nextEpisodeAirDate) <= today &&
    metadata.nextEpisodeSeason &&
    metadata.nextEpisodeNumber
  ) {
    consider({ season: metadata.nextEpisodeSeason, episode: metadata.nextEpisodeNumber });
  }
  if (best) return best;
  // Custom titles and old data: assume everything listed is out.
  if (metadata.releaseState === 'upcoming') return undefined;
  const last = realSeasons(metadata).at(-1);
  return last ? { season: last.season, episode: last.episodes } : undefined;
}

/** The next dated episode that is still to come. */
export function nextDated(item: HasMetadata, today = todayIsoDate()): ScheduledEpisode | undefined {
  const { metadata } = item;
  const nextEpisode =
    metadata.nextEpisodeAirDate && localAirDate(item, metadata.nextEpisodeAirDate);
  const nextSeason = metadata.nextSeasonAirDate && localAirDate(item, metadata.nextSeasonAirDate);
  const upcoming = scheduleOf(item)
    .filter((e) => e.airDate > today)
    .sort((a, b) => a.airDate.localeCompare(b.airDate) || compareEpisodes(a, b));
  if (upcoming[0]) return upcoming[0];
  if (nextEpisode && nextEpisode > today && metadata.nextEpisodeSeason) {
    return {
      season: metadata.nextEpisodeSeason,
      episode: metadata.nextEpisodeNumber ?? 1,
      airDate: nextEpisode,
      name: metadata.nextEpisodeName,
    };
  }
  if (nextSeason && nextSeason > today) {
    return {
      season: metadata.nextSeasonNumber ?? (metadata.lastAiredSeason ?? 0) + 1,
      episode: 1,
      airDate: nextSeason,
    };
  }
  return undefined;
}

/** How many episodes there are from the start up to and including `ref`. */
export function countUpTo({ metadata }: HasMetadata, ref: EpisodeRef | undefined): number {
  if (!ref) return 0;
  const seasons = realSeasons(metadata);
  if (seasons.length === 0) return ref.episode;
  let total = 0;
  for (const row of seasons) {
    if (row.season < ref.season) total += row.episodes;
    // Trust the reference over a stale season count (a show that just grew).
    else if (row.season === ref.season) total += ref.episode;
  }
  return total;
}

export function watchedCount(item: LibraryItem): number {
  return countUpTo(item, lastWatched(item));
}

export function airedCount(item: LibraryItem, today = todayIsoDate()): number {
  return countUpTo(item, lastAired(item, today));
}

/** The episode that follows `ref` in the season list, aired or not. */
export function episodeAfter(
  { metadata }: HasMetadata,
  ref: EpisodeRef | undefined,
): EpisodeRef | undefined {
  const seasons = realSeasons(metadata);
  if (!ref) return { season: seasons[0]?.season ?? 1, episode: 1 };
  if (seasons.length === 0) return { season: ref.season, episode: ref.episode + 1 };
  const current = seasons.find((s) => s.season === ref.season);
  if (current && ref.episode < current.episodes) {
    return { season: ref.season, episode: ref.episode + 1 };
  }
  const next = seasons.find((s) => s.season > ref.season);
  return next ? { season: next.season, episode: 1 } : undefined;
}

/** The episode that comes before `ref`; undefined means "nothing watched". */
export function episodeBefore({ metadata }: HasMetadata, ref: EpisodeRef): EpisodeRef | undefined {
  if (ref.episode > 1) return { season: ref.season, episode: ref.episode - 1 };
  const previous = realSeasons(metadata)
    .filter((s) => s.season < ref.season)
    .at(-1);
  return previous ? { season: previous.season, episode: previous.episodes } : undefined;
}

/** The episode to watch now: the first unwatched one that is already out. */
export function nextToWatch(item: LibraryItem, today = todayIsoDate()): EpisodeRef | undefined {
  const next = episodeAfter(item, lastWatched(item));
  if (!next) return undefined;
  const aired = lastAired(item, today);
  if (!aired) {
    // Nothing known about airing (custom shows): let the user keep counting.
    return realSeasons(item.metadata).length === 0 && item.metadata.releaseState !== 'upcoming'
      ? next
      : undefined;
  }
  return compareEpisodes(next, aired) <= 0 ? next : undefined;
}

export function isWatched(item: Pick<LibraryItem, 'progress'>, ref: EpisodeRef): boolean {
  const last = lastWatched(item);
  return Boolean(last && compareEpisodes(ref, last) <= 0);
}

function average(values: number[]): number | undefined {
  const known = values.filter((v) => v > 0);
  if (known.length === 0) return undefined;
  return known.reduce((sum, v) => sum + v, 0) / known.length;
}

/** Typical episode length, or undefined when TMDB has no idea. */
export function typicalRuntime({ metadata }: HasMetadata): number | undefined {
  return (
    average(Object.values(metadata.episodeRuntimes ?? {}).flat()) ??
    (metadata.runtimeMinutes || undefined)
  );
}

export function episodeRuntime(item: HasMetadata, ref: EpisodeRef): number | undefined {
  const season = item.metadata.episodeRuntimes?.[ref.season];
  return season?.[ref.episode - 1] || average(season ?? []) || typicalRuntime(item);
}

/** Minutes from the first episode through `ref`, episode by episode. */
export function minutesUpTo(item: HasMetadata, ref: EpisodeRef | undefined): number | undefined {
  if (!ref) return 0;
  if (typicalRuntime(item) === undefined) return undefined;
  let total = 0;
  const seasons = realSeasons(item.metadata);
  const rows = seasons.length ? seasons : [{ season: ref.season, episodes: ref.episode }];
  for (const row of rows) {
    if (row.season > ref.season) continue;
    const count = row.season === ref.season ? ref.episode : row.episodes;
    for (let episode = 1; episode <= count; episode++) {
      total += episodeRuntime(item, { season: row.season, episode }) ?? 0;
    }
  }
  return total;
}

/** 0–100 over what has aired, so a show you are up to date with reads as full. */
export function progressPercent(item: LibraryItem, today = todayIsoDate()): number | undefined {
  if (item.mediaType === 'movie') return undefined;
  const aired = airedCount(item, today);
  if (aired <= 0) return undefined;
  return Math.min(100, Math.round((watchedCount(item) / aired) * 100));
}
