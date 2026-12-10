import type { MediaType, ProviderMetadata } from '../domain/types';

/** A normalized search result, independent of any raw provider response shape. */
export interface ProviderSearchResult {
  providerId: string;
  provider: 'tmdb';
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
  runtimeMinutes?: number;
}

/** A movie saga in order, whether or not its parts are in the library. */
export interface SagaInfo {
  name: string;
  backdropUrl?: string;
  parts: ProviderSearchResult[];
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
