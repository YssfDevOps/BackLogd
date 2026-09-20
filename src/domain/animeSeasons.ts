import type { LibraryItem, SeasonSlice } from './types';
import { groupAnimeCours, isAnime } from './anime';

const SEASON_BREAK_DAYS = 60;

export interface EpisodeAir {
  episodeNumber: number;
  airDate?: string;
}

export interface DisplaySeason {
  id: string;
  label: string;
  tmdbSeason: number;
  startEpisode?: number;
  endEpisode?: number;
  airDate?: string;
}

function daysBetween(a: string, b: string): number | undefined {
  const start = Date.parse(`${a}T00:00:00Z`);
  const end = Date.parse(`${b}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end)) return undefined;
  return Math.round((end - start) / 86_400_000);
}

/**
 * Splits a TMDB mega-season (Jujutsu Kaisen’s 59-episode dump) on long air-date
 * gaps. Cour breaks of a few weeks stay in the same display season.
 */
export function splitEpisodesByAirGaps(
  episodes: EpisodeAir[],
  minGapDays = SEASON_BREAK_DAYS,
): { startEpisode: number; endEpisode: number; airDate?: string }[] {
  const ordered = [...episodes]
    .filter((ep) => ep.episodeNumber > 0)
    .sort((a, b) => a.episodeNumber - b.episodeNumber);
  if (ordered.length === 0) return [];

  const groups: { startEpisode: number; endEpisode: number; airDate?: string }[] = [];
  let start = ordered[0].episodeNumber;
  let airDate = ordered[0].airDate;

  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1];
    const ep = ordered[i];
    const consecutive = ep.episodeNumber === prev.episodeNumber + 1;
    const gap =
      consecutive && ep.airDate && prev.airDate ? daysBetween(prev.airDate, ep.airDate) : undefined;
    if (gap !== undefined && gap >= minGapDays) {
      groups.push({
        startEpisode: start,
        endEpisode: prev.episodeNumber,
        airDate,
      });
      start = ep.episodeNumber;
      airDate = ep.airDate;
    }
  }
  groups.push({
    startEpisode: start,
    endEpisode: ordered[ordered.length - 1].episodeNumber,
    airDate,
  });
  return groups;
}

export function slicesFromEpisodeGaps(
  tmdbSeason: number,
  episodes: EpisodeAir[],
  labelMode: 'renumber' | 'part',
): SeasonSlice[] {
  const groups = splitLongSeason(episodes);
  if (groups.length < 2) return [];
  return groups.map((group, i) => ({
    tmdbSeason,
    startEpisode: group.startEpisode,
    endEpisode: group.endEpisode,
    label: labelMode === 'renumber' ? `Season ${i + 1}` : `Season ${tmdbSeason} · ${i + 1}`,
    airDate: group.airDate,
  }));
}

/** Chunk a mega-season from the episode count alone — no air dates required. */
export function slicesFromEpisodeCount(
  tmdbSeason: number,
  episodeCount: number,
  labelMode: 'renumber' | 'part',
): SeasonSlice[] {
  if (episodeCount <= COUR_CHUNK) return [];
  const slices: SeasonSlice[] = [];
  for (let start = 1, i = 0; start <= episodeCount; start += COUR_CHUNK, i++) {
    const end = Math.min(start + COUR_CHUNK - 1, episodeCount);
    slices.push({
      tmdbSeason,
      startEpisode: start,
      endEpisode: end,
      label: labelMode === 'renumber' ? `Season ${i + 1}` : `Season ${tmdbSeason} · ${i + 1}`,
    });
  }
  return slices;
}

/** Typical broadcast-year length. Long shonen dumps (Black Clover) chunk here. */
export const COUR_CHUNK = 51;

/**
 * Air-date gaps first (Jujutsu Kaisen). If a season is still a 100+ episode
 * weekly dump with no long break, split it into ~51-episode cours.
 */
export function splitLongSeason(
  episodes: EpisodeAir[],
  minGapDays = SEASON_BREAK_DAYS,
): { startEpisode: number; endEpisode: number; airDate?: string }[] {
  const gapGroups = splitEpisodesByAirGaps(episodes, minGapDays);
  const out: { startEpisode: number; endEpisode: number; airDate?: string }[] = [];
  for (const group of gapGroups) {
    const span = group.endEpisode - group.startEpisode + 1;
    if (span <= COUR_CHUNK) {
      out.push(group);
      continue;
    }
    for (let start = group.startEpisode; start <= group.endEpisode; start += COUR_CHUNK) {
      const end = Math.min(start + COUR_CHUNK - 1, group.endEpisode);
      const first = episodes.find((ep) => ep.episodeNumber === start);
      out.push({
        startEpisode: start,
        endEpisode: end,
        airDate: first?.airDate ?? group.airDate,
      });
    }
  }
  return out;
}

function sliceId(slice: Pick<SeasonSlice, 'tmdbSeason' | 'startEpisode' | 'endEpisode'>): string {
  return `s${slice.tmdbSeason}:${slice.startEpisode}-${slice.endEpisode}`;
}

function wholeSeasonId(season: number): string {
  return `s${season}`;
}

/** Maps stored TMDB S/E progress onto the display season the user is browsing. */
export function displaySeasonForProgress(
  displays: DisplaySeason[],
  season: number,
  episode: number,
): DisplaySeason | undefined {
  const real = displays.filter((d) => d.tmdbSeason > 0);
  return (
    real.find(
      (d) =>
        d.tmdbSeason === season &&
        (d.startEpisode === undefined ||
          (episode >= d.startEpisode && episode <= (d.endEpisode ?? episode))),
    ) ??
    real.find((d) => d.tmdbSeason === season) ??
    displays.find((d) => d.tmdbSeason === season)
  );
}

/** 1-based episode number inside a display slice (Season 2 · E6, not E30). */
export function displayEpisodeNumber(
  episode: number,
  display: Pick<DisplaySeason, 'startEpisode'> | undefined,
): number {
  if (!display?.startEpisode) return episode;
  return episode - display.startEpisode + 1;
}

export function episodeInDisplaySeason(
  episode: number,
  display: Pick<DisplaySeason, 'startEpisode' | 'endEpisode'>,
): boolean {
  if (display.startEpisode === undefined || display.endEpisode === undefined) return true;
  return episode >= display.startEpisode && episode <= display.endEpisode;
}

/**
 * Season pills for the title card. Prefers stored mega-season slices, then live
 * air-date splits, then anime cours, then TMDB season numbers.
 */
export function displaySeasonsFor(input: {
  seasons: { season: number; episodes: number; name?: string; airDate?: string }[];
  slices?: SeasonSlice[];
  liveBySeason?: Record<number, EpisodeAir[]>;
  anime: boolean;
  showSpecials: boolean;
  fallbackSeasonCount: number;
}): DisplaySeason[] {
  const real = [...input.seasons].filter((s) => s.season > 0).sort((a, b) => a.season - b.season);
  const specials = input.showSpecials
    ? input.seasons
        .filter((s) => s.season === 0)
        .map((s) => ({
          id: wholeSeasonId(0),
          label: s.name?.trim() || 'Specials',
          tmdbSeason: 0,
          airDate: s.airDate,
        }))
    : [];

  const onlyMega = real.length === 1;
  const slices = input.slices?.length
    ? input.slices
    : real.flatMap((season) => {
        const live = input.liveBySeason?.[season.season];
        if (live && live.length >= 24) {
          const fromLive = slicesFromEpisodeGaps(
            season.season,
            live,
            onlyMega ? 'renumber' : 'part',
          );
          if (fromLive.length) return fromLive;
        }
        return slicesFromEpisodeCount(
          season.season,
          season.episodes,
          onlyMega ? 'renumber' : 'part',
        );
      });

  const slicedSeasons = new Set(slices.map((s) => s.tmdbSeason));
  let body: DisplaySeason[];

  if (slices.length > 0) {
    const fromSlices: DisplaySeason[] = slices.map((slice) => ({
      id: sliceId(slice),
      label: slice.label,
      tmdbSeason: slice.tmdbSeason,
      startEpisode: slice.startEpisode,
      endEpisode: slice.endEpisode,
      airDate: slice.airDate,
    }));
    const unsliced: DisplaySeason[] = real
      .filter((s) => !slicedSeasons.has(s.season))
      .map((s) => ({
        id: wholeSeasonId(s.season),
        label:
          s.name && !/^season\s+\d+$/i.test(s.name.trim()) ? s.name.trim() : `Season ${s.season}`,
        tmdbSeason: s.season,
        airDate: s.airDate,
      }));
    body = [...fromSlices, ...unsliced].sort((a, b) => {
      if (a.tmdbSeason !== b.tmdbSeason) return a.tmdbSeason - b.tmdbSeason;
      return (a.startEpisode ?? 0) - (b.startEpisode ?? 0);
    });
    body = sequentialSeasonLabels(body);
  } else if (input.anime && real.length > 0) {
    const cours = groupAnimeCours(real);
    body = (cours.length > 0 ? cours : []).map((group) => {
      const season = real.find((s) => s.season === group.seasons[0]);
      return {
        id: wholeSeasonId(group.seasons[0]),
        label: group.label,
        tmdbSeason: group.seasons[0],
        airDate: season?.airDate,
      };
    });
  } else if (real.length > 0) {
    body = real.map((s) => ({
      id: wholeSeasonId(s.season),
      label:
        s.name && !/^season\s+\d+$/i.test(s.name.trim()) ? s.name.trim() : `Season ${s.season}`,
      tmdbSeason: s.season,
      airDate: s.airDate,
    }));
  } else {
    const count = Math.max(1, input.fallbackSeasonCount);
    body = Array.from({ length: count }, (_, i) => ({
      id: wholeSeasonId(i + 1),
      label: `Season ${i + 1}`,
      tmdbSeason: i + 1,
    }));
  }

  return [...specials, ...body];
}

function looksLikeSeasonLabel(label: string): boolean {
  return /^season\s+\d+/i.test(label.trim());
}

/** Season 1 dump + leftover TMDB Season 2 becomes Season 1…4, matching the card. */
function sequentialSeasonLabels(body: DisplaySeason[]): DisplaySeason[] {
  if (body.length <= 1) return body;
  if (!body.every((d) => looksLikeSeasonLabel(d.label))) return body;
  return body.map((d, i) => ({ ...d, label: `Season ${i + 1}` }));
}

/** Display seasons for a library title (specials hidden). */
export function tvDisplaySeasons(
  item: Pick<LibraryItem, 'metadata' | 'progress'>,
): DisplaySeason[] {
  return displaySeasonsFor({
    seasons: item.metadata.seasonEpisodeCounts ?? [],
    slices: item.metadata.seasonSlices,
    anime: isAnime(item),
    showSpecials: false,
    fallbackSeasonCount: Math.max(
      1,
      item.metadata.totalSeasons ?? item.progress?.seasonNumber ?? 1,
    ),
  }).filter((d) => d.tmdbSeason > 0);
}

/** 1-based season the user sees (Season 3 of a TMDB mega-dump, not S1). */
export function displaySeasonIndex(
  item: Pick<LibraryItem, 'metadata' | 'progress'>,
  season = item.progress?.seasonNumber ?? 1,
  episode = item.progress?.episodeNumber ?? 1,
): number {
  const displays = tvDisplaySeasons(item);
  const current = displaySeasonForProgress(displays, season, episode);
  const idx = current ? displays.findIndex((d) => d.id === current.id) : -1;
  return idx >= 0 ? idx + 1 : season;
}

/**
 * Season the Waiting shelf / status banner should name. After Jujutsu Kaisen’s
 * three split cours, that is Season 4 — not TMDB’s leftover Season 2.
 */
export function nextWaitingSeasonNumber(item: Pick<LibraryItem, 'metadata' | 'progress'>): number {
  return displaySeasonIndex(item) + 1;
}

/** Compact S3·E12 line for cards, using display seasons. */
export function displayProgressCode(
  item: Pick<LibraryItem, 'mediaType' | 'metadata' | 'progress'>,
): string | undefined {
  if (item.mediaType !== 'tv' || item.progress?.seasonNumber === undefined) return undefined;
  const displays = tvDisplaySeasons(item);
  const current = displaySeasonForProgress(
    displays,
    item.progress.seasonNumber,
    item.progress.episodeNumber ?? 1,
  );
  const season = displaySeasonIndex(item);
  const episode = displayEpisodeNumber(item.progress.episodeNumber ?? 1, current);
  return `S${season}·E${episode}`;
}
