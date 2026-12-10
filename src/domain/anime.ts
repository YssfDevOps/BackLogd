import type { LibraryItem, ProviderMetadata } from './types';

export interface CourGroup {
  id: string;
  label: string;
  seasons: number[];
}

/** Japanese animation. Western cartoons (Invincible, X-Men ’97) are not anime. */
export function isAnimeMetadata(
  metadata: Pick<ProviderMetadata, 'originalLanguage' | 'genres'>,
): boolean {
  const genres = (metadata.genres ?? []).map((g) => g.toLowerCase());
  if (genres.includes('anime')) return true;
  return metadata.originalLanguage?.toLowerCase() === 'ja' && genres.includes('animation');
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

/** Seasons with their own names, keeping explicit “Cour 2” / “Part 2” names short. */
export function groupAnimeCours(
  seasons: { season: number; episodes: number; name?: string }[],
): CourGroup[] {
  const real = [...seasons].filter((s) => s.season > 0).sort((a, b) => a.season - b.season);
  const named = real.length > 0 && real.every((s) => courLabelFromName(s.name));
  return real.map((s) => ({
    id: `s${s.season}`,
    label:
      (named ? courLabelFromName(s.name) : undefined) ??
      (s.name && !/^season\s+\d+$/i.test(s.name.trim()) ? s.name.trim() : `Season ${s.season}`),
    seasons: [s.season],
  }));
}
