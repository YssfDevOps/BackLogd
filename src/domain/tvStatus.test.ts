import { describe, expect, it } from 'vitest';
import { deriveTvStatus } from './tvStatus';
import { catchUpToLatest } from './progress';
import { buildLibraryItem } from './media';
import type { LibraryItem, ProviderMetadata } from './types';

function severance(watched: { season?: number; episode?: number }): LibraryItem {
  const metadata: ProviderMetadata = {
    title: 'Severance',
    genres: ['Drama'],
    releaseState: 'released',
    showStatus: 'Returning Series',
    totalSeasons: 3,
    lastAiredSeason: 2,
    lastAiredEpisode: 10,
    nextSeasonNumber: 3,
    // No nextSeasonAirDate → S3 date is TBA.
  };
  const item = buildLibraryItem({
    mediaType: 'tv',
    provider: 'tmdb',
    providerId: '95396',
    metadata,
    trackingState: 'active',
  });
  item.progress = { seasonNumber: watched.season, episodeNumber: watched.episode };
  return item;
}

describe('deriveTvStatus — Severance-style "waiting for next season"', () => {
  it('reports waiting for Season 3 once the user finishes the last aired season', () => {
    const status = deriveTvStatus(severance({ season: 2, episode: 10 }));
    expect(status.waiting).toBe(true);
    expect(status.kind).toBe('waiting-season');
    expect(status.label).toMatch(/Waiting for Season 3/);
    expect(status.shortLabel).toBe('Season 3');
    expect(status.label).not.toMatch(/TBA/);
  });

  it('does not report waiting while the user is still mid-way through aired episodes', () => {
    const status = deriveTvStatus(severance({ season: 1, episode: 4 }));
    expect(status.waiting).toBe(false);
    expect(status.kind).toBe('watching');
  });

  it('catchUpToLatest sets progress to the last aired episode (then status flips to waiting)', () => {
    const item = severance({ season: 1, episode: 4 });
    const changes = catchUpToLatest(item);
    expect(changes.progress?.seasonNumber).toBe(2);
    expect(changes.progress?.episodeNumber).toBe(10);

    const updated: LibraryItem = { ...item, ...changes } as LibraryItem;
    expect(deriveTvStatus(updated).kind).toBe('waiting-season');
  });
});

describe('deriveTvStatus — other cases', () => {
  it('shows a dated "waiting for next episode" when a next episode is scheduled', () => {
    const item = buildLibraryItem({
      mediaType: 'tv',
      provider: 'tmdb',
      providerId: '1',
      metadata: {
        title: 'Ongoing Show',
        genres: [],
        releaseState: 'released',
        showStatus: 'Returning Series',
        lastAiredSeason: 1,
        lastAiredEpisode: 5,
        nextEpisodeAirDate: '2999-01-01',
        nextEpisodeSeason: 1,
        nextEpisodeNumber: 6,
      },
    });
    item.progress = { seasonNumber: 1, episodeNumber: 5 };
    const status = deriveTvStatus(item);
    expect(status.kind).toBe('waiting-episode');
    expect(status.waiting).toBe(true);
  });

  it('reports "up to date" for an ended show the user has finished', () => {
    const item = buildLibraryItem({
      mediaType: 'tv',
      provider: 'tmdb',
      providerId: '2',
      metadata: {
        title: 'Finished Show',
        genres: [],
        releaseState: 'released',
        showStatus: 'Ended',
        totalSeasons: 3,
        lastAiredSeason: 3,
        lastAiredEpisode: 8,
      },
    });
    item.progress = { seasonNumber: 3, episodeNumber: 8 };
    const status = deriveTvStatus(item);
    expect(status.waiting).toBe(false);
    expect(status.kind).toBe('up-to-date');
  });

  it('returns not-tv for movies and games', () => {
    const movie = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Film', genres: [], releaseState: 'released' },
    });
    expect(deriveTvStatus(movie).kind).toBe('not-tv');
  });
});

describe('deriveTvStatus — split anime mega-seasons', () => {
  it('names the next cour Season 4 after finishing Jujutsu Kaisen’s dumped Season 1', () => {
    const item = buildLibraryItem({
      mediaType: 'tv',
      provider: 'tmdb',
      providerId: '95479',
      metadata: {
        title: 'Jujutsu Kaisen',
        genres: ['Animation'],
        originalLanguage: 'ja',
        releaseState: 'released',
        showStatus: 'Returning Series',
        totalSeasons: 1,
        lastAiredSeason: 1,
        lastAiredEpisode: 59,
        nextSeasonNumber: 2,
        seasonEpisodeCounts: [{ season: 1, episodes: 59, name: 'Season 1' }],
        seasonSlices: [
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
      },
      trackingState: 'active',
    });
    item.progress = { seasonNumber: 1, episodeNumber: 59 };
    const status = deriveTvStatus(item);
    expect(status.waiting).toBe(true);
    expect(status.kind).toBe('waiting-season');
    expect(status.label).toMatch(/Waiting for Season 4/);
    expect(status.shortLabel).toBe('Season 4');
    expect(status.label).not.toMatch(/Season 2/);
  });
});
