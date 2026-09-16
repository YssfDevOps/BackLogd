import { afterEach, describe, expect, it, vi } from 'vitest';
import { TmdbProvider } from './tmdb';

type Route = [fragment: string, body: unknown, status?: number];

function stubFetch(routes: Route[]) {
  const fn = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    for (const [fragment, body, status = 200] of routes) {
      if (url.includes(fragment)) {
        return {
          ok: status >= 200 && status < 300,
          status,
          json: async () => body,
        } as Response;
      }
    }
    return { ok: false, status: 404, json: async () => ({}) } as Response;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('TmdbProvider genre resolution', () => {
  it('maps search genre_ids to genre names via the genre list', async () => {
    stubFetch([
      [
        '/genre/movie/list',
        {
          genres: [
            { id: 878, name: 'Science Fiction' },
            { id: 18, name: 'Drama' },
          ],
        },
      ],
      [
        '/search/movie',
        {
          results: [
            {
              id: 335984,
              title: 'Blade Runner 2049',
              genre_ids: [878, 18],
              release_date: '2017-10-06',
            },
          ],
        },
      ],
    ]);

    const provider = new TmdbProvider('test-key');
    const results = await provider.search('blade runner', 'movie');

    expect(results).toHaveLength(1);
    expect(results[0].providerId).toBe('335984');
    expect(results[0].metadata.title).toBe('Blade Runner 2049');
    expect(results[0].metadata.genres).toEqual(['Science Fiction', 'Drama']);
    expect(results[0].metadata.releaseState).toBe('released');
  });

  it('maps genre names and runtime from a detail response', async () => {
    stubFetch([
      [
        '/movie/335984',
        {
          id: 335984,
          title: 'Blade Runner 2049',
          genres: [{ id: 878, name: 'Science Fiction' }],
          runtime: 164,
          release_date: '2017-10-06',
          original_language: 'en',
          belongs_to_collection: {
            id: 422837,
            name: 'Blade Runner Collection',
            poster_path: '/col.jpg',
          },
          'watch/providers': {
            results: {
              US: { flatrate: [{ provider_name: 'Netflix' }, { provider_name: 'Max' }] },
            },
          },
        },
      ],
    ]);

    const provider = new TmdbProvider('test-key');
    const details = await provider.getDetails('335984', 'movie');

    expect(details.genres).toEqual(['Science Fiction']);
    expect(details.runtimeMinutes).toBe(164);
    expect(details.watchProviders).toEqual(['Netflix', 'Max']);
    expect(details.collectionId).toBe('tmdb-col:422837');
    expect(details.collectionName).toBe('Blade Runner Collection');
    expect(details.originalLanguage).toBe('en');
  });

  it('stores TMDB collection part order for watch-in-order sets', async () => {
    stubFetch([
      ['/collection/422837', { parts: [{ id: 78 }, { id: 335984 }, { id: 1 }] }],
      [
        '/movie/335984',
        {
          id: 335984,
          title: 'Blade Runner 2049',
          genres: [{ id: 878, name: 'Science Fiction' }],
          belongs_to_collection: { id: 422837, name: 'Blade Runner Collection' },
        },
      ],
    ]);

    const provider = new TmdbProvider('test-key');
    const details = await provider.getDetails('335984', 'movie');
    expect(details.collectionIndex).toBe(1);
  });

  it('maps season episode counts from a TV detail response', async () => {
    stubFetch([
      [
        '/tv/1396',
        {
          id: 1396,
          name: 'Breaking Bad',
          number_of_seasons: 5,
          number_of_episodes: 62,
          genres: [{ id: 18, name: 'Drama' }],
          first_air_date: '2008-01-20',
          seasons: [
            { season_number: 0, episode_count: 7 },
            { season_number: 1, episode_count: 7 },
            { season_number: 2, episode_count: 13 },
            { season_number: 5, episode_count: 16 },
          ],
        },
      ],
    ]);

    const provider = new TmdbProvider('test-key');
    const details = await provider.getDetails('1396', 'tv');

    expect(details.totalSeasons).toBe(5);
    expect(details.seasonEpisodeCounts).toEqual([
      { season: 0, episodes: 7, name: undefined },
      { season: 1, episodes: 7, name: undefined },
      { season: 2, episodes: 13, name: undefined },
      { season: 5, episodes: 16, name: undefined },
    ]);
  });

  it('fetches a season episode list with numbers, titles, and air dates', async () => {
    stubFetch([
      [
        '/tv/1/season/2',
        {
          episodes: [
            {
              season_number: 2,
              episode_number: 1,
              name: 'Good News',
              air_date: '2025-01-17',
              still_path: '/still.jpg',
            },
            {
              season_number: 2,
              episode_number: 2,
              name: 'Goodbye, Mrs. Selvig',
              air_date: '2025-01-24',
            },
            { season_number: 2, episode_number: null, name: 'ignored (no number)' },
          ],
        },
      ],
    ]);

    const provider = new TmdbProvider('test-key');
    const episodes = await provider.getSeasonEpisodes('1', 2);

    expect(episodes).toHaveLength(2);
    expect(episodes[0]).toMatchObject({
      seasonNumber: 2,
      episodeNumber: 1,
      name: 'Good News',
      stillUrl: expect.stringContaining('/w300/still.jpg'),
    });
    expect(episodes[1].name).toBe('Goodbye, Mrs. Selvig');
  });

  it('does not fail the search when the genre list request errors', async () => {
    stubFetch([
      ['/genre/movie/list', {}, 500],
      ['/search/movie', { results: [{ id: 1, title: 'Untitled Film', genre_ids: [878] }] }],
    ]);

    const provider = new TmdbProvider('test-key');
    const results = await provider.search('anything', 'movie');

    expect(results).toHaveLength(1);
    // Genre names could not be resolved, but the result is still returned cleanly.
    expect(results[0].metadata.genres).toEqual([]);
  });
});
