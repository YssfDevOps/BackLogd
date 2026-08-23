import type { MediaType, ProviderMetadata } from '../domain/types';
import { ProviderError, type MetadataProvider, type ProviderSearchResult } from './types';

const API_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';

interface TmdbSearchItem {
  id: number;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
}

/**
 * TMDB provider for movies and TV. Accepts either a v3 API key (sent as the
 * `api_key` query param) or a v4 read access token (sent as a Bearer header).
 */
export class TmdbProvider implements MetadataProvider {
  readonly name = 'TMDB';
  readonly supports: MediaType[] = ['movie', 'tv'];

  constructor(private readonly apiKey: string | undefined) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim());
  }

  private authenticatedUrl(path: string, params: Record<string, string>): string {
    const url = new URL(`${API_BASE}${path}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    // v4 tokens are JWTs (contain dots and are long); use header auth for those.
    if (this.apiKey && !this.isV4Token()) url.searchParams.set('api_key', this.apiKey);
    return url.toString();
  }

  private isV4Token(): boolean {
    return Boolean(this.apiKey && this.apiKey.split('.').length === 3);
  }

  private headers(): HeadersInit {
    return this.isV4Token() ? { Authorization: `Bearer ${this.apiKey}` } : {};
  }

  private async request<T>(url: string, signal?: AbortSignal): Promise<T> {
    if (!this.isConfigured()) {
      throw new ProviderError('TMDB API key is not configured.', 'no-key');
    }
    let res: Response;
    try {
      res = await fetch(url, { headers: this.headers(), signal });
    } catch {
      throw new ProviderError('Could not reach TMDB. Check your connection.', 'network');
    }
    if (res.status === 401) throw new ProviderError('TMDB rejected the API key.', 'unauthorized');
    if (res.status === 429) throw new ProviderError('TMDB rate limit reached.', 'rate-limit');
    if (!res.ok) throw new ProviderError(`TMDB error (${res.status}).`, 'unknown');
    return (await res.json()) as T;
  }

  private toMetadata(item: TmdbSearchItem, mediaType: MediaType): ProviderMetadata {
    const releaseDate = mediaType === 'movie' ? item.release_date : item.first_air_date;
    const released = releaseDate ? new Date(releaseDate).getTime() <= Date.now() : undefined;
    return {
      title: item.title ?? item.name ?? 'Untitled',
      originalTitle: item.original_title ?? item.original_name,
      overview: item.overview,
      posterUrl: item.poster_path ? `${IMAGE_BASE}/w342${item.poster_path}` : undefined,
      backdropUrl: item.backdrop_path ? `${IMAGE_BASE}/w780${item.backdrop_path}` : undefined,
      genres: [],
      releaseDate: releaseDate || undefined,
      releaseState: released === undefined ? 'unknown' : released ? 'released' : 'upcoming',
    };
  }

  async search(
    query: string,
    mediaType: MediaType,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult[]> {
    if (mediaType === 'game') return [];
    const path = mediaType === 'movie' ? '/search/movie' : '/search/tv';
    const url = this.authenticatedUrl(path, { query, include_adult: 'false', page: '1' });
    const data = await this.request<{ results: TmdbSearchItem[] }>(url, signal);
    return data.results.map((item) => ({
      providerId: String(item.id),
      provider: 'tmdb' as const,
      mediaType,
      metadata: this.toMetadata(item, mediaType),
    }));
  }

  async getDetails(providerId: string, mediaType: MediaType): Promise<ProviderMetadata> {
    const path = mediaType === 'movie' ? `/movie/${providerId}` : `/tv/${providerId}`;
    const url = this.authenticatedUrl(path, {});
    const item = await this.request<TmdbSearchItem>(url);
    return this.toMetadata(item, mediaType);
  }
}
