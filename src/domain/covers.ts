import type { ProviderMetadata } from './types';

const STEAM_CDNS = [
  'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps',
  'https://cdn.cloudflare.steamstatic.com/steam/apps',
];

/** Steam app id from a store URL such as store.steampowered.com/app/1174180. */
export function steamAppIdFromUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const store = /(?:store\.steampowered\.com|steamcommunity\.com)\/app\/(\d+)/i.exec(url);
  if (store?.[1]) return store[1];
  const apps = /\/apps\/(\d+)\//i.exec(url);
  return apps?.[1];
}

function steamAssetUrls(appId: string, file: string): string[] {
  return STEAM_CDNS.map((base) => `${base}/${appId}/${file}`);
}

/** Portrait Steam library capsule (2:3), used as a game cover instead of a screenshot. */
export function steamLibraryCoverUrl(appId: string): string {
  return steamAssetUrls(appId, 'library_600x900.jpg')[0];
}

/** Fallback portrait used in the Steam client when the library capsule is missing. */
export function steamHeroCapsuleUrl(appId: string): string {
  return steamAssetUrls(appId, 'hero_capsule.jpg')[0];
}

export function steamHeaderUrl(appId: string): string {
  return steamAssetUrls(appId, 'header.jpg')[0];
}

/** True when the URL is a tall Steam capsule, not a landscape screenshot. */
export function isPortraitGameArtUrl(url: string | undefined): boolean {
  return Boolean(url && /library_600x900|portrait\.png/i.test(url));
}

function steamIdFrom(
  metadata: Pick<ProviderMetadata, 'coverUrl' | 'posterUrl' | 'storeLinks'>,
): string | undefined {
  return (
    (metadata.storeLinks ?? [])
      .map((link) => steamAppIdFromUrl(link.url))
      .find((id): id is string => Boolean(id)) ??
    steamAppIdFromUrl(metadata.coverUrl) ??
    steamAppIdFromUrl(metadata.posterUrl)
  );
}

function uniquePush(urls: string[], url?: string) {
  if (url && !urls.includes(url)) urls.push(url);
}

/** Prefer a portrait Steam cover; keep the RAWG screenshot as the backdrop. */
export function gameArtFromStores(
  screenshotUrl: string | undefined,
  storeLinks: { name: string; url?: string }[] | undefined,
): { posterUrl?: string; backdropUrl?: string; coverUrl?: string } {
  const steamId = (storeLinks ?? [])
    .map((link) => steamAppIdFromUrl(link.url))
    .find((id): id is string => Boolean(id));
  if (!steamId) {
    return {
      posterUrl: screenshotUrl,
      backdropUrl: screenshotUrl,
    };
  }
  const cover = steamLibraryCoverUrl(steamId);
  return {
    posterUrl: cover,
    coverUrl: cover,
    backdropUrl: screenshotUrl ?? steamHeaderUrl(steamId),
  };
}

/** Poster shown on cards: portrait cover when we have one, else the provider image. */
export function displayPosterUrl(metadata: {
  coverUrl?: string;
  posterUrl?: string;
}): string | undefined {
  return metadata.coverUrl || metadata.posterUrl;
}

/**
 * Ordered art URLs for a library poster. Steam library capsules 404 on some titles,
 * so callers walk this list (img onError) down to the screenshot. Hero capsules are
 * skipped — they crop like a zoomed close-up.
 */
export function artUrlCandidates(
  metadata: Pick<ProviderMetadata, 'coverUrl' | 'posterUrl' | 'backdropUrl' | 'storeLinks'>,
): string[] {
  const urls: string[] = [];
  uniquePush(urls, metadata.coverUrl);
  const steamId = steamIdFrom(metadata);
  if (steamId) {
    for (const file of ['library_600x900.jpg', 'portrait.png'] as const) {
      steamAssetUrls(steamId, file).forEach((url) => uniquePush(urls, url));
    }
  }
  uniquePush(urls, metadata.posterUrl);
  uniquePush(urls, metadata.backdropUrl);
  return urls;
}

/**
 * Search-result art: RAWG screenshot first so the thumb paints immediately,
 * then a Steam portrait if it actually loads.
 */
export function previewArtUrls(
  metadata: Pick<ProviderMetadata, 'coverUrl' | 'posterUrl' | 'backdropUrl' | 'storeLinks'>,
): string[] {
  const urls: string[] = [];
  uniquePush(urls, metadata.backdropUrl);
  if (!isPortraitGameArtUrl(metadata.posterUrl)) uniquePush(urls, metadata.posterUrl);
  artUrlCandidates(metadata).forEach((url) => uniquePush(urls, url));
  return urls;
}
