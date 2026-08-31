import { describe, expect, it } from 'vitest';
import { isQueued, setRewatchCount, toggleQueue } from './queue';
import { buildLibraryItem } from './media';

describe('queue helpers', () => {
  it('treats a positive priority as queued', () => {
    const item = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Dune', genres: [], releaseState: 'released' },
    });
    expect(isQueued(item)).toBe(false);
    const queued = { ...item, ...toggleQueue(item) };
    expect(isQueued(queued)).toBe(true);
    expect(toggleQueue(queued)).toEqual({ priority: 0 });
  });

  it('clamps rewatch count at zero', () => {
    expect(setRewatchCount(2)).toEqual({ rewatchCount: 2 });
    expect(setRewatchCount(-4)).toEqual({ rewatchCount: 0 });
  });
});
