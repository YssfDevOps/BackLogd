import type { MediaType, ProviderMetadata } from '../domain/types';
import { pickWatchProviderNames, regionFromLocale } from '../domain/watchProviders';
import {
  ProviderError,
  type EpisodeInfo,
  type MetadataProvider,
  type ProviderSearchResult,
} from './types';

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
  /** Present on search results. */
  genre_ids?: number[];
  /** Present on detail responses. */
  genres?: { id: number; name: string }[];
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  number_of_episodes?: number;
  status?: string;
  last_episode_to_air?: TmdbEpisode | null;
  next_episode_to_air?: TmdbEpisode | null;
  original_language?: string;
  belongs_to_collection?: {
    id: number;
    name?: string;
    poster_path?: string | null;
  } | null;
  seasons?: {
    season_number: number;
    name?: string | null;
    air_date?: string | null;
    episode_count?: number;
  }[];
  'watch/providers'?: {
    results?: Record<
      string,
      {
        flatrate?: { provider_name?: string }[];
        rent?: { provider_name?: string }[];
        buy?: { provider_name?: string }[];
        ads?: { provider_name?: string }[];
      }
    >;
  };
}

interface TmdbEpisode {
  season_number?: number;
  episode_number?: number;
  air_date?: string | null;
  name?: string;
  overview?: string;
  still_path?: string | null;
}

type TmdbGenreKind = 'movie' | 'tv';

/**
 * TMDB provider for movies and TV. Accepts either a v3 API key (sent as the
 * `api_key` query param) or a v4 read access token (sent as a Bearer header).
 */
export class TmdbProvider implements MetadataProvider {
  readonly name = 'TMDB';
  readonly supports: MediaType[] = ['movie', 'tv'];

  /** Cache of TMDB genre id → name maps, fetched lazily per kind. */
  private genreCache: Partial<Record<TmdbGenreKind, Record<number, string>>> = {};

  constructor(
    private readonly apiKey: string | undefined,
    private readonly region?: string,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim());
  }

  /** Resolves the genre id → name map for a kind, cached after first fetch. */
  private async genreMap(
    kind: TmdbGenreKind,
    signal?: AbortSignal,
  ): Promise<Record<number, string>> {
    const cached = this.genreCache[kind];
    if (cached) return cached;
    try {
      const url = this.authenticatedUrl(`/genre/${kind}/list`, {});
      const data = await this.request<{ genres: { id: number; name: string }[] }>(url, signal);
      const map: Record<number, string> = {};
      for (const g of data.genres) map[g.id] = g.name;
      this.genreCache[kind] = map;
      return map;
    } catch {
      // Genres are a nice-to-have; never fail a search because the list call failed.
      return {};
    }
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

  private toMetadata(
    item: TmdbSearchItem,
    mediaType: MediaType,
    genreLookup?: Record<number, string>,
  ): ProviderMetadata {
    const releaseDate = mediaType === 'movie' ? item.release_date : item.first_air_date;
    const released = releaseDate ? new Date(releaseDate).getTime() <= Date.now() : undefined;

    // Detail responses include a `genres` array of names; search responses only
    // include `genre_ids`, which we map through the fetched genre list.
    const genres =
      item.genres?.map((g) => g.name) ??
      (item.genre_ids ?? [])
        .map((id) => genreLookup?.[id])
        .filter((name): name is string => Boolean(name));

    const lastAired = item.last_episode_to_air ?? undefined;
    const nextAired = item.next_episode_to_air ?? undefined;

    // Find the earliest real season (ignoring specials, season 0) beyond the
    // last aired one — this powers "Waiting for Season N" even when TMDB has no
    // air date yet.
    const lastAiredSeason = lastAired?.season_number;
    const futureSeason = (item.seasons ?? [])
      .filter((s) => s.season_number > 0)
      .filter((s) => lastAiredSeason === undefined || s.season_number > lastAiredSeason)
      .sort((a, b) => a.season_number - b.season_number)[0];

    return {
      title: item.title ?? item.name ?? 'Untitled',
      originalTitle: item.original_title ?? item.original_name,
      overview: item.overview,
      posterUrl: item.poster_path ? `${IMAGE_BASE}/w342${item.poster_path}` : undefined,
      backdropUrl: item.backdrop_path ? `${IMAGE_BASE}/w780${item.backdrop_path}` : undefined,
      genres,
      releaseDate: releaseDate || undefined,
      releaseState: released === undefined ? 'unknown' : released ? 'released' : 'upcoming',
      runtimeMinutes: item.runtime ?? item.episode_run_time?.[0],
      totalSeasons: item.number_of_seasons,
      totalEpisodes: item.number_of_episodes,
      showStatus: item.status,
      lastAiredSeason,
      lastAiredEpisode: lastAired?.episode_number,
      nextEpisodeAirDate: nextAired?.air_date ?? undefined,
      nextEpisodeSeason: nextAired?.season_number,
      nextEpisodeNumber: nextAired?.episode_number,
      nextEpisodeName: nextAired?.name,
      nextSeasonNumber: futureSeason?.season_number,
      nextSeasonAirDate: futureSeason?.air_date ?? undefined,
      originalLanguage: item.original_language,
      collectionId: item.belongs_to_collection?.id
        ? `tmdb-col:${item.belongs_to_collection.id}`
        : undefined,
      collectionName: item.belongs_to_collection?.name,
      collectionPosterUrl: item.belongs_to_collection?.poster_path
        ? `${IMAGE_BASE}/w342${item.belongs_to_collection.poster_path}`
        : undefined,
      seasonEpisodeCounts: (item.seasons ?? [])
        .filter((s) => typeof s.episode_count === 'number' && s.episode_count > 0)
        .map((s) => ({
          season: s.season_number,
          episodes: s.episode_count as number,
          name: s.name ?? undefined,
        })),
    };
  }

  async search(
    query: string,
    mediaType: MediaType,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult[]> {
    if (mediaType === 'game') return [];
    const kind: TmdbGenreKind = mediaType === 'movie' ? 'movie' : 'tv';
    const path = mediaType === 'movie' ? '/search/movie' : '/search/tv';
    const url = this.authenticatedUrl(path, { query, include_adult: 'false', page: '1' });
    const [data, genreLookup] = await Promise.all([
      this.request<{ results: TmdbSearchItem[] }>(url, signal),
      this.genreMap(kind, signal),
    ]);
    return data.results.map((item) => ({
      providerId: String(item.id),
      provider: 'tmdb' as const,
      mediaType,
      metadata: this.toMetadata(item, mediaType, genreLookup),
    }));
  }

  async getDetails(providerId: string, mediaType: MediaType): Promise<ProviderMetadata> {
    const path = mediaType === 'movie' ? `/movie/${providerId}` : `/tv/${providerId}`;
    const url = this.authenticatedUrl(path, { append_to_response: 'watch/providers' });
    const item = await this.request<TmdbSearchItem>(url);
    const metadata = this.toMetadata(item, mediaType);
    const region =
      this.region?.trim().toUpperCase() ||
      (typeof navigator !== 'undefined' ? regionFromLocale(navigator.language) : 'US');
    const watchProviders = pickWatchProviderNames(item['watch/providers'], region);
    let collectionIndex = metadata.collectionIndex;
    if (mediaType === 'movie' && item.belongs_to_collection?.id) {
      try {
        const col = await this.request<{ parts?: { id: number }[] }>(
          this.authenticatedUrl(`/collection/${item.belongs_to_collection.id}`, {}),
        );
        const idx = col.parts?.findIndex((part) => part.id === item.id);
        if (idx !== undefined && idx >= 0) collectionIndex = idx;
      } catch {
        // Watch order is optional — fall back to release date.
      }
    }
    return {
      ...metadata,
      ...(watchProviders.length > 0 ? { watchProviders } : {}),
      ...(collectionIndex !== undefined ? { collectionIndex } : {}),
    };
  }

  /** Fetches the episode list (numbers, titles, air dates) for one TV season. */
  async getSeasonEpisodes(
    tvId: string,
    seasonNumber: number,
    signal?: AbortSignal,
  ): Promise<EpisodeInfo[]> {
    const url = this.authenticatedUrl(`/tv/${tvId}/season/${seasonNumber}`, {});
    const data = await this.request<{ episodes?: TmdbEpisode[] }>(url, signal);
    return (data.episodes ?? [])
      .filter((e) => typeof e.episode_number === 'number')
      .map((e) => ({
        seasonNumber: e.season_number ?? seasonNumber,
        episodeNumber: e.episode_number as number,
        name: e.name ?? `Episode ${e.episode_number}`,
        airDate: e.air_date ?? undefined,
        overview: e.overview,
        stillUrl: e.still_path ? `${IMAGE_BASE}/w300${e.still_path}` : undefined,
      }));
  }
}
