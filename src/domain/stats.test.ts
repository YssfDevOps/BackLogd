import { describe, expect, it } from 'vitest';
import { buildLibraryItem } from './media';
import { computeStats } from './stats';
import type { LibraryItem, ProviderMetadata } from './types';

const NOW = new Date(2026, 11, 10, 12);

function item(
  mediaType: 'tv' | 'movie',
  metadata: Partial<ProviderMetadata>,
  changes: Partial<LibraryItem> = {},
): LibraryItem {
  return {
    ...buildLibraryItem({
      mediaType,
      metadata: { title: 'T', genres: [], releaseState: 'released', ...metadata },
    }),
    activityLog: [],
    ...changes,
  };
}

const series: Partial<ProviderMetadata> = {
  genres: ['Drama'],
  seasonEpisodeCounts: [{ season: 1, episodes: 4 }],
  episodeRuntimes: { 1: [60, 50, 40, 30] },
  lastAiredSeason: 1,
  lastAiredEpisode: 4,
};

describe('computeStats', () => {
  it('sums the real length of what was watched and of what is left', () => {
    const stats = computeStats(
      [
        item('tv', series, {
          trackingState: 'active',
          progress: { seasonNumber: 1, episodeNumber: 2 },
        }),
        item(
          'movie',
          { runtimeMinutes: 120, genres: ['Drama'], releaseDate: '2020-01-01' },
          { trackingState: 'completed', rewatchCount: 1 },
        ),
      ],
      NOW,
    );
    expect(stats).toMatchObject({
      tvMinutes: 110,
      movieMinutes: 240,
      episodes: 2,
      movies: 2,
      backlogMinutes: 70,
      backlogTitles: 1,
    });
    expect(stats.genres).toEqual([{ genre: 'Drama', minutes: 350 }]);
  });

  it('says which titles have no known length instead of counting them as zero', () => {
    const stats = computeStats(
      [
        item(
          'tv',
          { ...series, episodeRuntimes: undefined },
          { trackingState: 'active', progress: { seasonNumber: 1, episodeNumber: 2 } },
        ),
      ],
      NOW,
    );
    expect(stats.missingRuntime).toHaveLength(1);
  });

  it('keeps bulk catch-ups out of the weekly chart', () => {
    const at = new Date(2026, 11, 9, 22).toISOString();
    const stats = computeStats(
      [
        item('tv', series, {
          activityLog: [
            { at, kind: 'watched', episodes: 2, minutes: 110 },
            { at, kind: 'watched', episodes: 80, minutes: 4000 },
          ],
        }),
      ],
      NOW,
    );
    expect(stats.weeks).toHaveLength(12);
    expect(stats.weeks.at(-1)).toMatchObject({ start: '2026-12-07', episodes: 2, minutes: 110 });
  });
});
