import { describe, expect, it } from 'vitest';
import {
  applyGamePlayState,
  applyOwnership,
  communityBeatenPercent,
  deriveGamePlayState,
  deriveOwnership,
  inferPlayMode,
  isOwned,
  preferredPlatform,
} from './game';
import { buildLibraryItem } from './media';

describe('preferredPlatform', () => {
  it('picks a PC-like platform when listed, otherwise defaults to PC', () => {
    expect(preferredPlatform(['PlayStation 5', 'PC', 'Xbox Series S/X'])).toBe('PC');
    expect(preferredPlatform(['PlayStation 5'])).toBe('PC');
    expect(preferredPlatform(undefined)).toBe('PC');
  });
});

describe('inferPlayMode', () => {
  it('detects single-player, online, and mixed from tags', () => {
    expect(inferPlayMode(['Singleplayer'])).toBe('single-player');
    expect(inferPlayMode(['Multiplayer', 'Online Co-Op'])).toBe('online');
    expect(inferPlayMode(['Singleplayer', 'Multiplayer'])).toBe('mixed');
    expect(inferPlayMode(['Atmospheric'])).toBe('unknown');
  });
});

describe('deriveGamePlayState / applyGamePlayState', () => {
  it('treats old planned+owned items as backlog', () => {
    const item = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'Hades', genres: [], releaseState: 'released' },
    });
    expect(deriveGamePlayState(item)).toBe('backlog');
  });

  it('treats not-owned planned items as wishlist', () => {
    const item = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'Wish', genres: [], releaseState: 'released' },
      game: { ownershipState: 'not-owned' },
    });
    expect(deriveGamePlayState(item)).toBe('wishlist');
  });

  it('syncs tracking and ownership when the play state changes', () => {
    const item = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'Celeste', genres: [], releaseState: 'released' },
    });
    const playing = applyGamePlayState(item, 'playing');
    expect(playing.trackingState).toBe('active');
    expect(playing.game?.playState).toBe('playing');
    expect(playing.game?.ownershipState).toBe('owned');
    expect(playing.startedAt).toBeTruthy();
    expect(playing.activityLog?.some((e) => e.kind === 'started')).toBe(true);

    const inProgress = { ...item, ...playing, game: playing.game! };
    const beaten = applyGamePlayState(inProgress, 'beaten');
    expect(beaten.trackingState).toBe('completed');
    expect(beaten.activityLog?.some((e) => e.kind === 'completed')).toBe(true);

    const alreadyBeaten = applyGamePlayState(
      { ...inProgress, ...beaten, game: beaten.game!, trackingState: 'completed' },
      'completionist',
    );
    expect(alreadyBeaten.activityLog).toBeUndefined();

    const wish = applyGamePlayState(item, 'wishlist');
    expect(wish.trackingState).toBe('planned');
    expect(wish.game?.ownershipState).toBe('not-owned');
    expect(wish.completedAt).toBeUndefined();
  });

  it('moves a title between owned and want-to-buy', () => {
    const item = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'Hades', genres: [], releaseState: 'released' },
    });
    expect(deriveOwnership(item)).toBe('owned');
    expect(isOwned(item)).toBe(true);

    const want = applyOwnership(item, 'not-owned');
    expect(want.game?.playState).toBe('wishlist');
    expect(want.game?.ownershipState).toBe('not-owned');
    expect(deriveOwnership({ ...item, ...want, game: want.game })).toBe('not-owned');

    const ownedAgain = applyOwnership({ ...item, ...want, game: want.game }, 'owned');
    expect(ownedAgain.game?.playState).toBe('backlog');
    expect(ownedAgain.game?.ownershipState).toBe('owned');
  });
});

describe('communityBeatenPercent', () => {
  it('returns the share of RAWG users who beat the game', () => {
    expect(communityBeatenPercent({ beaten: 25, owned: 50, playing: 15, dropped: 10 })).toBe(25);
    expect(communityBeatenPercent(undefined)).toBeUndefined();
    expect(communityBeatenPercent({})).toBeUndefined();
  });
});
