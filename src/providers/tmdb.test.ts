import { afterEach, describe, expect, it, vi } from 'vitest';
import { pickTrailer, TmdbProvider } from './tmdb';
import { addDaysIso } from '../utils/time';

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

  it('asks for the genre list once, however many searches run at the same time', async () => {
    const fetch = stubFetch([
      ['/genre/movie/list', { genres: [{ id: 18, name: 'Drama' }] }],
      ['/search/movie', { results: [{ id: 1, title: 'A', genre_ids: [18] }] }],
    ]);
    const provider = new TmdbProvider('test-key');
    await Promise.all([1, 2, 3, 4].map((n) => provider.search(`q${n}`, 'movie')));
    const lists = fetch.mock.calls.filter(([url]) => String(url).includes('/genre/movie/list'));
    expect(lists).toHaveLength(1);
  });

  it('does not ask again right away when the genre list fails', async () => {
    const fetch = stubFetch([
      ['/genre/movie/list', {}, 401],
      ['/search/movie', { results: [{ id: 1, title: 'A', genre_ids: [18] }] }],
    ]);
    const provider = new TmdbProvider('test-key');
    await provider.search('a', 'movie');
    const [result] = await provider.search('b', 'movie');
    expect(result.metadata.genres).toEqual([]);
    const lists = fetch.mock.calls.filter(([url]) => String(url).includes('/genre/movie/list'));
    expect(lists).toHaveLength(1);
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

  it('maps season episode counts, without specials, from a TV detail response', async () => {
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
      { season: 1, episodes: 7, name: undefined, airDate: undefined },
      { season: 2, episodes: 13, name: undefined, airDate: undefined },
      { season: 5, episodes: 16, name: undefined, airDate: undefined },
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
      stillUrl: expect.stringContaining('/w780/still.jpg'),
    });
    expect(episodes[1].name).toBe('Goodbye, Mrs. Selvig');
  });

  it('splits an anime mega-season and attaches theatrical related movies', async () => {
    stubFetch([
      [
        '/tv/95479',
        {
          id: 95479,
          'season/1': {
            episodes: [
              { season_number: 1, episode_number: 1, name: 'A', air_date: '2020-10-03' },
              { season_number: 1, episode_number: 24, name: 'B', air_date: '2021-03-27' },
              { season_number: 1, episode_number: 25, name: 'C', air_date: '2023-07-06' },
              { season_number: 1, episode_number: 47, name: 'D', air_date: '2023-12-28' },
              { season_number: 1, episode_number: 48, name: 'E', air_date: '2026-01-09' },
              { season_number: 1, episode_number: 59, name: 'F', air_date: '2026-03-27' },
            ],
          },
          name: 'JUJUTSU KAISEN',
          original_name: '呪術廻戦',
          original_language: 'ja',
          number_of_seasons: 1,
          number_of_episodes: 59,
          genres: [{ id: 16, name: 'Animation' }],
          first_air_date: '2020-10-03',
          seasons: [
            { season_number: 0, name: 'Specials', episode_count: 10, air_date: '2021-01-08' },
            { season_number: 1, name: 'Season 1', episode_count: 59, air_date: '2020-10-03' },
          ],
        },
      ],
      [
        '/search/movie',
        {
          results: [
            {
              id: 810693,
              title: 'Jujutsu Kaisen 0',
              original_title: '劇場版 呪術廻戦 0',
              original_language: 'ja',
              release_date: '2021-12-24',
              genre_ids: [16, 28, 14],
              poster_path: '/zero.jpg',
            },
            {
              id: 1014802,
              title: 'Jujutsu Kaisen: The Stage',
              original_title: '舞台「呪術廻戦」',
              original_language: 'ja',
              genre_ids: [28, 10402],
            },
          ],
        },
      ],
    ]);

    const provider = new TmdbProvider('test-key');
    const details = await provider.getDetails('95479', 'tv');

    expect(details.seasonSlices).toEqual([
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
    ]);
    expect(details.relatedTitles).toEqual([
      {
        providerId: '810693',
        mediaType: 'movie',
        title: 'Jujutsu Kaisen 0',
        originalTitle: '劇場版 呪術廻戦 0',
        releaseDate: '2021-12-24',
        posterUrl: expect.stringContaining('/w342/zero.jpg'),
      },
    ]);
  });

  it('stores every dated episode and its length, and skips finished seasons later', async () => {
    const episode = (season: number, n: number, air_date: string) => ({
      season_number: season,
      episode_number: n,
      name: `E${n}`,
      air_date,
      runtime: 50 + n,
    });
    const soon = addDaysIso(3);
    const later = addDaysIso(10);
    const fetchMock = stubFetch([
      [
        '/tv/9?',
        {
          id: 9,
          name: 'Dexter: Resurrection',
          status: 'Returning Series',
          genres: [],
          first_air_date: '2025-07-13',
          last_episode_to_air: { season_number: 2, episode_number: 1 },
          seasons: [
            { season_number: 1, episode_count: 2 },
            { season_number: 2, episode_count: 3 },
          ],
          'season/1': { episodes: [episode(1, 1, '2025-07-13'), episode(1, 2, '2025-07-20')] },
          'season/2': {
            episodes: [episode(2, 1, addDaysIso(-4)), episode(2, 2, soon), episode(2, 3, later)],
          },
        },
      ],
    ]);
    const provider = new TmdbProvider('test-key');
    const details = await provider.getDetails('9', 'tv');
    expect(details.episodeRuntimes).toEqual({ 1: [51, 52], 2: [51, 52, 53] });
    expect(details.schedule?.map((e) => e.airDate)).toEqual([addDaysIso(-4), soon, later]);

    fetchMock.mockClear();
    const again = await provider.getDetails('9', 'tv', details);
    const appended = fetchMock.mock.calls.map(([url]) => decodeURIComponent(String(url)));
    expect(appended.some((url) => url.includes('season/1'))).toBe(false);
    expect(appended.some((url) => url.includes('season/2'))).toBe(true);
    expect(again.episodeRuntimes).toEqual(details.episodeRuntimes);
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

describe('pickTrailer', () => {
  const video = (key: string, more: object = {}) => ({
    key,
    site: 'YouTube',
    type: 'Trailer',
    ...more,
  });

  it('prefers a trailer in the user language, then English, official first', () => {
    const videos = [
      video('en', { iso_639_1: 'en', official: true }),
      video('es', { iso_639_1: 'es' }),
      video('fr', { iso_639_1: 'fr', official: true }),
    ];
    expect(pickTrailer(videos, 'es-ES')).toBe('es');
    expect(pickTrailer(videos, 'de')).toBe('en');
  });

  it('ignores what is not a trailer on YouTube', () => {
    expect(pickTrailer([video('a', { site: 'Vimeo' }), video('b', { type: 'Featurette' })])).toBe(
      undefined,
    );
    expect(pickTrailer(undefined)).toBe(undefined);
  });
});
