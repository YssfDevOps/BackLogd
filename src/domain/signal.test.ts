import { describe, expect, it } from 'vitest';
import { buildLibraryItem } from './media';
import { signalOf } from './signal';
import type { LibraryItem, MediaType, ProviderMetadata } from './types';

const TODAY = '2026-12-10';

function item(
  mediaType: MediaType,
  metadata: Partial<ProviderMetadata>,
  changes: Partial<LibraryItem> = {},
): LibraryItem {
  return {
    ...buildLibraryItem({
      mediaType,
      metadata: { title: 'T', genres: [], releaseState: 'released', ...metadata },
    }),
    ...changes,
  };
}

const weekly: Partial<ProviderMetadata> = {
  seasonEpisodeCounts: [{ season: 2, episodes: 10 }],
  schedule: [
    { season: 2, episode: 6, airDate: '2026-12-06' },
    { season: 2, episode: 7, airDate: '2026-12-13' },
  ],
};
const at = (episodeNumber: number): Partial<LibraryItem> => ({
  trackingState: 'active',
  progress: { seasonNumber: 2, episodeNumber },
});

describe('signalOf', () => {
  it('calls out an episode that just aired and has not been watched', () => {
    expect(signalOf(item('tv', weekly, at(5)), TODAY)).toEqual({
      kind: 'new',
      date: '2026-12-06',
      ref: { season: 2, episode: 6 },
    });
  });

  it('turns to the next episode once that one is watched', () => {
    expect(signalOf(item('tv', weekly, at(6)), TODAY)).toMatchObject({
      kind: 'soon',
      date: '2026-12-13',
    });
  });

  it('marks the first episode of a season as a premiere', () => {
    const schedule = [{ season: 3, episode: 1, airDate: '2026-12-20' }];
    const metadata = { ...weekly, lastAiredSeason: 2, lastAiredEpisode: 10, schedule };
    expect(signalOf(item('tv', metadata, at(10)), TODAY)?.kind).toBe('premiere');
  });

  it('stays quiet about dates far away and about shows set aside', () => {
    const schedule = [{ season: 2, episode: 7, airDate: '2027-03-01' }];
    expect(signalOf(item('tv', { ...weekly, schedule }, at(6)), TODAY)).toBeUndefined();
    const dropped = item('tv', weekly, { ...at(5), trackingState: 'dropped' });
    expect(signalOf(dropped, TODAY)).toBeUndefined();
  });

  it('covers movies about to open and just out', () => {
    expect(signalOf(item('movie', { releaseDate: '2026-12-15' }), TODAY)?.kind).toBe('premiere');
    expect(signalOf(item('movie', { releaseDate: '2026-12-08' }), TODAY)?.kind).toBe('new');
    expect(signalOf(item('movie', { releaseDate: '2020-01-01' }), TODAY)).toBeUndefined();
  });
});
