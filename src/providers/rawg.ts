import type { MediaType, ProviderMetadata } from '../domain/types';
import { ProviderError, type MetadataProvider, type ProviderSearchResult } from './types';

const API_BASE = 'https://api.rawg.io/api';

interface RawgGame {
  id: number;
  name: string;
  released?: string | null;
  tba?: boolean;
  background_image?: string | null;
  description_raw?: string;
  genres?: { name: string }[];
  platforms?: { platform: { name: string } }[];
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
    return {
      title: game.name,
      overview: game.description_raw,
      posterUrl: game.background_image ?? undefined,
      backdropUrl: game.background_image ?? undefined,
      genres: game.genres?.map((g) => g.name) ?? [],
      releaseDate: game.released ?? undefined,
      releaseState: released === undefined ? 'unknown' : released ? 'released' : 'upcoming',
      platforms: game.platforms?.map((p) => p.platform.name),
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
    return this.toMetadata(game);
  }
}
