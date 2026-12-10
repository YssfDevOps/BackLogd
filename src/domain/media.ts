import { createLocalId } from '../utils/id';
import { todayIsoDate } from '../utils/time';
import type {
  LibraryItem,
  MediaType,
  ProviderMetadata,
  ProviderSource,
  TrackingState,
} from './types';

export interface NewItemInput {
  mediaType: MediaType;
  provider?: ProviderSource;
  providerId?: string;
  metadata: ProviderMetadata;
  trackingState?: TrackingState;
}

/** Builds a fully-formed LibraryItem with sensible defaults for a new entry. */
export function buildLibraryItem(input: NewItemInput): LibraryItem {
  const now = new Date().toISOString();
  return {
    // The same title gets the same id on every device, so syncing recognises it.
    localId:
      input.provider === 'tmdb' && input.providerId
        ? `tmdb-${input.mediaType}-${input.providerId}`
        : createLocalId(),
    mediaType: input.mediaType,
    provider: input.provider ?? 'manual',
    providerId: input.providerId,
    metadata: input.metadata,
    trackingState: input.trackingState ?? 'planned',
    favorite: false,
    tags: [],
    addedAt: now,
    lastActivityAt: now,
    activityLog: [{ at: now, kind: 'added' }],
    // Search results are partial; only a details call counts as a refresh.
    lastProviderRefreshAt: input.metadata.metadataVersion ? now : undefined,
  };
}

/**
 * Folds refreshed provider metadata over the old one. Arrays and images that
 * TMDB momentarily returns empty keep their previous value.
 */
export function mergeMetadata(old: ProviderMetadata, fresh: ProviderMetadata): ProviderMetadata {
  return {
    ...old,
    ...fresh,
    genres: fresh.genres.length ? fresh.genres : old.genres,
    overview: fresh.overview || old.overview,
    posterUrl: fresh.posterUrl ?? old.posterUrl,
    backdropUrl: fresh.backdropUrl ?? old.backdropUrl,
  };
}

function fold(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
}

/** True when the search query matches the title or original title. */
export function matchesLibraryQuery(item: LibraryItem, query: string): boolean {
  const q = fold(query.trim());
  if (!q) return true;
  return (
    fold(item.metadata.title).includes(q) || fold(item.metadata.originalTitle ?? '').includes(q)
  );
}

/** Not out yet, judged by the date today rather than by when it was last refreshed. */
export function isUpcoming(
  metadata: Pick<ProviderMetadata, 'releaseDate' | 'releaseState' | 'metadataVersion'>,
  today = todayIsoDate(),
): boolean {
  if (metadata.releaseDate) return metadata.releaseDate > today;
  // TMDB knows the title but has no date: it is announced, not released.
  return metadata.releaseState === 'upcoming' || Boolean(metadata.metadataVersion);
}
