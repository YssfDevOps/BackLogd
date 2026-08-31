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
}
