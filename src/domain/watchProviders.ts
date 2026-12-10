export interface TmdbWatchProviderEntry {
  provider_id?: number;
  provider_name?: string;
  logo_path?: string | null;
}

export interface TmdbWatchProviderRegion {
  flatrate?: TmdbWatchProviderEntry[];
  free?: TmdbWatchProviderEntry[];
  ads?: TmdbWatchProviderEntry[];
  rent?: TmdbWatchProviderEntry[];
  buy?: TmdbWatchProviderEntry[];
}

export interface TmdbWatchProvidersPayload {
  results?: Record<string, TmdbWatchProviderRegion>;
}

/** “Crunchyroll Amazon Channel” is Crunchyroll, paid through someone else. */
const RESELLER = /\s+(amazon|apple tv|roku premium|prime video)\s+channels?$/i;
/** “Netflix Standard with Ads” is still Netflix. */
const TIER = /\s+(basic|standard|premium)?\s*with ads$/i;

const ALIASES: [RegExp, string][] = [
  [/^sky\s*showtime/i, 'SkyShowtime'],
  [/^movistar/i, 'Movistar Plus+'],
  [/^(amazon|prime)( prime)?( video)?$|prime video/i, 'Prime Video'],
  [/^(hbo )?max( |$)|^hbo( |$)/i, 'Max'],
  [/^disney/i, 'Disney+'],
  [/^apple/i, 'Apple TV'],
  [/^paramount/i, 'Paramount+'],
  [/^netflix/i, 'Netflix'],
  [/^youtube/i, 'YouTube'],
  [/^amc/i, 'AMC+'],
  [/^filmin/i, 'Filmin'],
  [/^crunchyroll/i, 'Crunchyroll'],
];

/** One name per platform, whatever plan or reseller TMDB lists it under. */
export function canonicalizeWatchProvider(name: string): string {
  const base = name.trim().replace(RESELLER, '').replace(TIER, '').trim();
  for (const [pattern, canonical] of ALIASES) if (pattern.test(base)) return canonical;
  return base;
}

/** Canonical, de-duplicated names for a title. */
export function providersOf(names: string[] | undefined): string[] {
  return [...new Set((names ?? []).map(canonicalizeWatchProvider).filter(Boolean))];
}

export interface PickedProvider {
  name: string;
  logoPath?: string;
}

/**
 * Subscription and free services in the given region. Rental stores carry
 * nearly every movie, and other countries’ services are not “where to watch”.
 */
export function pickWatchProviders(
  payload: TmdbWatchProvidersPayload | undefined,
  region: string,
): PickedProvider[] {
  const block = payload?.results?.[region.trim().toUpperCase()];
  if (!block) return [];
  const picked = new Map<string, PickedProvider>();
  for (const entry of [...(block.flatrate ?? []), ...(block.free ?? []), ...(block.ads ?? [])]) {
    const raw = entry.provider_name?.trim();
    if (!raw) continue;
    const name = canonicalizeWatchProvider(raw);
    const logoPath = entry.logo_path ?? undefined;
    // Prefer the logo of the service itself over the reseller’s composite.
    if (!picked.has(name) || raw === name) picked.set(name, { name, logoPath });
  }
  return [...picked.values()];
}

/** Best-effort ISO 3166-1 region from a BCP-47 locale (en-US → US, es → ES). */
export function regionFromLocale(locale: string | undefined, fallback = 'US'): string {
  const value = locale?.trim();
  if (!value) return fallback;
  const match = value.match(/[-_]([A-Za-z]{2})$/);
  if (match) return match[1].toUpperCase();
  return value.toLowerCase() === 'es' ? 'ES' : fallback;
}

export interface PlatformShelf<T> {
  name: string;
  logoUrl?: string;
  items: T[];
}

/** Library titles grouped by platform, busiest first. */
export function platformShelves<
  T extends {
    metadata: { watchProviders?: string[]; watchProviderLogos?: Record<string, string> };
  },
>(items: T[]): PlatformShelf<T>[] {
  const shelves = new Map<string, PlatformShelf<T>>();
  for (const item of items) {
    for (const name of providersOf(item.metadata.watchProviders)) {
      const shelf = shelves.get(name) ?? { name, items: [] };
      shelf.logoUrl ??= item.metadata.watchProviderLogos?.[name];
      shelf.items.push(item);
      shelves.set(name, shelf);
    }
  }
  return [...shelves.values()].sort(
    (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name),
  );
}
