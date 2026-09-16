import type { GameLengthEstimate, MediaType, ProviderMetadata } from '../domain/types';

/** A normalized search result, independent of any raw provider response shape. */
export interface ProviderSearchResult {
  providerId: string;
  provider: 'tmdb' | 'rawg';
  mediaType: MediaType;
  metadata: ProviderMetadata;
}

/** A single TV episode's provider metadata. */
export interface EpisodeInfo {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  airDate?: string;
  overview?: string;
  stillUrl?: string;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly kind: 'no-key' | 'rate-limit' | 'network' | 'unauthorized' | 'unknown',
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

/** Metadata provider for a media type (e.g. TMDB for TV/movies, RAWG for games). */
export interface MetadataProvider {
  readonly name: string;
  readonly supports: MediaType[];
  isConfigured(): boolean;
  search(
    query: string,
    mediaType: MediaType,
    signal?: AbortSignal,
  ): Promise<ProviderSearchResult[]>;
  getDetails(providerId: string, mediaType: MediaType): Promise<ProviderMetadata>;
}

/**
 * Completion-time provider for games. Kept separate from the metadata provider
 * so RAWG can remain the game-metadata source while another provider (e.g.
 * IGDB via a user-owned proxy) supplies length estimates.
 */
export interface GameLengthProvider {
  readonly name: string;
  isConfigured(): boolean;
  getEstimate(title: string, signal?: AbortSignal): Promise<GameLengthEstimate | null>;
}
