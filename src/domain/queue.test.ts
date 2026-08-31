import { describe, expect, it } from 'vitest';
import { enqueue, isQueued, moveInQueue, queuedItems, toggleQueue } from './queue';
import { buildLibraryItem } from './media';

describe('ranked Up next queue', () => {
  it('enqueues at the end of the existing ranks', () => {
    const a = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'A', genres: [], releaseState: 'released' },
    });
    const b = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'B', genres: [], releaseState: 'released' },
    });
    const first = { ...a, ...enqueue(a, []) };
    const second = { ...b, ...enqueue(b, [first]) };
    expect(first.priority).toBe(1);
    expect(second.priority).toBe(2);
    expect(queuedItems([second, first]).map((i) => i.metadata.title)).toEqual(['A', 'B']);
  });

  it('moves an item up by swapping priority', () => {
    const a = {
      ...buildLibraryItem({
        mediaType: 'movie',
        metadata: { title: 'A', genres: [], releaseState: 'released' },
      }),
      priority: 1,
    };
    const b = {
      ...buildLibraryItem({
        mediaType: 'movie',
        metadata: { title: 'B', genres: [], releaseState: 'released' },
      }),
      priority: 2,
    };
    const patches = moveInQueue(b, [a, b], 'up');
    expect(patches).toHaveLength(2);
    const next = [a, b].map((item) => {
      const patch = patches.find((p) => p.localId === item.localId);
      return { ...item, ...patch?.changes };
    });
    expect(queuedItems(next).map((i) => i.metadata.title)).toEqual(['B', 'A']);
  });

  it('toggles off a queued title', () => {
    const item = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Dune', genres: [], releaseState: 'released' },
    });
    const queued = { ...item, ...toggleQueue(item, []) };
    expect(isQueued(queued)).toBe(true);
    expect(toggleQueue(queued)).toEqual({ priority: 0 });
  });
});
