import { describe, expect, it } from 'vitest';
import { buildCalendar } from './calendar';
import { lastAired, nextDated, nextToWatch } from './episodes';
import { buildLibraryItem } from './media';
import { signalOf } from './signal';
import { deriveStatus } from './status';
import type { LibraryItem, ProviderMetadata } from './types';

/** Dexter: Resurrection as TMDB has it: Sundays. In Spain it arrives on Saturdays. */
function dexter(airDateShift?: number, metadata: Partial<ProviderMetadata> = {}): LibraryItem {
  return {
    ...buildLibraryItem({
      mediaType: 'tv',
      metadata: {
        title: 'Dexter',
        genres: [],
        releaseState: 'released',
        seasonEpisodeCounts: [{ season: 2, episodes: 10 }],
        lastAiredSeason: 2,
        lastAiredEpisode: 6,
        schedule: [
          { season: 2, episode: 6, airDate: '2026-12-06' },
          { season: 2, episode: 7, airDate: '2026-12-13' },
          { season: 2, episode: 8, airDate: '2026-12-20' },
        ],
        ...metadata,
      },
    }),
    trackingState: 'active',
    progress: { seasonNumber: 2, episodeNumber: 6 },
    airDateShift,
  };
}

const SATURDAY = '2026-12-12';
const SUNDAY = '2026-12-13';

describe('airDateShift', () => {
  it('is out on the official day without a correction, before TMDB moves on', () => {
    expect(nextToWatch(dexter(), SATURDAY)).toBeUndefined();
    expect(nextToWatch(dexter(), SUNDAY)).toEqual({ season: 2, episode: 7 });
  });

  it('brings every part of the app forward', () => {
    const item = dexter(-1);
    expect(nextToWatch(item, '2026-12-11')).toBeUndefined();
    expect(nextToWatch(item, SATURDAY)).toEqual({ season: 2, episode: 7 });
    expect(deriveStatus(item, SATURDAY)).toBe('watching');
    expect(signalOf(item, SATURDAY)).toMatchObject({ kind: 'new', date: SATURDAY });
    expect(nextDated(item, SATURDAY)?.airDate).toBe('2026-12-19');
    expect(buildCalendar([item]).map((e) => e.date)).toEqual([
      '2026-12-05',
      '2026-12-12',
      '2026-12-19',
    ]);
  });

  it('works for titles that only know their next episode', () => {
    const item = dexter(-1, {
      schedule: undefined,
      nextEpisodeAirDate: SUNDAY,
      nextEpisodeSeason: 2,
      nextEpisodeNumber: 7,
    });
    expect(nextDated(item, '2026-12-11')?.airDate).toBe(SATURDAY);
    expect(lastAired(item, SATURDAY)).toEqual({ season: 2, episode: 7 });
  });

  it('waits when episodes arrive later, even if TMDB says they are out', () => {
    const item = dexter(1, { lastAiredEpisode: 7 });
    expect(lastAired(item, SUNDAY)).toEqual({ season: 2, episode: 6 });
    expect(nextToWatch(item, SUNDAY)).toBeUndefined();
    expect(nextToWatch(item, '2026-12-14')).toEqual({ season: 2, episode: 7 });
  });

  it('never changes the stored dates', () => {
    const item = dexter(-1);
    const before = structuredClone(item);
    buildCalendar([item]);
    signalOf(item, SATURDAY);
    expect(item).toEqual(before);
  });
});
