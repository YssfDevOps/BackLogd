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

/** Collapse TMDB channel variants so Apple TV / Prime / Max are not listed three times. */
export function canonicalizeWatchProvider(name: string): string {
  const n = name.trim().toLowerCase();
  if (!n) return name;
  if (n.includes('apple')) return 'Apple TV';
  if (
    n.includes('prime video') ||
    n === 'amazon prime' ||
    n === 'amazon video' ||
    n === 'prime' ||
    n === 'amazon'
  )
    return 'Prime Video';
  if (n.includes('hbo max') || n === 'max' || n.startsWith('max ')) return 'Max';
  if (n.includes('disney')) return 'Disney+';
  if (n.includes('paramount')) return 'Paramount+';
  if (n.includes('youtube')) return 'YouTube';
  if (n.includes('netflix')) return 'Netflix';
  return name.trim();
}

export function itemHasWatchProvider(names: string[] | undefined, selected: string): boolean {
  if (!selected) return true;
  const want = canonicalizeWatchProvider(selected);
  return (names ?? []).some((name) => canonicalizeWatchProvider(name) === want);
}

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
    const canonical = canonicalizeWatchProvider(name);
    if (!unique.includes(canonical)) unique.push(canonical);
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
