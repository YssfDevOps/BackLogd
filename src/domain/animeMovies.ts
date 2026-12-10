import type { RelatedTitle, SeasonSlice } from './types';
import type { DisplaySeason } from './animeSeasons';

const ANIMATION_GENRE_ID = 16;

export interface RelatedMovieCandidate {
  id: number;
  title?: string;
  originalTitle?: string;
  originalLanguage?: string;
  releaseDate?: string;
  posterUrl?: string;
  genreIds?: number[];
  genres?: { id: number; name: string }[];
}

export type WatchOrderEntry =
  | {
      kind: 'season';
      key: string;
      label: string;
      date?: string;
      tmdbSeason: number;
      startEpisode?: number;
      endEpisode?: number;
    }
  | {
      kind: 'movie';
      key: string;
      label: string;
      date?: string;
      related: RelatedTitle;
    };

const SKIP_MOVIE =
  /舞台|stage\s*play|on stage|オーケストラ|concert|総集編|special edition|\bcollection\b|特別編集/i;
const THEATRICAL = /劇場版|映画|\bmovie\b|\bfilm\b|infinity castle/i;

/** Enough for One Piece or Detective Conan; the shelf scrolls sideways. */
const MAX_RELATED = 40;

/** Fold a title so 幽☆遊☆白書 and 劇場版「鬼滅の刃」… still share a franchise key. */
export function normalizeFranchiseName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[「」『』【】[\]()（）"'’.:·•☆★♪]/g, ' ')
    .replace(/劇場版|the movie|season\s*\d+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function matchesAnimeFranchise(
  tv: { title: string; originalTitle?: string },
  movie: { title?: string; originalTitle?: string },
): boolean {
  const keys = [tv.originalTitle, tv.title]
    .filter((k): k is string => Boolean(k))
    .map(normalizeFranchiseName)
    .filter((k) => k.length >= 2);
  const movieOrig = normalizeFranchiseName(movie.originalTitle ?? '');
  const movieTitle = normalizeFranchiseName(movie.title ?? '');
  const hay = `${movieTitle} ${movieOrig}`;
  return keys.some(
    (key) => hay.includes(key) || movieOrig === key || movieOrig.startsWith(`${key} `),
  );
}

function hasAnimationGenre(movie: RelatedMovieCandidate): boolean {
  if ((movie.genreIds ?? []).includes(ANIMATION_GENRE_ID)) return true;
  return (movie.genres ?? []).some(
    (g) => g.id === ANIMATION_GENRE_ID || g.name.toLowerCase() === 'animation',
  );
}

/**
 * Theatrical anime movies for a TV title — JJK 0, Mugen Train, Infinity Castle —
 * not stage plays, concerts, or recap compilations.
 */
export function isRelatedAnimeMovie(
  tv: { title: string; originalTitle?: string; originalLanguage?: string },
  movie: RelatedMovieCandidate,
): boolean {
  if (!movie.id || !movie.title) return false;
  const lang = (movie.originalLanguage ?? '').toLowerCase();
  const tvLang = (tv.originalLanguage ?? 'ja').toLowerCase();
  if (lang && lang !== tvLang && lang !== 'ja') return false;
  if (!hasAnimationGenre(movie)) return false;
  if (!matchesAnimeFranchise(tv, movie)) return false;
  const blob = `${movie.title} ${movie.originalTitle ?? ''}`;
  if (SKIP_MOVIE.test(blob)) return false;
  if (THEATRICAL.test(blob)) return true;
  const orig = normalizeFranchiseName(movie.originalTitle ?? '');
  const tvOrig = normalizeFranchiseName(tv.originalTitle || tv.title);
  return Boolean(tvOrig) && orig === tvOrig;
}

export function pickRelatedAnimeMovies(
  tv: { title: string; originalTitle?: string; originalLanguage?: string },
  movies: RelatedMovieCandidate[],
): RelatedMovieCandidate[] {
  const seen = new Set<number>();
  const picked: RelatedMovieCandidate[] = [];
  for (const movie of movies) {
    if (seen.has(movie.id) || !isRelatedAnimeMovie(tv, movie)) continue;
    seen.add(movie.id);
    picked.push(movie);
  }
  return picked
    .sort((a, b) => (a.releaseDate || '9999').localeCompare(b.releaseDate || '9999'))
    .slice(0, MAX_RELATED);
}

export function relatedTitleFromCandidate(movie: RelatedMovieCandidate): RelatedTitle {
  return {
    providerId: String(movie.id),
    mediaType: 'movie',
    title: movie.title ?? 'Untitled',
    originalTitle: movie.originalTitle,
    releaseDate: movie.releaseDate || undefined,
    posterUrl: movie.posterUrl,
  };
}

function dateKey(date: string | undefined): string {
  return date && /^\d{4}-\d{2}-\d{2}/.test(date) ? date : '9999-99-99';
}

/**
 * Interleaves display seasons with related movies by release/air date
 * (Demon Slayer S1 → Mugen Train → later seasons → Infinity Castle).
 */
export function buildAnimeWatchOrder(
  seasons: DisplaySeason[] | SeasonSlice[],
  movies: RelatedTitle[],
): WatchOrderEntry[] {
  const seasonEntries: WatchOrderEntry[] = seasons
    .filter((s) => ('tmdbSeason' in s ? s.tmdbSeason > 0 : true))
    .map((s) => {
      const season = s as DisplaySeason & SeasonSlice;
      const tmdbSeason = season.tmdbSeason;
      const startEpisode = season.startEpisode;
      const endEpisode = season.endEpisode;
      return {
        kind: 'season' as const,
        key: `season-${tmdbSeason}-${startEpisode ?? 0}-${endEpisode ?? 0}`,
        label: season.label,
        date: season.airDate,
        tmdbSeason,
        startEpisode,
        endEpisode,
      };
    });
  const movieEntries: WatchOrderEntry[] = movies.map((related) => ({
    kind: 'movie' as const,
    key: `movie-${related.providerId}`,
    label: related.title,
    date: related.releaseDate,
    related,
  }));
  return [...seasonEntries, ...movieEntries].sort((a, b) => {
    const byDate = dateKey(a.date).localeCompare(dateKey(b.date));
    if (byDate !== 0) return byDate;
    if (a.kind !== b.kind) return a.kind === 'season' ? -1 : 1;
    return a.label.localeCompare(b.label);
  });
}
