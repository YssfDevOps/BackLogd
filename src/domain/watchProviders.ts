export interface TmdbWatchProviderEntry {
  provider_id?: number;
  provider_name?: string;
}

export interface TmdbWatchProviderRegion {
  flatrate?: TmdbWatchProviderEntry[];
  rent?: TmdbWatchProviderEntry[];
  buy?: TmdbWatchProviderEntry[];
  ads?: TmdbWatchProviderEntry[];
}

export interface TmdbWatchProvidersPayload {
  results?: Record<string, TmdbWatchProviderRegion>;
}

const MAX_NAMES = 4;

function namesFrom(entries: TmdbWatchProviderEntry[] | undefined): string[] {
  if (!entries) return [];
  return entries
    .map((entry) => entry.provider_name?.trim())
    .filter((name): name is string => Boolean(name));
}

/** Picks a short, de-duplicated list of watch-provider names for a region. */
export function pickWatchProviderNames(
  payload: TmdbWatchProvidersPayload | undefined,
  region: string,
  fallbackRegion = 'US',
): string[] {
  const results = payload?.results;
  if (!results) return [];
  const code = region.trim().toUpperCase();
  const block = results[code] ?? results[fallbackRegion] ?? Object.values(results)[0];
  if (!block) return [];

  const ordered = [
    ...namesFrom(block.flatrate),
    ...namesFrom(block.ads),
    ...namesFrom(block.rent),
    ...namesFrom(block.buy),
  ];
  const unique: string[] = [];
  for (const name of ordered) {
    if (!unique.includes(name)) unique.push(name);
    if (unique.length >= MAX_NAMES) break;
  }
  return unique;
}

/** Best-effort ISO 3166-1 region from a BCP-47 locale (en-US → US). */
export function regionFromLocale(locale: string | undefined, fallback = 'US'): string {
  if (!locale) return fallback;
  const match = locale.trim().match(/[-_]([A-Za-z]{2})$/);
  return match ? match[1].toUpperCase() : fallback;
}
