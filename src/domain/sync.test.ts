import { describe, expect, it } from 'vitest';
import { mergeMarks, type Marks } from './marks';
import { baseOf, itemFingerprint, mergeLibraries } from './sync';
import type { LibraryItem } from './types';

const make = (id: string, changes: Partial<LibraryItem> = {}): LibraryItem => ({
  localId: id,
  mediaType: 'tv',
  provider: 'tmdb',
  providerId: id,
  metadata: { title: id, genres: [], releaseState: 'released' },
  trackingState: 'active',
  favorite: false,
  tags: [],
  addedAt: '2026-01-01T00:00:00Z',
  lastActivityAt: '2026-01-01T00:00:00Z',
  ...changes,
});
const at = (episodeNumber: number, day: string) => ({
  progress: { seasonNumber: 1, episodeNumber },
  lastActivityAt: `2026-02-${day}T00:00:00Z`,
});
const ids = (items: LibraryItem[]) => items.map((i) => i.localId).sort();

describe('mergeLibraries', () => {
  const old = [make('a'), make('b'), make('c')];
  const base = baseOf(old);

  it('takes each change from the side that made it', () => {
    const merged = mergeLibraries(
      [make('a', at(3, '01')), old[1], old[2]],
      [old[0], make('b', at(5, '02')), old[2]],
      base,
    );
    expect(merged.map((i) => i.progress?.episodeNumber)).toEqual([3, 5, undefined]);
  });

  it('sends an undo, even though it looks older', () => {
    const ahead = [make('a', at(3, '01')), old[1], old[2]];
    const [a] = mergeLibraries(old, ahead, baseOf(ahead));
    expect(a.progress).toBeUndefined();
  });

  it('keeps the latest change when both sides changed, and both histories', () => {
    const log = (day: string) => [{ at: `2026-02-${day}`, kind: 'watched' as const }];
    const [a] = mergeLibraries(
      [make('a', { ...at(3, '01'), activityLog: log('01') }), old[1], old[2]],
      [make('a', { ...at(2, '05'), activityLog: log('05') }), old[1], old[2]],
      base,
    );
    expect(a.progress?.episodeNumber).toBe(2);
    expect(a.activityLog).toHaveLength(2);
  });

  it('tells deleted from added on both sides', () => {
    expect(ids(mergeLibraries([old[0], old[1], make('x')], old, base))).toEqual(['a', 'b', 'x']);
    expect(ids(mergeLibraries(old, [old[0], old[1], make('y')], base))).toEqual(['a', 'b', 'y']);
  });

  it('does not delete a title that changed on the other side', () => {
    const remote = [old[0], old[1], make('c', at(4, '03'))];
    expect(ids(mergeLibraries([old[0], old[1]], remote, base))).toEqual(['a', 'b', 'c']);
  });

  it('never lets an empty side wipe the other', () => {
    expect(ids(mergeLibraries([], old, base))).toEqual(['a', 'b', 'c']);
    expect(ids(mergeLibraries(old, [], base))).toEqual(['a', 'b', 'c']);
  });

  it('joins libraries that never met without losing progress, rating or notes', () => {
    const [joined, ...rest] = mergeLibraries(
      [make('mine', { providerId: '1', ...at(2, '09'), personalRating: 8, notes: 'same' })],
      [make('theirs', { providerId: '1', ...at(7, '01'), notes: 'same' })],
      undefined,
    );
    expect(rest).toEqual([]);
    expect(joined).toMatchObject({
      localId: 'theirs',
      progress: { episodeNumber: 7 },
      personalRating: 8,
      notes: 'same',
    });
  });

  it('ignores TMDB data when comparing, and keeps the freshest', () => {
    const fresh = make('a', {
      metadata: { title: 'New', genres: [], releaseState: 'released' },
      lastProviderRefreshAt: '2026-03-01',
    });
    expect(itemFingerprint(fresh)).toBe(itemFingerprint(old[0]));
    expect(mergeLibraries(old, [fresh, old[1], old[2]], base)[0].metadata.title).toBe('New');
  });
});

describe('mergeMarks', () => {
  it('keeps the last word, including taking a mark back', () => {
    const seen: Marks = { 'movie-1': { state: 'seen', at: '1' } };
    const undone: Marks = { 'movie-1': { state: 'none', at: '2' } };
    expect(mergeMarks(seen, undone)).toEqual(undone);
    expect(mergeMarks(undone, seen)).toEqual(undone);
  });
});
