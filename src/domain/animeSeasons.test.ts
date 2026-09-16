import { describe, expect, it } from 'vitest';
import {
  displayEpisodeNumber,
  displayProgressCode,
  displaySeasonForProgress,
  displaySeasonIndex,
  displaySeasonsFor,
  nextWaitingSeasonNumber,
  splitEpisodesByAirGaps,
} from './animeSeasons';

describe('anime mega-season splits', () => {
  it('keeps a 24-episode cour pair together when the gap is only a winter break', () => {
    const groups = splitEpisodesByAirGaps([
      { episodeNumber: 1, airDate: '2020-10-03' },
      { episodeNumber: 13, airDate: '2020-12-26' },
      { episodeNumber: 14, airDate: '2021-01-16' },
      { episodeNumber: 24, airDate: '2021-03-27' },
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ startEpisode: 1, endEpisode: 24 });
  });

  it('splits Jujutsu Kaisen’s TMDB dump into three seasons on year-long gaps', () => {
    const groups = splitEpisodesByAirGaps([
      { episodeNumber: 1, airDate: '2020-10-03' },
      { episodeNumber: 14, airDate: '2021-01-16' },
      { episodeNumber: 24, airDate: '2021-03-27' },
      { episodeNumber: 25, airDate: '2023-07-06' },
      { episodeNumber: 30, airDate: '2023-08-31' },
      { episodeNumber: 47, airDate: '2023-12-28' },
      { episodeNumber: 48, airDate: '2026-01-09' },
      { episodeNumber: 59, airDate: '2026-03-27' },
    ]);
    expect(groups).toEqual([
      { startEpisode: 1, endEpisode: 24, airDate: '2020-10-03' },
      { startEpisode: 25, endEpisode: 47, airDate: '2023-07-06' },
      { startEpisode: 48, endEpisode: 59, airDate: '2026-01-09' },
    ]);
  });

  it('maps stored TMDB S1E30 onto display Season 2 episode 6', () => {
    const displays = displaySeasonsFor({
      seasons: [{ season: 1, episodes: 59, name: 'Season 1', airDate: '2020-10-03' }],
      slices: [
        {
          tmdbSeason: 1,
          startEpisode: 1,
          endEpisode: 24,
          label: 'Season 1',
          airDate: '2020-10-03',
        },
        {
          tmdbSeason: 1,
          startEpisode: 25,
          endEpisode: 47,
          label: 'Season 2',
          airDate: '2023-07-06',
        },
        {
          tmdbSeason: 1,
          startEpisode: 48,
          endEpisode: 59,
          label: 'Season 3',
          airDate: '2026-01-09',
        },
      ],
      anime: true,
      showSpecials: false,
      fallbackSeasonCount: 1,
    });
    expect(displays.map((d) => d.label)).toEqual(['Season 1', 'Season 2', 'Season 3']);
    const current = displaySeasonForProgress(displays, 1, 30);
    expect(current?.label).toBe('Season 2');
    expect(displayEpisodeNumber(30, current)).toBe(6);
  });
});

const jjkSlices = [
  { tmdbSeason: 1, startEpisode: 1, endEpisode: 24, label: 'Season 1', airDate: '2020-10-03' },
  { tmdbSeason: 1, startEpisode: 25, endEpisode: 47, label: 'Season 2', airDate: '2023-07-06' },
  { tmdbSeason: 1, startEpisode: 48, endEpisode: 59, label: 'Season 3', airDate: '2026-01-09' },
];

describe('display progress vs TMDB mega-seasons', () => {
  it('treats the last Jujutsu Kaisen cour as Season 3, so waiting is Season 4', () => {
    const item = {
      mediaType: 'tv' as const,
      metadata: {
        title: 'Jujutsu Kaisen',
        genres: ['Animation'],
        originalLanguage: 'ja',
        releaseState: 'released' as const,
        seasonEpisodeCounts: [{ season: 1, episodes: 59, name: 'Season 1' }],
        seasonSlices: jjkSlices,
        totalSeasons: 1,
      },
      progress: { seasonNumber: 1, episodeNumber: 59 },
    };
    expect(displaySeasonIndex(item)).toBe(3);
    expect(displayProgressCode(item)).toBe('S3·E12');
    expect(nextWaitingSeasonNumber(item)).toBe(4);
  });
});
