import { isAnimeMetadata } from '../domain/anime';
import {
  pickRelatedAnimeMovies,
  relatedTitleFromCandidate,
  type RelatedMovieCandidate,
} from '../domain/animeMovies';
import { COUR_CHUNK, slicesFromEpisodeGaps } from '../domain/animeSeasons';
import { hasEnded } from '../domain/status';
import {
  METADATA_VERSION,
  type MediaType,
  type ProviderMetadata,
  type RelatedTitle,
  type ScheduledEpisode,
  type SeasonSlice,
} from '../domain/types';
import {
  pickWatchProviders,
  regionFromLocale,
  type TmdbWatchProvidersPayload,
} from '../domain/watchProviders';
import { addDaysIso, todayIsoDate } from '../utils/time';
import {
  ProviderError,
  type EpisodeInfo,
  type ProviderSearchResult,
  type SagaInfo,
  type SagaResult,
} from './types';

const API_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';

/** TMDB accepts at most 20 appended sub-requests per call. */
const MAX_APPEND = 20;
/** How far back the calendar remembers episodes. */
const SCHEDULE_PAST_DAYS = 62;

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
    poster_path?: string | null;
  }[];
  media_type?: string;
  vote_average?: number;
  vote_count?: number;
  'watch/providers'?: TmdbWatchProvidersPayload;
  videos?: { results?: TmdbVideo[] };
}

export interface TmdbVideo {
  key: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string | null;
}

/** The best trailer on YouTube: in the user's language if there is one, official first. */
export function pickTrailer(videos: TmdbVideo[] = [], language = 'en'): string | undefined {
  const lang = language.slice(0, 2).toLowerCase();
  const rank = (v: TmdbVideo) =>
    (v.iso_639_1 === lang ? 4 : v.iso_639_1 === 'en' ? 2 : 0) +
    (v.type === 'Trailer' ? 2 : 0) +
    (v.official ? 1 : 0);
  return videos
    .filter((v) => v.site === 'YouTube' && ['Trailer', 'Teaser'].includes(v.type))
    .sort((a, b) => rank(b) - rank(a))[0]?.key;
}

interface TmdbEpisode {
  season_number?: number;
  episode_number?: number;
  air_date?: string | null;
  name?: string;
  overview?: string;
  still_path?: string | null;
  runtime?: number | null;
}

interface TmdbSeason {
  episodes?: TmdbEpisode[];
}

type TmdbGenreKind = 'movie' | 'tv';

/**
 * TMDB provider for movies and TV. Accepts either a v3 API key (sent as the
 * `api_key` query param) or a v4 read access token (sent as a Bearer header).
 */
function uiLanguage(): string {
  return (typeof navigator !== 'undefined' ? navigator.language : 'en').slice(0, 2).toLowerCase();
}

export class TmdbProvider {
  /** Cache of TMDB genre id → name maps, fetched lazily per kind. */
  /** `at` is when it failed, or 0 for a good or pending answer. */
  private genreCache: Partial<
    Record<TmdbGenreKind, { map: Promise<Record<number, string>>; at: number }>
  > = {};

  constructor(
    private readonly apiKey: string | undefined,
    private readonly region?: string,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.trim());
  }

  /**
   * Resolves the genre id → name map for a kind. Discover asks for it from dozens of lists
   * at once: they all share one request, and a failed one is not asked again for a minute.
   */
  private genreMap(kind: TmdbGenreKind): Promise<Record<number, string>> {
    const known = this.genreCache[kind];
    if (known && (known.at === 0 || Date.now() - known.at < 60_000)) return known.map;
    const url = this.authenticatedUrl(`/genre/${kind}/list`, {});
    const map = this.request<{ genres: { id: number; name: string }[] }>(url)
      .then((data) => Object.fromEntries(data.genres.map((g) => [g.id, g.name])))
      .catch(() => {
        // Genres are a nice-to-have; never fail a search because the list call failed.
        this.genreCache[kind] = { map: Promise.resolve({}), at: Date.now() };
        return {};
      });
    this.genreCache[kind] = { map, at: 0 };
    return map;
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
    const released = releaseDate ? releaseDate <= todayIsoDate() : undefined;

    // Detail responses include a `genres` array of names; search responses only
    // include `genre_ids`, which we map through the fetched genre list.
    const genres =
      item.genres?.map((g) => g.name) ??
      (item.genre_ids ?? [])
        .map((id) => genreLookup?.[id])
        .filter((name): name is string => Boolean(name));

    // Specials (season 0) never count as "the latest episode".
    const lastAired = item.last_episode_to_air?.season_number
      ? item.last_episode_to_air
      : undefined;
    const nextAired = item.next_episode_to_air?.season_number
      ? item.next_episode_to_air
      : undefined;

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
      backdropUrl: item.backdrop_path ? `${IMAGE_BASE}/w1280${item.backdrop_path}` : undefined,
      genres,
      releaseDate: releaseDate || undefined,
      releaseState: released === undefined ? 'unknown' : released ? 'released' : 'upcoming',
      runtimeMinutes: item.runtime || item.episode_run_time?.[0] || undefined,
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
        .filter((s) => s.season_number > 0 && (s.episode_count ?? 0) > 0)
        .map((s) => ({
          season: s.season_number,
          episodes: s.episode_count as number,
          name: s.name ?? undefined,
          airDate: s.air_date ?? undefined,
          posterUrl: s.poster_path ? `${IMAGE_BASE}/w342${s.poster_path}` : undefined,
        })),
    };
  }

  private toRelatedCandidate(item: TmdbSearchItem): RelatedMovieCandidate {
    return {
      id: item.id,
      title: item.title ?? item.name,
      originalTitle: item.original_title ?? item.original_name,
      originalLanguage: item.original_language,
      releaseDate: item.release_date,
      posterUrl: item.poster_path ? `${IMAGE_BASE}/w342${item.poster_path}` : undefined,
      genreIds: item.genre_ids,
      genres: item.genres,
    };
  }

  private async relatedAnimeMovies(
    metadata: ProviderMetadata,
    signal?: AbortSignal,
  ): Promise<RelatedTitle[]> {
    const queries = [metadata.originalTitle, metadata.title].filter(
      (q, i, all): q is string => Boolean(q) && all.indexOf(q) === i,
    );
    const seen = new Set<number>();
    const raw: RelatedMovieCandidate[] = [];
    for (const query of queries) {
      try {
        // Long-running franchises (One Piece, Conan) do not fit on one page.
        for (let page = 1, pages = 1; page <= Math.min(pages, 3); page++) {
          const data = await this.request<{ results: TmdbSearchItem[]; total_pages?: number }>(
            this.authenticatedUrl('/search/movie', {
              query,
              include_adult: 'false',
              page: String(page),
            }),
            signal,
          );
          pages = data.total_pages ?? 1;
          for (const item of data.results ?? []) {
            if (seen.has(item.id)) continue;
            seen.add(item.id);
            raw.push(this.toRelatedCandidate(item));
          }
        }
      } catch {
        // Related movies are optional.
      }
    }
    return pickRelatedAnimeMovies(metadata, raw).map(relatedTitleFromCandidate);
  }

  /** Splits mega-seasons using the episodes we just fetched; keeps old splits otherwise. */
  private seasonSlices(
    metadata: ProviderMetadata,
    fetched: Map<number, EpisodeInfo[]>,
    previous: SeasonSlice[] | undefined,
  ): SeasonSlice[] {
    const real = metadata.seasonEpisodeCounts ?? [];
    return real
      .filter((s) => s.episodes > COUR_CHUNK)
      .flatMap((season) => {
        const episodes = fetched.get(season.season);
        if (!episodes) return (previous ?? []).filter((s) => s.tmdbSeason === season.season);
        return slicesFromEpisodeGaps(
          season.season,
          episodes,
          real.length === 1 ? 'renumber' : 'part',
        );
      });
  }

  /** Fetches several seasons with as few calls as TMDB allows. */
  private async getSeasons(
    tvId: string,
    seasons: number[],
    signal?: AbortSignal,
  ): Promise<Map<number, EpisodeInfo[]>> {
    const out = new Map<number, EpisodeInfo[]>();
    for (let i = 0; i < seasons.length; i += MAX_APPEND) {
      const batch = seasons.slice(i, i + MAX_APPEND);
      const url = this.authenticatedUrl(`/tv/${tvId}`, {
        append_to_response: batch.map((n) => `season/${n}`).join(','),
      });
      const data = await this.request<Record<string, unknown>>(url, signal);
      for (const n of batch) {
        const season = data[`season/${n}`] as TmdbSeason | undefined;
        if (season?.episodes) out.set(n, this.toEpisodes(season, n));
      }
    }
    return out;
  }

  /**
   * Adds what the show endpoint leaves out: the length of every episode and the
   * full air-date schedule. Seasons that are over and already known are skipped,
   * so a routine refresh of a long show costs one extra call at most.
   */
  private async withEpisodes(
    tvId: string,
    metadata: ProviderMetadata,
    previous: ProviderMetadata | undefined,
  ): Promise<ProviderMetadata> {
    const known = previous?.episodeRuntimes ?? {};
    const current = metadata.lastAiredSeason ?? 0;
    const ended = hasEnded(metadata);
    const wanted = (metadata.seasonEpisodeCounts ?? [])
      .filter((s) => {
        const complete = known[s.season]?.length === s.episodes && known[s.season].every(Boolean);
        return !complete || (!ended && s.season >= current);
      })
      .map((s) => s.season);

    const fetched = wanted.length > 0 ? await this.getSeasons(tvId, wanted) : new Map();
    const episodeRuntimes: Record<number, number[]> = {};
    for (const { season } of metadata.seasonEpisodeCounts ?? []) {
      const episodes: EpisodeInfo[] | undefined = fetched.get(season);
      if (!episodes) {
        if (known[season]) episodeRuntimes[season] = known[season];
        continue;
      }
      const runtimes: number[] = [];
      for (const ep of episodes) runtimes[ep.episodeNumber - 1] = ep.runtimeMinutes ?? 0;
      episodeRuntimes[season] = Array.from(runtimes, (minutes) => minutes ?? 0);
    }

    const since = addDaysIso(-SCHEDULE_PAST_DAYS);
    const schedule: ScheduledEpisode[] = (previous?.schedule ?? []).filter(
      (e) => !fetched.has(e.season) && e.airDate >= since,
    );
    for (const episodes of fetched.values() as Iterable<EpisodeInfo[]>) {
      for (const ep of episodes) {
        if (!ep.airDate || ep.airDate < since) continue;
        schedule.push({
          season: ep.seasonNumber,
          episode: ep.episodeNumber,
          airDate: ep.airDate,
          name: ep.name,
        });
      }
    }

    return {
      ...metadata,
      episodeRuntimes,
      schedule: schedule.sort((a, b) => a.season - b.season || a.episode - b.episode),
      seasonSlices: this.seasonSlices(metadata, fetched, previous?.seasonSlices),
    };
  }

  async search(
    query: string,
    mediaType: MediaType,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult[]> {
    const kind: TmdbGenreKind = mediaType === 'movie' ? 'movie' : 'tv';
    const path = mediaType === 'movie' ? '/search/movie' : '/search/tv';
    const url = this.authenticatedUrl(path, { query, include_adult: 'false', page: '1' });
    const [data, genreLookup] = await Promise.all([
      this.request<{ results: TmdbSearchItem[] }>(url, signal),
      this.genreMap(kind),
    ]);
    return data.results.map((item) => this.toResult(item, mediaType, genreLookup));
  }

  private toResult(
    item: TmdbSearchItem,
    mediaType: MediaType,
    genreLookup?: Record<number, string>,
  ): ProviderSearchResult {
    return {
      providerId: String(item.id),
      provider: 'tmdb',
      mediaType,
      metadata: this.toMetadata(item, mediaType, genreLookup),
      score: item.vote_average || undefined,
      votes: item.vote_count || undefined,
      genreIds: item.genre_ids ?? item.genres?.map((g) => g.id),
      language: item.original_language,
    };
  }

  /** A list made with TMDB's own filters, several pages at once. */
  async discover(
    mediaType: MediaType,
    query: Record<string, string>,
    pages: number,
  ): Promise<ProviderSearchResult[]> {
    const genres = await this.genreMap(mediaType);
    const first = Number(query.page ?? 1);
    const lists = await Promise.all(
      Array.from({ length: pages }, (_, i) =>
        this.request<{ results?: TmdbSearchItem[] }>(
          this.authenticatedUrl(`/discover/${mediaType}`, {
            include_adult: 'false',
            ...query,
            page: String(first + i),
          }),
        ),
      ),
    );
    return lists
      .flatMap((list) => list.results ?? [])
      .map((item) => this.toResult(item, mediaType, genres));
  }

  /** What people who liked this title also liked. */
  async recommendations(providerId: string, mediaType: MediaType): Promise<ProviderSearchResult[]> {
    const [genres, data] = await Promise.all([
      this.genreMap(mediaType),
      this.request<{ results?: (TmdbSearchItem & { media_type?: string })[] }>(
        this.authenticatedUrl(`/${mediaType}/${providerId}/recommendations`, {}),
      ),
    ]);
    return (data.results ?? [])
      .filter((item) => !item.media_type || item.media_type === mediaType)
      .map((item) => this.toResult(item, mediaType, genres));
  }

  /** Only an exact name will do: there are fan collections for everything. */
  async findSaga(name: string): Promise<SagaResult | undefined> {
    const data = await this.request<{
      results?: { id: number; name?: string; poster_path?: string | null }[];
    }>(this.authenticatedUrl('/search/collection', { query: name }));
    const found = data.results?.find((c) => c.name?.toLowerCase() === name.toLowerCase());
    return found?.poster_path
      ? {
          id: `tmdb-col:${found.id}`,
          name: (found.name ?? name).replace(/ Collection$/i, ''),
          posterUrl: `${IMAGE_BASE}/w342${found.poster_path}`,
        }
      : undefined;
  }

  /** TMDB filters keywords by id. Names it does not know are skipped. */
  async keywordIds(names: string[]): Promise<number[]> {
    const ids = await Promise.all(
      names.map(async (name) => {
        try {
          const data = await this.request<{ results?: { id: number; name: string }[] }>(
            this.authenticatedUrl('/search/keyword', { query: name }),
          );
          return data.results?.find((k) => k.name.toLowerCase() === name)?.id;
        } catch {
          return undefined;
        }
      }),
    );
    return ids.filter((id): id is number => id !== undefined);
  }

  /** Enough to decide whether to watch it, in a single request. */
  async getPreview(
    providerId: string,
    mediaType: MediaType,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult> {
    const item = await this.request<TmdbSearchItem>(
      this.authenticatedUrl(`/${mediaType}/${providerId}`, {
        append_to_response: 'watch/providers,videos',
        include_video_language: `${uiLanguage()},en,null`,
      }),
      signal,
    );
    const result = this.toResult(item, mediaType);
    return {
      ...result,
      trailer: pickTrailer(item.videos?.results, uiLanguage()),
      metadata: { ...result.metadata, ...this.servicesOf(item) },
    };
  }

  private servicesOf(
    item: TmdbSearchItem,
  ): Pick<ProviderMetadata, 'watchProviders' | 'watchProviderLogos'> {
    const region =
      this.region?.trim().toUpperCase() ||
      (typeof navigator !== 'undefined' ? regionFromLocale(navigator.language) : 'US');
    const services = pickWatchProviders(item['watch/providers'], region);
    return {
      watchProviders: services.map((s) => s.name),
      watchProviderLogos: Object.fromEntries(
        services
          .filter((s) => s.logoPath)
          .map((s) => [s.name, `${IMAGE_BASE}/w92${s.logoPath}`] as const),
      ),
    };
  }

  /** Movies and shows together, in TMDB’s own relevance order. */
  async searchAll(query: string, signal?: AbortSignal): Promise<ProviderSearchResult[]> {
    return this.mixed('/search/multi', { query, include_adult: 'false', page: '1' }, signal);
  }

  private async mixed(
    path: string,
    params: Record<string, string>,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult[]> {
    const [data, tv, movie] = await Promise.all([
      this.request<{ results: TmdbSearchItem[] }>(this.authenticatedUrl(path, params), signal),
      this.genreMap('tv'),
      this.genreMap('movie'),
    ]);
    return data.results
      .filter((item) => item.media_type === 'tv' || item.media_type === 'movie')
      .map((item) =>
        this.toResult(item, item.media_type as MediaType, item.media_type === 'tv' ? tv : movie),
      );
  }

  /** Every part of a saga in release order; undated parts go last. */
  async getSaga(collectionId: string): Promise<SagaInfo> {
    const id = collectionId.replace(/^tmdb-col:/, '');
    const data = await this.request<{
      name?: string;
      backdrop_path?: string | null;
      parts?: TmdbSearchItem[];
    }>(this.authenticatedUrl(`/collection/${id}`, {}));
    return {
      name: data.name ?? '',
      backdropUrl: data.backdrop_path ? `${IMAGE_BASE}/w1280${data.backdrop_path}` : undefined,
      parts: (data.parts ?? [])
        .map((part) => this.toResult(part, 'movie'))
        .sort((a, b) =>
          (a.metadata.releaseDate ?? '9999').localeCompare(b.metadata.releaseDate ?? '9999'),
        ),
    };
  }

  /** True when TMDB accepts the key. Throws when it cannot be reached. */
  async checkKey(): Promise<boolean> {
    try {
      await this.request(this.authenticatedUrl('/configuration', {}));
      return true;
    } catch (err) {
      if (err instanceof ProviderError && err.kind === 'unauthorized') return false;
      throw err;
    }
  }

  /**
   * Full metadata for one title. Pass what is already stored so finished
   * seasons are not downloaded again.
   */
  async getDetails(
    providerId: string,
    mediaType: MediaType,
    previous?: ProviderMetadata,
  ): Promise<ProviderMetadata> {
    const path = mediaType === 'movie' ? `/movie/${providerId}` : `/tv/${providerId}`;
    const url = this.authenticatedUrl(path, { append_to_response: 'watch/providers' });
    const item = await this.request<TmdbSearchItem>(url);
    let metadata: ProviderMetadata = {
      ...this.toMetadata(item, mediaType),
      ...this.servicesOf(item),
    };

    if (mediaType === 'movie' && item.belongs_to_collection?.id) {
      try {
        const col = await this.request<{ parts?: { id: number }[] }>(
          this.authenticatedUrl(`/collection/${item.belongs_to_collection.id}`, {}),
        );
        const idx = col.parts?.findIndex((part) => part.id === item.id);
        if (idx !== undefined && idx >= 0) metadata.collectionIndex = idx;
      } catch {
        // Watch order is optional — fall back to release date.
      }
    }
    if (mediaType === 'tv') {
      metadata = await this.withEpisodes(providerId, metadata, previous);
      if (isAnimeMetadata(metadata)) {
        const related = await this.relatedAnimeMovies(metadata);
        metadata.relatedTitles = related.length ? related : previous?.relatedTitles;
      }
    }
    return { ...metadata, metadataVersion: METADATA_VERSION };
  }

  /** Fetches the episode list (numbers, titles, air dates) for one TV season. */
  async getSeasonEpisodes(
    tvId: string,
    seasonNumber: number,
    signal?: AbortSignal,
  ): Promise<EpisodeInfo[]> {
    const url = this.authenticatedUrl(`/tv/${tvId}/season/${seasonNumber}`, {});
    return this.toEpisodes(await this.request<TmdbSeason>(url, signal), seasonNumber);
  }

  private toEpisodes(season: TmdbSeason, seasonNumber: number): EpisodeInfo[] {
    return (season.episodes ?? [])
      .filter((e) => typeof e.episode_number === 'number')
      .map((e) => ({
        seasonNumber: e.season_number ?? seasonNumber,
        episodeNumber: e.episode_number as number,
        name: e.name ?? `Episode ${e.episode_number}`,
        airDate: e.air_date ?? undefined,
        overview: e.overview,
        runtimeMinutes: e.runtime || undefined,
        stillUrl: e.still_path ? `${IMAGE_BASE}/w780${e.still_path}` : undefined,
      }));
  }
}
