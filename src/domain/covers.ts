/** Steam app id from a store URL such as store.steampowered.com/app/1174180. */
export function steamAppIdFromUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const match = /(?:store\.steampowered\.com|steamcommunity\.com)\/app\/(\d+)/i.exec(url);
  return match?.[1];
}

/** Portrait Steam library capsule (2:3), used as a game cover instead of a screenshot. */
export function steamLibraryCoverUrl(appId: string): string {
  return `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/library_600x900.jpg`;
}

export function steamHeaderUrl(appId: string): string {
  return `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;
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
