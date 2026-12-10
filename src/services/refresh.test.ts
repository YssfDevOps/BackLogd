import { beforeEach, describe, expect, it, vi } from 'vitest';
import { detectChanges, refreshLibrary } from './refresh';
import { BackLogdDatabase } from '../db/database';
import { LibraryRepository } from '../db/repository';
import { buildLibraryItem } from '../domain/media';
import { METADATA_VERSION, type LibraryItem, type ProviderMetadata } from '../domain/types';

function meta(overrides: Partial<ProviderMetadata> = {}): ProviderMetadata {
  return { title: 'Title', genres: [], releaseState: 'upcoming', ...overrides };
}

function fakeTmdb(getDetails: (id: string) => Promise<ProviderMetadata>) {
  return { getDetails: (id: string) => getDetails(id) };
}

describe('detectChanges', () => {
  const item = buildLibraryItem({
    mediaType: 'tv',
    provider: 'tmdb',
    providerId: '1',
    metadata: meta({ releaseState: 'upcoming', totalSeasons: 1, totalEpisodes: 8 }),
  });

  it('flags an upcoming → released transition', () => {
    const events = detectChanges(
      item,
      meta({ releaseState: 'released', totalSeasons: 1, totalEpisodes: 8 }),
    );
    expect(events.map((e) => e.kind)).toContain('released');
  });

  it('flags new seasons but not every new episode', () => {
    const events = detectChanges(
      item,
      meta({ releaseState: 'upcoming', totalSeasons: 2, totalEpisodes: 16 }),
    );
    expect(events.map((e) => e.kind)).toEqual(['new-season']);
  });

  it('produces no events when nothing meaningful changed', () => {
    expect(
      detectChanges(item, meta({ releaseState: 'upcoming', totalSeasons: 1, totalEpisodes: 8 })),
    ).toEqual([]);
  });
});

describe('refreshLibrary', () => {
  let repo: LibraryRepository;

  beforeEach(async () => {
    repo = new LibraryRepository(new BackLogdDatabase(`t-${Math.random().toString(36).slice(2)}`));
    await repo.clearAll();
  });

  async function seedUpcomingTv(): Promise<LibraryItem> {
    const item = buildLibraryItem({
      mediaType: 'tv',
      provider: 'tmdb',
      providerId: '99',
      metadata: meta({ title: 'My Show', releaseState: 'upcoming', totalSeasons: 1 }),
    });
    item.personalRating = 8;
    item.notes = 'keep me';
    item.lastProviderRefreshAt = new Date(Date.now() - 48 * 3600 * 1000).toISOString(); // stale
    await repo.add(item);
    return item;
  }

  it('refreshes stale items, preserves user data, and records update events', async () => {
    await seedUpcomingTv();
    // A manual item must never be refreshed.
    await repo.add(buildLibraryItem({ mediaType: 'movie', metadata: meta({ title: 'Manual' }) }));

    const tmdb = fakeTmdb(async () =>
      meta({ title: 'My Show', releaseState: 'released', totalSeasons: 2, genres: ['Drama'] }),
    );

    const result = await refreshLibrary(repo, tmdb, { ttlHours: 24 });

    expect(result.attempted).toBe(1); // only the stale provider-backed item
    expect(result.refreshed).toBe(1);
    expect(result.errors).toBe(0);
    expect(result.events.some((e) => e.kind === 'released')).toBe(true);

    const stored = (await repo.all()).find((i) => i.providerId === '99')!;
    expect(stored.metadata.releaseState).toBe('released');
    expect(stored.metadata.genres).toEqual(['Drama']);
    // User-owned data survives the refresh.
    expect(stored.personalRating).toBe(8);
    expect(stored.notes).toBe('keep me');

    const persistedEvents = await repo.recentUpdates();
    expect(persistedEvents.length).toBeGreaterThan(0);
  });

  it('skips items that are still within the TTL when not forced', async () => {
    const fresh = buildLibraryItem({
      mediaType: 'movie',
      provider: 'tmdb',
      providerId: '5',
      metadata: meta({ releaseState: 'released', metadataVersion: METADATA_VERSION }),
    });
    fresh.lastProviderRefreshAt = new Date().toISOString();
    await repo.add(fresh);

    const getDetails = vi.fn(async () => meta());
    const result = await refreshLibrary(repo, fakeTmdb(getDetails), { ttlHours: 24 });

    expect(result.attempted).toBe(0);
    expect(getDetails).not.toHaveBeenCalled();
  });

  it('refreshes recent items once when they lack the newer details', async () => {
    const old = buildLibraryItem({
      mediaType: 'movie',
      provider: 'tmdb',
      providerId: '5',
      metadata: meta({ releaseState: 'released' }),
    });
    old.lastProviderRefreshAt = new Date().toISOString();
    await repo.add(old);
    const tmdb = fakeTmdb(async () => meta({ metadataVersion: METADATA_VERSION }));
    expect((await refreshLibrary(repo, tmdb, { ttlHours: 24 })).attempted).toBe(1);
    expect((await refreshLibrary(repo, tmdb, { ttlHours: 24 })).attempted).toBe(0);
  });

  it('isolates provider failures (offline / rate-limited) without throwing', async () => {
    await seedUpcomingTv();
    const tmdb = fakeTmdb(async () => {
      throw new Error('network down');
    });

    const result = await refreshLibrary(repo, tmdb, { ttlHours: 24, force: true });
    expect(result.attempted).toBe(1);
    expect(result.refreshed).toBe(0);
    expect(result.errors).toBe(1);

    // The item is untouched and still present.
    const stored = (await repo.all()).find((i) => i.providerId === '99')!;
    expect(stored.metadata.releaseState).toBe('upcoming');
  });
});
