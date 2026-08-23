import { describe, expect, it } from 'vitest';
import { buildLibraryItem, matchesLibraryQuery, mergeProviderMetadata } from './media';
import type { LibraryItem, ProviderMetadata } from './types';

const baseMeta: ProviderMetadata = {
  title: 'Test Title',
  genres: ['Drama'],
  releaseState: 'released',
};

describe('buildLibraryItem', () => {
  it('creates a manual item with defaults', () => {
    const item = buildLibraryItem({ mediaType: 'movie', metadata: baseMeta });
    expect(item.localId).toBeTruthy();
    expect(item.provider).toBe('manual');
    expect(item.trackingState).toBe('planned');
    expect(item.favorite).toBe(false);
    expect(item.tags).toEqual([]);
    expect(item.addedAt).toBe(item.lastActivityAt);
    expect(item.lastProviderRefreshAt).toBeUndefined();
    expect(item.game).toBeUndefined();
  });

  it('records a provider refresh timestamp for non-manual items', () => {
    const item = buildLibraryItem({
      mediaType: 'tv',
      provider: 'tmdb',
      providerId: '42',
      metadata: baseMeta,
    });
    expect(item.provider).toBe('tmdb');
    expect(item.providerId).toBe('42');
    expect(item.lastProviderRefreshAt).toBeTruthy();
  });

  it('adds default game data for games', () => {
    const item = buildLibraryItem({ mediaType: 'game', metadata: baseMeta });
    expect(item.game).toEqual({
      ownershipState: 'owned',
      playMode: 'unknown',
      playState: 'backlog',
      platform: 'PC',
      hoursPlayed: undefined,
      manualExpectedHours: undefined,
      lengthEstimate: undefined,
    });
  });

  it('uses suggested play mode, preferred PC platform, and an explicit play state', () => {
    const item = buildLibraryItem({
      mediaType: 'game',
      playState: 'wishlist',
      metadata: {
        ...baseMeta,
        platforms: ['PlayStation 5', 'PC', 'Xbox Series S/X'],
        suggestedPlayMode: 'mixed',
      },
    });
    expect(item.game?.playState).toBe('wishlist');
    expect(item.game?.ownershipState).toBe('not-owned');
    expect(item.game?.platform).toBe('PC');
    expect(item.game?.playMode).toBe('mixed');
    expect(item.trackingState).toBe('planned');
  });
});

describe('mergeProviderMetadata', () => {
  it('updates provider metadata without touching user-owned data', () => {
    const item: LibraryItem = buildLibraryItem({
      mediaType: 'game',
      provider: 'rawg',
      providerId: '7',
      metadata: baseMeta,
    });
    // Simulate user-owned edits.
    item.personalRating = 9;
    item.notes = 'Loved it';
    item.trackingState = 'completed';
    item.game!.manualExpectedHours = 40;

    const fresh: ProviderMetadata = {
      title: 'Updated Title',
      overview: 'New overview',
      genres: ['Action', 'Adventure'],
      releaseState: 'released',
    };
    const merged = mergeProviderMetadata(item, fresh);

    expect(merged.metadata.title).toBe('Updated Title');
    expect(merged.metadata.overview).toBe('New overview');
    // User data must survive the refresh.
    expect(merged.personalRating).toBe(9);
    expect(merged.notes).toBe('Loved it');
    expect(merged.trackingState).toBe('completed');
    expect(merged.game!.manualExpectedHours).toBe(40);
    expect(merged.lastProviderRefreshAt).toBeTruthy();
    expect(Number.isNaN(new Date(merged.lastProviderRefreshAt!).getTime())).toBe(false);
  });
});

describe('matchesLibraryQuery', () => {
  const item = buildLibraryItem({
    mediaType: 'tv',
    metadata: {
      title: 'Jujutsu Kaisen',
      originalTitle: '呪術廻戦',
      genres: ['Animation'],
      releaseState: 'released',
    },
  });
  item.tags = ['anime'];

  it('matches English title, original title, and tags', () => {
    expect(matchesLibraryQuery(item, 'kaisen')).toBe(true);
    expect(matchesLibraryQuery(item, '呪術')).toBe(true);
    expect(matchesLibraryQuery(item, 'ANIME')).toBe(true);
  });

  it('rejects unrelated queries and accepts an empty query', () => {
    expect(matchesLibraryQuery(item, 'severance')).toBe(false);
    expect(matchesLibraryQuery(item, '   ')).toBe(true);
  });
});
