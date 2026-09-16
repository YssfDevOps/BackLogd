import type { MediaType, ProviderMetadata } from '../domain/types';
import { inferPlayMode } from '../domain/game';
import { gameArtFromStores } from '../domain/covers';
import { ProviderError, type MetadataProvider, type ProviderSearchResult } from './types';

const API_BASE = 'https://api.rawg.io/api';

interface RawgGame {
  id: number;
  name: string;
  released?: string | null;
  tba?: boolean;
  background_image?: string | null;
  description_raw?: string;
  website?: string | null;
  metacritic?: number | null;
  playtime?: number;
  esrb_rating?: { name: string } | null;
  genres?: { name: string }[];
  tags?: { name: string; slug?: string }[];
  platforms?: { platform: { name: string } }[];
  developers?: { name: string }[];
  publishers?: { name: string }[];
  stores?: { url?: string; store?: { name: string } }[];
  added_by_status?: {
    yet?: number;
    owned?: number;
    beaten?: number;
    toplay?: number;
    dropped?: number;
    playing?: number;
  };
}

/** RAWG provider for video-game metadata. */
export class RawgProvider implements MetadataProvider {
  readonly name = 'RAWG';
  readonly supports: MediaType[] = ['game'];

  constructor(private readonly apiKey: string | undefined) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim());
  }

  private url(path: string, params: Record<string, string>): string {
    const url = new URL(`${API_BASE}${path}`);
    url.searchParams.set('key', this.apiKey ?? '');
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    return url.toString();
  }

  private async request<T>(url: string, signal?: AbortSignal): Promise<T> {
    if (!this.isConfigured()) {
      throw new ProviderError('RAWG API key is not configured.', 'no-key');
    }
    let res: Response;
    try {
      res = await fetch(url, { signal });
    } catch {
      throw new ProviderError('Could not reach RAWG. Check your connection.', 'network');
    }
    if (res.status === 401) throw new ProviderError('RAWG rejected the API key.', 'unauthorized');
    if (res.status === 429) throw new ProviderError('RAWG rate limit reached.', 'rate-limit');
    if (!res.ok) throw new ProviderError(`RAWG error (${res.status}).`, 'unknown');
    return (await res.json()) as T;
  }

  private toMetadata(game: RawgGame): ProviderMetadata {
    const released = game.released
      ? new Date(game.released).getTime() <= Date.now()
      : game.tba
        ? false
        : undefined;
    const gameplayTags = (game.tags ?? []).map((t) => t.name).filter(Boolean);
    const genres = game.genres?.map((g) => g.name) ?? [];
    const platforms = game.platforms?.map((p) => p.platform.name) ?? [];
    const storeLinks = (game.stores ?? [])
      .filter((s) => s.store?.name)
      .map((s) => ({ name: s.store!.name, url: s.url }));
    const art = gameArtFromStores(game.background_image ?? undefined, storeLinks);
    return {
      title: game.name,
      overview: game.description_raw,
      posterUrl: art.posterUrl,
      backdropUrl: art.backdropUrl,
      coverUrl: art.coverUrl,
      genres,
      releaseDate: game.released ?? undefined,
      releaseState: released === undefined ? 'unknown' : released ? 'released' : 'upcoming',
      platforms,
      gameplayTags,
      suggestedPlayMode: inferPlayMode([...gameplayTags, ...genres]),
      developers: game.developers?.map((d) => d.name),
      publishers: game.publishers?.map((p) => p.name),
      websiteUrl: game.website || undefined,
      metacritic: game.metacritic ?? undefined,
      esrbRating: game.esrb_rating?.name,
      communityPlaytimeHours: game.playtime && game.playtime > 0 ? game.playtime : undefined,
      storeLinks,
      communityStatusCounts: game.added_by_status,
    };
  }

  async search(
    query: string,
    mediaType: MediaType,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult[]> {
    if (mediaType !== 'game') return [];
    const url = this.url('/games', { search: query, page_size: '20' });
    const data = await this.request<{ results: RawgGame[] }>(url, signal);
    return data.results.map((game) => ({
      providerId: String(game.id),
      provider: 'rawg' as const,
      mediaType: 'game' as const,
      metadata: this.toMetadata(game),
    }));
  }

  async getDetails(providerId: string): Promise<ProviderMetadata> {
    const url = this.url(`/games/${providerId}`, {});
    const game = await this.request<RawgGame>(url);
    const metadata = this.toMetadata(game);
    try {
      const seriesUrl = this.url(`/games/${providerId}/game-series`, { page_size: '20' });
      const series = await this.request<{ results?: { id: number; name: string }[] }>(seriesUrl);
      const names = [game.name, ...(series.results ?? []).map((r) => r.name)];
      const ids = [game.id, ...(series.results ?? []).map((r) => r.id)];
      if ((series.results ?? []).length > 0) {
        const seriesName = [...names].sort((a, b) => a.length - b.length)[0];
        return {
          ...metadata,
          collectionId: `rawg-series:${Math.min(...ids)}`,
          collectionName: seriesName,
        };
      }
    } catch {
      // Series data is optional.
    }
    return metadata;
  }
}
