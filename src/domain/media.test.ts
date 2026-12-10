import { describe, expect, it } from 'vitest';
import { buildLibraryItem, isUpcoming, matchesLibraryQuery, mergeMetadata } from './media';
import type { ProviderMetadata } from './types';

const meta = (changes: Partial<ProviderMetadata> = {}): ProviderMetadata => ({
  title: 'Amélie',
  originalTitle: 'Le Fabuleux Destin d’Amélie Poulain',
  genres: ['Comedy'],
  releaseState: 'released',
  ...changes,
});

describe('buildLibraryItem', () => {
  it('starts as a planned, manual entry', () => {
    const item = buildLibraryItem({ mediaType: 'movie', metadata: meta() });
    expect(item).toMatchObject({ trackingState: 'planned', provider: 'manual', tags: [] });
    expect(item.lastProviderRefreshAt).toBeUndefined();
  });

  it('only counts as refreshed when it carries full details', () => {
    const item = buildLibraryItem({
      mediaType: 'movie',
      provider: 'tmdb',
      providerId: '1',
      metadata: meta({ metadataVersion: 2 }),
    });
    expect(item.lastProviderRefreshAt).toBeTruthy();
  });
});

describe('mergeMetadata', () => {
  it('takes fresh values but never loses artwork or genres to an empty answer', () => {
    const merged = mergeMetadata(
      meta({ posterUrl: 'p', totalSeasons: 1 }),
      meta({ genres: [], posterUrl: undefined, totalSeasons: 2 }),
    );
    expect(merged).toMatchObject({ posterUrl: 'p', genres: ['Comedy'], totalSeasons: 2 });
  });
});

describe('matchesLibraryQuery', () => {
  it('ignores case and accents, and knows the original title', () => {
    const item = buildLibraryItem({ mediaType: 'movie', metadata: meta() });
    expect(matchesLibraryQuery(item, 'amelie')).toBe(true);
    expect(matchesLibraryQuery(item, 'fabuleux')).toBe(true);
    expect(matchesLibraryQuery(item, 'matrix')).toBe(false);
  });
});

describe('isUpcoming', () => {
  it('goes by the date, even if the stored state is old', () => {
    const stale = meta({ releaseState: 'upcoming', releaseDate: '2026-01-01' });
    expect(isUpcoming(stale, '2026-01-01')).toBe(false);
    expect(isUpcoming(stale, '2025-12-31')).toBe(true);
  });

  it('treats an undated TMDB title as announced, and an undated custom one as out', () => {
    expect(isUpcoming(meta({ releaseState: 'unknown', metadataVersion: 2 }))).toBe(true);
    expect(isUpcoming(meta({ releaseState: 'unknown' }))).toBe(false);
  });
});
