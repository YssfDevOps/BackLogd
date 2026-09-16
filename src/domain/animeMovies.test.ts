import { describe, expect, it } from 'vitest';
import { buildAnimeWatchOrder, isRelatedAnimeMovie, pickRelatedAnimeMovies } from './animeMovies';

const jjk = { title: 'JUJUTSU KAISEN', originalTitle: '呪術廻戦', originalLanguage: 'ja' };
const demon = {
  title: 'Demon Slayer: Kimetsu no Yaiba',
  originalTitle: '鬼滅の刃',
  originalLanguage: 'ja',
};

describe('related anime movies', () => {
  it('keeps theatrical films and drops stage plays and recap compilations', () => {
    const picked = pickRelatedAnimeMovies(jjk, [
      {
        id: 810693,
        title: 'Jujutsu Kaisen 0',
        originalTitle: '劇場版 呪術廻戦 0',
        originalLanguage: 'ja',
        releaseDate: '2021-12-24',
        genreIds: [16, 28, 14],
      },
      {
        id: 1014802,
        title: 'Jujutsu Kaisen: The Stage',
        originalTitle: '舞台「呪術廻戦」',
        originalLanguage: 'ja',
        releaseDate: '2023-01-18',
        genreIds: [28, 10402],
      },
      {
        id: 1338799,
        title: 'Hidden Inventory - The Movie',
        originalTitle: '劇場版総集編 呪術廻戦 懐玉・玉折',
        originalLanguage: 'ja',
        releaseDate: '2025-05-30',
        genreIds: [16, 28, 14],
      },
      {
        id: 1710992,
        title: 'If Saitama Was in Jujutsu Kaisen',
        originalLanguage: 'en',
        genreIds: [16],
      },
    ]);
    expect(picked.map((m) => m.id)).toEqual([810693]);
  });

  it('matches Demon Slayer theatrical films including unreleased Infinity Castle sequels', () => {
    expect(
      isRelatedAnimeMovie(demon, {
        id: 635302,
        title: 'Mugen Train',
        originalTitle: '劇場版「鬼滅の刃」無限列車編',
        originalLanguage: 'ja',
        genreIds: [16],
      }),
    ).toBe(true);
    expect(
      isRelatedAnimeMovie(demon, {
        id: 1311034,
        title: 'Infinity Castle 2',
        originalTitle: '劇場版「鬼滅の刃」無限城編 2',
        originalLanguage: 'ja',
        genreIds: [16],
      }),
    ).toBe(true);
    expect(
      isRelatedAnimeMovie(demon, {
        id: 95993,
        title: 'Demon Slayer',
        originalLanguage: 'en',
        genreIds: [27],
      }),
    ).toBe(false);
    expect(
      isRelatedAnimeMovie(demon, {
        id: 820232,
        title: "Sibling's Bond",
        originalTitle: '鬼滅の刃 兄妹の絆',
        originalLanguage: 'ja',
        genreIds: [16],
      }),
    ).toBe(false);
    expect(
      isRelatedAnimeMovie(demon, {
        id: 802401,
        title: 'Mt. Natagumo Arc',
        originalTitle: '鬼滅の刃 那田蜘蛛山編',
        originalLanguage: 'ja',
        genreIds: [16],
      }),
    ).toBe(false);
  });

  it('interleaves seasons and movies by date (S1 → movie → later seasons)', () => {
    const order = buildAnimeWatchOrder(
      [
        { id: 's1', label: 'Season 1', tmdbSeason: 1, airDate: '2019-04-06' },
        { id: 's2', label: 'Season 2', tmdbSeason: 2, airDate: '2021-10-10' },
        { id: 's5', label: 'Season 5', tmdbSeason: 5, airDate: '2024-05-12' },
      ],
      [
        {
          providerId: '635302',
          mediaType: 'movie',
          title: 'Mugen Train',
          releaseDate: '2020-10-16',
        },
        {
          providerId: '1311031',
          mediaType: 'movie',
          title: 'Infinity Castle',
          releaseDate: '2025-07-18',
        },
        {
          providerId: '1311034',
          mediaType: 'movie',
          title: 'Infinity Castle 2',
        },
      ],
    );
    expect(order.map((e) => e.label)).toEqual([
      'Season 1',
      'Mugen Train',
      'Season 2',
      'Season 5',
      'Infinity Castle',
      'Infinity Castle 2',
    ]);
  });
});
