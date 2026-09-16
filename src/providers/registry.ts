import type { AppSettings, MediaType } from '../domain/types';
import { IgdbProxyGameLengthProvider } from './gameLength';
import { RawgProvider } from './rawg';
import { TmdbProvider } from './tmdb';
import type { GameLengthProvider, MetadataProvider, ProviderSearchResult } from './types';

/**
 * Builds the active set of providers from the user's local settings. Rebuilding
 * on settings change keeps credentials out of module-level state.
 */
export class ProviderRegistry {
  readonly tmdb: TmdbProvider;
  readonly rawg: RawgProvider;
  readonly gameLength: GameLengthProvider;

  constructor(
    settings: Pick<
      AppSettings,
      'tmdbApiKey' | 'rawgApiKey' | 'gameLengthProxyUrl' | 'watchProviderRegion'
    >,
  ) {
    this.tmdb = new TmdbProvider(settings.tmdbApiKey, settings.watchProviderRegion);
    this.rawg = new RawgProvider(settings.rawgApiKey);
    this.gameLength = new IgdbProxyGameLengthProvider(settings.gameLengthProxyUrl);
  }

  providerFor(mediaType: MediaType): MetadataProvider {
    return mediaType === 'game' ? this.rawg : this.tmdb;
  }

  async search(
    query: string,
    mediaType: MediaType,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult[]> {
    return this.providerFor(mediaType).search(query, mediaType, signal);
  }

  /** Search TV, movies, and games in parallel when those providers are configured. */
  async searchAll(query: string, signal?: AbortSignal): Promise<ProviderSearchResult[]> {
    const tasks: Promise<ProviderSearchResult[]>[] = [];
    if (this.tmdb.isConfigured()) {
      tasks.push(this.tmdb.search(query, 'tv', signal));
      tasks.push(this.tmdb.search(query, 'movie', signal));
    }
    if (this.rawg.isConfigured()) {
      tasks.push(this.rawg.search(query, 'game', signal));
    }
    const settled = await Promise.allSettled(tasks);
    const lists = settled
      .filter(
        (result): result is PromiseFulfilledResult<ProviderSearchResult[]> =>
          result.status === 'fulfilled',
      )
      .map((result) => result.value);
    const mixed: ProviderSearchResult[] = [];
    const longest = Math.max(0, ...lists.map((list) => list.length));
    for (let i = 0; i < longest; i++) {
      for (const list of lists) {
        if (list[i]) mixed.push(list[i]);
      }
    }
    return mixed;
  }

  isAnySearchConfigured(): boolean {
    return this.tmdb.isConfigured() || this.rawg.isConfigured();
  }
}
