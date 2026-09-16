import type { LibraryItem, ProviderMetadata } from './types';

export interface CourGroup {
  id: string;
  label: string;
  seasons: number[];
}

const ANIME_GENRES = new Set(['animation', 'anime']);

/** True when a title is likely anime (genre and/or Japanese original language). */
export function isAnimeMetadata(
  metadata: Pick<ProviderMetadata, 'originalLanguage' | 'genres'>,
): boolean {
  const lang = metadata.originalLanguage?.toLowerCase();
  if (lang === 'ja') return true;
  return (metadata.genres ?? []).some((g) => ANIME_GENRES.has(g.toLowerCase()));
}

/** True when a library item is likely anime. */
export function isAnime(item: Pick<LibraryItem, 'metadata'>): boolean {
  return isAnimeMetadata(item.metadata);
}

function courLabelFromName(name: string | undefined): string | undefined {
  if (!name) return undefined;
  const cour = /(?:cour|part|クール)\s*(\d+)/i.exec(name);
  if (cour) return `Cour ${cour[1]}`;
  if (/cour|クール/i.test(name)) return name.trim();
  return undefined;
}

const COUR_LENGTH = (episodes: number) => episodes >= 10 && episodes <= 14;

/**
 * Groups TV seasons into cours for anime. Specials (season 0) stay out.
 * Consecutive 10–14 episode seasons become Cour 1, Cour 2, …
 */
export function groupAnimeCours(
  seasons: { season: number; episodes: number; name?: string }[],
): CourGroup[] {
  const real = [...seasons].filter((s) => s.season > 0).sort((a, b) => a.season - b.season);
  if (real.length === 0) return [];

  const named = real.every((s) => courLabelFromName(s.name));
  if (named) {
    return real.map((s) => ({
      id: `s${s.season}`,
      label: courLabelFromName(s.name) ?? `Season ${s.season}`,
      seasons: [s.season],
    }));
  }

  if (!real.every((s) => COUR_LENGTH(s.episodes)) || real.length < 2) {
    return real.map((s) => ({
      id: `s${s.season}`,
      label:
        s.name && !/^season\s+\d+$/i.test(s.name.trim()) ? s.name.trim() : `Season ${s.season}`,
      seasons: [s.season],
    }));
  }

  return real.map((s, i) => ({
    id: `cour-${i + 1}`,
    label: `Cour ${i + 1}`,
    seasons: [s.season],
  }));
}
