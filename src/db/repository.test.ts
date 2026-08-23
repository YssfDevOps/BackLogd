import { beforeEach, describe, expect, it } from 'vitest';
import { BackLogdDatabase } from './database';
import { LibraryRepository } from './repository';
import { buildLibraryItem } from '../domain/media';
import type { ProviderMetadata } from '../domain/types';

const meta = (title: string): ProviderMetadata => ({
  title,
  genres: [],
  releaseState: 'released',
});

describe('LibraryRepository (IndexedDB persistence)', () => {
  let repo: LibraryRepository;
  let dbName: string;

  beforeEach(async () => {
    dbName = `test-${Math.random().toString(36).slice(2)}`;
    const database = new BackLogdDatabase(dbName);
    repo = new LibraryRepository(database);
    await repo.clearAll();
  });

  it('adds and reads back an item (survives a fresh connection)', async () => {
    const item = buildLibraryItem({ mediaType: 'movie', metadata: meta('Persisted') });
    await repo.add(item);

    // Re-open the same named database to prove data is actually persisted.
    const reopened = new LibraryRepository(new BackLogdDatabase(dbName));
    const all = await reopened.all();
    expect(all).toHaveLength(1);
    expect(all[0].metadata.title).toBe('Persisted');
  });

  it('filters items by media type', async () => {
    await repo.add(buildLibraryItem({ mediaType: 'tv', metadata: meta('Show') }));
    await repo.add(buildLibraryItem({ mediaType: 'game', metadata: meta('Game') }));
    expect(await repo.byType('tv')).toHaveLength(1);
    expect(await repo.byType('game')).toHaveLength(1);
    expect(await repo.byType('movie')).toHaveLength(0);
  });

  it('updates user data and refreshes lastActivityAt', async () => {
    const item = buildLibraryItem({ mediaType: 'movie', metadata: meta('Edit me') });
    await repo.add(item);
    await new Promise((r) => setTimeout(r, 5));
    await repo.update(item.localId, { personalRating: 8, notes: 'great' });
    const updated = await repo.get(item.localId);
    expect(updated?.personalRating).toBe(8);
    expect(updated?.notes).toBe('great');
    expect(updated?.lastActivityAt).not.toBe(item.lastActivityAt);
  });

  it('removes items', async () => {
    const item = buildLibraryItem({ mediaType: 'movie', metadata: meta('Delete me') });
    await repo.add(item);
    await repo.remove(item.localId);
    expect(await repo.get(item.localId)).toBeUndefined();
  });

  it('detects duplicates by provider id', async () => {
    await repo.add(
      buildLibraryItem({
        mediaType: 'movie',
        provider: 'tmdb',
        providerId: '603',
        metadata: meta('The Matrix'),
      }),
    );
    const dup = await repo.findByProvider('tmdb', '603', 'movie');
    expect(dup?.metadata.title).toBe('The Matrix');
    expect(await repo.findByProvider('tmdb', '999', 'movie')).toBeUndefined();
  });

  it('persists and reads settings', async () => {
    await repo.saveSettings({ id: 'app', theme: 'dark', refreshTtlHours: 12, tmdbApiKey: 'k' });
    const settings = await repo.getSettings();
    expect(settings.refreshTtlHours).toBe(12);
    expect(settings.tmdbApiKey).toBe('k');
  });
});
