import { createLocalId } from '../utils/id';
import type {
  GameData,
  GamePlayState,
  LibraryItem,
  MediaType,
  ProviderMetadata,
  ProviderSource,
  TrackingState,
} from './types';
import { preferredPlatform, playStateToOwnership, playStateToTracking } from './game';

export const MEDIA_LABELS: Record<MediaType, string> = {
  tv: 'TV Shows',
  movie: 'Movies',
  game: 'Games',
};

export const TRACKING_LABELS: Record<TrackingState, string> = {
  planned: 'Planned',
  active: 'In progress',
  paused: 'Paused',
  completed: 'Completed',
  dropped: 'Dropped',
};

export const TRACKING_STATES: TrackingState[] = [
  'planned',
  'active',
  'paused',
  'completed',
  'dropped',
];

export interface NewItemInput {
  mediaType: MediaType;
  provider?: ProviderSource;
  providerId?: string;
  metadata: ProviderMetadata;
  trackingState?: TrackingState;
  game?: Partial<GameData>;
  playState?: GamePlayState;
}

/** Builds a fully-formed LibraryItem with sensible defaults for a new entry. */
export function buildLibraryItem(input: NewItemInput): LibraryItem {
  const now = new Date().toISOString();
  const playState =
    input.mediaType === 'game' ? (input.playState ?? input.game?.playState) : undefined;
  const trackingState =
    playState !== undefined ? playStateToTracking(playState) : (input.trackingState ?? 'planned');

  const item: LibraryItem = {
    localId: createLocalId(),
    mediaType: input.mediaType,
    provider: input.provider ?? 'manual',
    providerId: input.providerId,
    metadata: input.metadata,
    trackingState,
    favorite: false,
    tags: [],
    addedAt: now,
    lastActivityAt: now,
    activityLog: [{ at: now, kind: 'added' }],
    lastProviderRefreshAt: input.provider && input.provider !== 'manual' ? now : undefined,
  };

  if (input.mediaType === 'game') {
    const resolvedPlay =
      input.playState ??
      input.game?.playState ??
      (input.game?.ownershipState === 'not-owned'
        ? 'wishlist'
        : input.trackingState === 'active'
          ? 'playing'
          : input.trackingState === 'paused'
            ? 'on-hold'
            : input.trackingState === 'completed'
              ? 'beaten'
              : input.trackingState === 'dropped'
                ? 'dropped'
                : 'backlog');
    item.trackingState = playStateToTracking(resolvedPlay);
    item.game = {
      ownershipState: input.game?.ownershipState ?? playStateToOwnership(resolvedPlay),
      playMode: input.game?.playMode ?? input.metadata.suggestedPlayMode ?? 'unknown',
      playState: resolvedPlay,
      platform: input.game?.platform ?? preferredPlatform(input.metadata.platforms),
      hoursPlayed: input.game?.hoursPlayed,
      manualExpectedHours: input.game?.manualExpectedHours,
      lengthEstimate: input.game?.lengthEstimate,
    };
  }

  return item;
}

/**
 * Merges refreshed provider metadata into an item WITHOUT touching any
 * user-owned data (progress, notes, rating, status, tags, manual overrides).
 */
export function mergeProviderMetadata(item: LibraryItem, fresh: ProviderMetadata): LibraryItem {
  return {
    ...item,
    metadata: { ...item.metadata, ...fresh },
    lastProviderRefreshAt: new Date().toISOString(),
  };
}

/** True when the library search query matches title, original title, or tags. */
export function matchesLibraryQuery(item: LibraryItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    item.metadata.title.toLowerCase().includes(q) ||
    (item.metadata.originalTitle?.toLowerCase().includes(q) ?? false) ||
    item.tags.some((t) => t.toLowerCase().includes(q))
  );
}
