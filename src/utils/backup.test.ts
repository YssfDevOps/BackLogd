import { describe, expect, it } from 'vitest';
import { applyImport, buildBackup, parseBackup, validateBackup } from './backup';
import { buildLibraryItem } from '../domain/media';
import type { AppSettings } from '../domain/types';

const item = (title: string) =>
  buildLibraryItem({
    mediaType: 'movie',
    metadata: { title, genres: [], releaseState: 'released' },
  });

const settings: AppSettings = {
  id: 'app',
  theme: 'dark',
  tmdbApiKey: 'super-secret',
};

describe('backup export', () => {
  it('never includes secret API keys in the export', () => {
    const backup = buildBackup([item('A')], settings);
    const serialized = JSON.stringify(backup);
    expect(serialized).not.toContain('super-secret');
    expect(backup.settings).toEqual({ theme: 'dark' });
    expect(backup.app).toBe('backlogd');
    expect(backup.items).toHaveLength(1);
  });
});

describe('backup validation', () => {
  it('accepts a well-formed backup', () => {
    const backup = buildBackup([item('A')]);
    const result = validateBackup(backup);
    expect(result.ok).toBe(true);
  });

  it('rejects non-backup files', () => {
    expect(validateBackup({ foo: 'bar' }).ok).toBe(false);
    expect(validateBackup(null).ok).toBe(false);
    expect(parseBackup('not json').ok).toBe(false);
  });

  it('rejects backups from a newer schema version', () => {
    const result = validateBackup({
      app: 'backlogd',
      schemaVersion: 999,
      exportedAt: '',
      items: [],
    });
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/newer app version/);
  });

  it('opens copies that still contain games, without the games', () => {
    const copy = buildBackup([item('A'), { ...item('G'), mediaType: 'game' as never }]);
    expect(validateBackup(copy).data?.items.map((i) => i.metadata.title)).toEqual(['A']);
  });

  it('rejects malformed items', () => {
    const result = validateBackup({
      app: 'backlogd',
      schemaVersion: 1,
      exportedAt: '',
      items: [{ notAnId: true }],
    });
    expect(result.ok).toBe(false);
  });
});

describe('applyImport', () => {
  const a = item('A');
  const b = item('B');

  it('replaces the whole set in replace mode', () => {
    expect(applyImport([a], [b], 'replace')).toEqual([b]);
  });

  it('merges without duplicating existing ids', () => {
    const merged = applyImport([a], [a, b], 'merge');
    expect(merged).toHaveLength(2);
    expect(merged.map((i) => i.localId).sort()).toEqual([a.localId, b.localId].sort());
  });

  it('does not add a TMDB title twice when the copy comes from another browser', () => {
    const here = { ...item('A'), provider: 'tmdb' as const, providerId: '7' };
    const there = { ...item('A'), provider: 'tmdb' as const, providerId: '7' };
    expect(applyImport([here], [there], 'merge')).toEqual([here]);
  });
});
