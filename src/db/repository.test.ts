import { beforeEach, describe, expect, it } from 'vitest';
import { BackLogdDatabase } from './database';
import { LibraryRepository } from './repository';
import { buildLibraryItem } from '../domain/media';
import type { ProviderMetadata, UpdateEvent } from '../domain/types';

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

  it('leaves games from older versions stored but out of the library', async () => {
    const show = buildLibraryItem({ mediaType: 'tv', metadata: meta('Show') });
    await repo.add(show);
    await repo.add({ ...show, localId: 'g', mediaType: 'game' as never });
    expect((await repo.all()).map((i) => i.localId)).toEqual([show.localId]);
    expect(await repo.get('g')).toBeDefined();
  });

  it('replaces the library as a whole and puts single titles back', async () => {
    const a = buildLibraryItem({ mediaType: 'movie', metadata: meta('A') });
    const b = buildLibraryItem({ mediaType: 'movie', metadata: meta('B') });
    await repo.add(a);
    await repo.replaceAll([b]);
    expect(await repo.all()).toEqual([b]);
    await repo.restore(a);
    expect(await repo.get(a.localId)).toEqual(a);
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

  it('prunes stored updates to the newest 24 and can clear them', async () => {
    const events: UpdateEvent[] = Array.from({ length: 30 }, (_, i) => ({
      id: `u-${i}`,
      localId: 'item-1',
      mediaType: 'tv',
      title: 'Show',
      kind: 'new-episode',
      message: `Episode ${i}`,
      createdAt: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
      seen: false,
    }));
    await repo.addUpdates(events);
    const kept = await repo.recentUpdates(100);
    expect(kept).toHaveLength(24);
    expect(kept[0].id).toBe('u-29');
    expect(kept.at(-1)?.id).toBe('u-6');

    await repo.clearUpdates();
    expect(await repo.recentUpdates()).toHaveLength(0);
  });

  it('persists and reads settings', async () => {
    await repo.saveSettings({ id: 'app', theme: 'light', tmdbApiKey: 'k' });
    const settings = await repo.getSettings();
    expect(settings.theme).toBe('light');
    expect(settings.tmdbApiKey).toBe('k');
  });
});
