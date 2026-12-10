import { describe, expect, it } from 'vitest';
import { buildCalendar, monthGrid, weekdayLabels } from './calendar';
import { buildLibraryItem } from './media';
import type { ProviderMetadata } from './types';

const tv = (metadata: Partial<ProviderMetadata>) =>
  buildLibraryItem({
    mediaType: 'tv',
    trackingState: 'active',
    metadata: { title: 'Show', genres: [], releaseState: 'released', ...metadata },
  });

describe('buildCalendar', () => {
  it('lists every scheduled episode, not only the next one', () => {
    const entries = buildCalendar([
      tv({
        seasonEpisodeCounts: [{ season: 2, episodes: 10 }],
        nextEpisodeAirDate: '2026-12-13',
        nextEpisodeSeason: 2,
        nextEpisodeNumber: 7,
        schedule: [
          { season: 2, episode: 7, airDate: '2026-12-13' },
          { season: 2, episode: 8, airDate: '2026-12-20' },
          { season: 2, episode: 9, airDate: '2026-12-27' },
          { season: 2, episode: 10, airDate: '2027-01-03' },
        ],
      }),
    ]);
    expect(entries.map((e) => e.date)).toEqual([
      '2026-12-13',
      '2026-12-20',
      '2026-12-27',
      '2027-01-03',
    ]);
    expect(entries.map((e) => e.finale)).toEqual([false, false, false, true]);
  });

  it('folds a season released in one day into one entry', () => {
    const schedule = [1, 2, 3].map((episode) => ({ season: 1, episode, airDate: '2026-12-13' }));
    const [entry, ...rest] = buildCalendar([tv({ schedule })]);
    expect(rest).toHaveLength(0);
    expect(entry.episodes).toHaveLength(3);
    expect(entry.premiere).toBe(true);
  });

  it('still shows the next episode of a title that was never refreshed', () => {
    const entries = buildCalendar([
      tv({ nextEpisodeAirDate: '2026-12-13', nextEpisodeSeason: 1, nextEpisodeNumber: 4 }),
    ]);
    expect(entries).toHaveLength(1);
  });

  it('leaves out dropped titles and specials', () => {
    const item = tv({ schedule: [{ season: 0, episode: 1, airDate: '2026-12-13' }] });
    expect(buildCalendar([item])).toHaveLength(0);
    const dropped = tv({ schedule: [{ season: 1, episode: 1, airDate: '2026-12-13' }] });
    expect(buildCalendar([{ ...dropped, trackingState: 'dropped' }])).toHaveLength(0);
  });
});

describe('monthGrid', () => {
  it('starts on Monday and covers whole weeks', () => {
    const cells = monthGrid(2026, 11, []);
    expect(cells).toHaveLength(35);
    expect(cells[0]).toMatchObject({ iso: '2026-11-30', inMonth: false });
    expect(cells[1]).toMatchObject({ iso: '2026-12-01', inMonth: true });
    expect(cells.at(-1)?.iso).toBe('2027-01-03');
    expect(weekdayLabels('en')[0]).toBe('Mon');
  });
});
