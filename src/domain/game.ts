import { appendActivity } from './activity';
import type {
  GamePlayState,
  LibraryItem,
  OwnershipState,
  PlayMode,
  ProviderMetadata,
  TrackingState,
} from './types';

export const GAME_PLAY_STATES: GamePlayState[] = [
  'wishlist',
  'backlog',
  'playing',
  'on-hold',
  'beaten',
  'completionist',
  'dropped',
];

export const GAME_PLAY_LABELS: Record<GamePlayState, string> = {
  wishlist: 'Want to buy',
  backlog: 'Backlog',
  playing: 'Playing now',
  'on-hold': 'On hold',
  beaten: 'Beaten',
  completionist: '100%',
  dropped: 'Dropped',
};

/** Play states that only apply once the game is in your library (owned). */
export const OWNED_PLAY_STATES: GamePlayState[] = GAME_PLAY_STATES.filter((s) => s !== 'wishlist');

export const OWNERSHIP_LABELS: Record<'owned' | 'not-owned', string> = {
  owned: 'Owned',
  'not-owned': 'Want to buy',
};

export const GAME_ADD_STATES = ['wishlist', 'backlog', 'playing'] as const;

export const GAME_ADD_LABELS: Record<(typeof GAME_ADD_STATES)[number], string> = {
  wishlist: 'Want to buy',
  backlog: 'I own this',
  playing: 'Playing now',
};

export const PLAY_MODE_LABELS: Record<PlayMode, string> = {
  unknown: 'Unknown',
  'single-player': 'Story / single-player',
  online: 'Online / live service',
  mixed: 'Story + online',
};

const PC_HINTS = ['pc', 'windows', 'macos', 'mac', 'linux'];

/** Prefer PC when the title has a PC/desktop platform (this user's default). */
export function preferredPlatform(platforms?: string[]): string {
  if (!platforms?.length) return 'PC';
  const pc = platforms.find((p) => PC_HINTS.some((h) => p.toLowerCase().includes(h)));
  return pc ?? 'PC';
}

/** Infer story vs online vs mixed from provider gameplay tags (and genres). */
export function inferPlayMode(tags: string[]): PlayMode {
  const n = tags.map((t) => t.toLowerCase());
  const single = n.some(
    (t) => t.includes('singleplayer') || t.includes('single-player') || t.includes('single player'),
  );
  const multi = n.some(
    (t) =>
      t.includes('multiplayer') ||
      t.includes('co-op') ||
      t.includes('coop') ||
      t.includes('online pvp') ||
      t.includes('mmo') ||
      t.includes('massively multiplayer') ||
      t.includes('live service'),
  );
  if (single && multi) return 'mixed';
  if (multi) return 'online';
  if (single) return 'single-player';
  return 'unknown';
}

/** Reconstruct a game play state for items saved before this field existed. */
export function deriveGamePlayState(item: LibraryItem): GamePlayState {
  const stored = item.game?.playState;
  if (stored) return stored;
  const owned = item.game?.ownershipState;
  switch (item.trackingState) {
    case 'active':
      return 'playing';
    case 'paused':
      return 'on-hold';
    case 'completed':
      return 'beaten';
    case 'dropped':
      return 'dropped';
    case 'planned':
    default:
      return owned === 'not-owned' ? 'wishlist' : 'backlog';
  }
}

export function playStateToTracking(state: GamePlayState): TrackingState {
  switch (state) {
    case 'playing':
      return 'active';
    case 'on-hold':
      return 'paused';
    case 'beaten':
    case 'completionist':
      return 'completed';
    case 'dropped':
      return 'dropped';
    case 'wishlist':
    case 'backlog':
    default:
      return 'planned';
  }
}

export function playStateToOwnership(state: GamePlayState): OwnershipState {
  return state === 'wishlist' ? 'not-owned' : 'owned';
}

/** Owned vs want-to-buy, independent of whether you are currently playing it. */
export function deriveOwnership(item: LibraryItem): 'owned' | 'not-owned' {
  if (deriveGamePlayState(item) === 'wishlist') return 'not-owned';
  if (item.game?.ownershipState === 'not-owned') return 'not-owned';
  return 'owned';
}

export function isOwned(item: LibraryItem): boolean {
  return deriveOwnership(item) === 'owned';
}

/** Move a game between “I own this” and “I want to buy it”. */
export function applyOwnership(
  item: LibraryItem,
  ownership: 'owned' | 'not-owned',
): Partial<LibraryItem> {
  if (ownership === 'not-owned') return applyGamePlayState(item, 'wishlist');
  if (deriveGamePlayState(item) === 'wishlist') return applyGamePlayState(item, 'backlog');
  const playState = deriveGamePlayState(item);
  return {
    game: {
      ...(item.game ?? { playMode: 'unknown' as PlayMode, ownershipState: 'owned' }),
      ownershipState: 'owned',
      playState,
    },
  };
}

/** Apply a game-specific status, keeping trackingState/ownership in sync. */
export function applyGamePlayState(
  item: LibraryItem,
  playState: GamePlayState,
): Partial<LibraryItem> {
  const now = new Date().toISOString();
  const trackingState = playStateToTracking(playState);
  const ownershipState = playStateToOwnership(playState);
  const game = {
    ...(item.game ?? {
      ownershipState,
      playMode: 'unknown' as PlayMode,
    }),
    playState,
    ownershipState,
  };
  const patch: Partial<LibraryItem> = { trackingState, game };
  if (playState === 'playing' || playState === 'on-hold') {
    patch.startedAt = item.startedAt ?? now;
  }
  if (playState === 'beaten' || playState === 'completionist') {
    patch.completedAt = item.completedAt ?? now;
    patch.startedAt = item.startedAt ?? now;
  }
  if (playState === 'wishlist' || playState === 'backlog') {
    patch.completedAt = undefined;
  }
  if (
    playState === 'playing' &&
    item.trackingState !== 'active' &&
    item.trackingState !== 'completed'
  ) {
    patch.activityLog = appendActivity(item, 'started', now);
  }
  if (
    (playState === 'beaten' || playState === 'completionist') &&
    item.trackingState !== 'completed'
  ) {
    patch.activityLog = appendActivity(item, 'completed', now);
  }
  return patch;
}

/** CSS tone reused by status pills. */
export function gamePlayStateTone(state: GamePlayState): TrackingState {
  return playStateToTracking(state);
}

/** Share of RAWG users who marked the game beaten, when counts exist. */
export function communityBeatenPercent(
  counts?: ProviderMetadata['communityStatusCounts'],
): number | undefined {
  if (!counts) return undefined;
  const total =
    (counts.yet ?? 0) +
    (counts.owned ?? 0) +
    (counts.beaten ?? 0) +
    (counts.toplay ?? 0) +
    (counts.dropped ?? 0) +
    (counts.playing ?? 0);
  if (total <= 0 || counts.beaten == null) return undefined;
  return Math.round((counts.beaten / total) * 100);
}
