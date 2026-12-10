import type { ProviderSearchResult, SagaResult } from '../providers/types';
import { addDaysIso } from '../utils/time';
import { markKey, type Marks } from './marks';
import { deriveStatus } from './status';
import type { LibraryItem, MediaType } from './types';

/** TMDB genre ids. Movies and shows share some and not others. */
const G = {
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  family: 10751,
  fantasy: 14,
  history: 36,
  music: 10402,
  mystery: 9648,
  romance: 10749,
  scienceFiction: 878,
  thriller: 53,
  tvMovie: 10770,
  war: 10752,
  tvAction: 10759,
  tvKids: 10762,
  tvNews: 10763,
  tvReality: 10764,
  tvSciFi: 10765,
  tvSoap: 10766,
  tvTalk: 10767,
  tvPolitics: 10768,
} as const;

const NEVER = new Set<number>([
  G.documentary,
  G.tvMovie,
  G.tvKids,
  G.tvNews,
  G.tvReality,
  G.tvSoap,
  G.tvTalk,
]);

/** A comedy with nothing but these beside it is a sitcom or a romantic comedy. */
const LIGHT = new Set<number>([G.comedy, G.family, G.music, G.romance]);

/** Left out of every list, by TMDB keyword: very local to the United States. */
export const AVOID_KEYWORDS = [
  'sitcom',
  'stand-up comedy',
  'white house',
  'u.s. president',
  'american politics',
  'american football',
];

export type RowId =
  | 'forYou'
  | 'because'
  | 'essentials'
  | 'recent'
  | 'crime'
  | 'scifi'
  | 'adventure'
  | 'thriller'
  | 'history'
  | 'animation'
  | 'world';

type Query = Record<string, string>;

export interface ListPlan {
  id: RowId;
  /** Several queries are dealt one by one, so no language fills the row. */
  queries: Query[];
  pages: number;
  /** Genre names in the library that say the user likes this. */
  taste?: string[];
}

const WORLD_LANGUAGES = ['ko', 'fr', 'ja', 'es', 'it', 'de'];

/** The lists asked from TMDB: the best rated, among titles many people have rated. */
export function listPlans(mediaType: MediaType, today: string): ListPlan[] {
  const movie = mediaType === 'movie';
  const best = (votes: number, extra: Query = {}): Query => ({
    sort_by: 'vote_average.desc',
    'vote_count.gte': String(votes),
    ...extra,
  });
  const genre = (...ids: number[]) => ({ with_genres: ids.join('|') });
  const dateField = movie ? 'primary_release_date' : 'first_air_date';

  const plans: ListPlan[] = [
    { id: 'essentials', queries: [best(movie ? 6000 : 1500)], pages: 3 },
    {
      id: 'recent',
      queries: [
        best(movie ? 1000 : 250, {
          [`${dateField}.gte`]: addDaysIso(-3 * 365, today),
          [`${dateField}.lte`]: today,
        }),
      ],
      pages: 1,
    },
    {
      id: 'crime',
      queries: [best(movie ? 2500 : 500, genre(G.crime, G.mystery))],
      pages: 2,
      taste: ['Crime', 'Mystery'],
    },
    {
      id: 'scifi',
      queries: [best(movie ? 2500 : 500, genre(movie ? G.scienceFiction : G.tvSciFi))],
      pages: 2,
      taste: ['Science Fiction', 'Sci-Fi & Fantasy'],
    },
    {
      id: 'adventure',
      queries: [
        best(movie ? 4000 : 500, movie ? genre(G.adventure, G.fantasy) : genre(G.tvAction)),
      ],
      pages: 2,
      taste: ['Action & Adventure', 'Adventure', 'Action', 'Fantasy'],
    },
    {
      id: 'animation',
      queries: [best(movie ? 1500 : 400, genre(G.animation))],
      pages: 1,
      taste: ['Animation'],
    },
    {
      id: 'world',
      queries: WORLD_LANGUAGES.map((language) =>
        best(movie ? 700 : 150, {
          with_original_language: language,
          without_genres: String(G.animation),
        }),
      ),
      pages: 1,
    },
  ];
  if (movie) {
    plans.push(
      { id: 'thriller', queries: [best(3000, genre(G.thriller))], pages: 2, taste: ['Thriller'] },
      {
        id: 'history',
        queries: [best(1500, genre(G.history, G.war))],
        pages: 1,
        taste: ['War & Politics', 'History', 'War'],
      },
    );
  }
  return plans;
}

/** Known all over the world. TMDB finds each one by its name. */
export const GREAT_SAGAS = [
  'Star Wars',
  'Harry Potter',
  'The Lord of the Rings',
  'The Dark Knight',
  'The Matrix',
  'Back to the Future',
  'The Godfather',
  'Alien',
  'Indiana Jones',
  'Dune',
  'Jurassic Park',
  'John Wick',
  'The Bourne',
  'Mission: Impossible',
  'The Terminator',
  'Planet of the Apes (Reboot)',
  'Mad Max',
  'Pirates of the Caribbean',
  'The Hunger Games',
  'The Hobbit',
  'Blade Runner',
  'Toy Story',
  'How to Train Your Dragon',
  "Ocean's",
].map((name) => `${name} Collection`);

/** General lists leave out what does not travel; recommendations follow the user's taste. */
function travels({ mediaType, genreIds = [], language }: ProviderSearchResult): boolean {
  if (genreIds.includes(G.comedy) && genreIds.every((id) => LIGHT.has(id))) return false;
  return !(mediaType === 'tv' && language === 'en' && genreIds.includes(G.tvPolitics));
}

function allowed(result: ProviderSearchResult): boolean {
  return (
    Boolean(result.metadata.posterUrl) &&
    result.metadata.releaseState === 'released' &&
    !(result.genreIds ?? []).some((id) => NEVER.has(id))
  );
}

export interface Seed {
  key: string;
  providerId: string;
  /** Only library titles have a name to show in “Because you watched”. */
  title?: string;
  weight: number;
}

const SEED_LIMIT = 12;

/** A number that depends on the day, to rotate what recommendations start from. */
function shuffleRank(key: string, day: string): number {
  let n = 7;
  for (const c of key + day) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0;
  return n / 4294967296;
}

/** The titles recommendations start from: what the user has liked, follows or wants to see. */
export function pickSeeds(
  items: LibraryItem[],
  marks: Marks,
  mediaType: MediaType,
  day: string,
): Seed[] {
  const seeds: Seed[] = [];
  for (const item of items) {
    if (item.mediaType !== mediaType || item.provider !== 'tmdb' || !item.providerId) continue;
    const status = deriveStatus(item);
    if (status === 'dropped') continue;
    const planned = status === 'planned' || status === 'paused';
    const rating = item.personalRating;
    if (rating !== undefined && rating < 6) continue;
    seeds.push({
      key: markKey(item),
      providerId: item.providerId,
      title: planned ? undefined : item.metadata.title,
      weight: rating ? rating / 6 : planned ? 0.5 : 1,
    });
  }
  const inLibrary = new Set(seeds.map((s) => s.key));
  for (const [key, mark] of Object.entries(marks)) {
    if (mark.state !== 'seen' || !key.startsWith(`${mediaType}-`) || inLibrary.has(key)) continue;
    seeds.push({ key, providerId: key.slice(mediaType.length + 1), weight: 0.9 });
  }
  return seeds
    .map((seed) => ({ seed, rank: seed.weight + shuffleRank(seed.key, day) }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, SEED_LIMIT)
    .map(({ seed }) => seed);
}

export interface DiscoverData {
  seeds: { seed: Seed; results: ProviderSearchResult[] }[];
  lists: { plan: ListPlan; results: ProviderSearchResult[][] }[];
  sagas: SagaResult[];
}

export interface DiscoverRow {
  id: RowId;
  /** “Because you watched …” */
  title?: string;
  results: ProviderSearchResult[];
}

const ROW_LIMIT = 20;
const ROW_MINIMUM = 4;
const MIN_SCORE = 6.7;

/** What several of the user's titles point to comes first, then how good it is. */
function rankRecommendations(data: DiscoverData['seeds']): ProviderSearchResult[] {
  const found = new Map<string, { result: ProviderSearchResult; points: number }>();
  for (const { seed, results } of data) {
    results.forEach((result, index) => {
      if ((result.score ?? 0) < MIN_SCORE || (result.votes ?? 0) < 200) return;
      const entry = found.get(markKey(result)) ?? { result, points: 0 };
      entry.points += seed.weight * (1 - index / 30) * ((result.score ?? 0) - 5);
      found.set(markKey(result), entry);
    });
  }
  return [...found.values()].sort((a, b) => b.points - a.points).map((e) => e.result);
}

function deal<T>(hands: T[][]): T[] {
  const longest = Math.max(0, ...hands.map((h) => h.length));
  return Array.from({ length: longest }, (_, i) => hands.flatMap((h) => h.slice(i, i + 1))).flat();
}

/** How much of the library belongs to these genres. */
function tasteFor(items: LibraryItem[], genres: string[]): number {
  return items.filter(
    (i) => i.trackingState !== 'dropped' && i.metadata.genres.some((g) => genres.includes(g)),
  ).length;
}

/** Rows without anything the user already has, has seen or does not want. No title twice. */
export function buildRows(
  data: Pick<DiscoverData, 'seeds' | 'lists'>,
  items: LibraryItem[],
  marks: Marks,
): DiscoverRow[] {
  const taken = new Set(items.map(markKey));
  for (const [key, mark] of Object.entries(marks)) if (mark.state !== 'none') taken.add(key);

  const rows: DiscoverRow[] = [];
  const add = (
    row: Omit<DiscoverRow, 'results'>,
    candidates: ProviderSearchResult[],
    limit = ROW_LIMIT,
  ) => {
    const results: ProviderSearchResult[] = [];
    for (const result of candidates) {
      if (results.length >= limit) break;
      if (taken.has(markKey(result)) || !allowed(result)) continue;
      if (!results.includes(result)) results.push(result);
    }
    if (results.length < ROW_MINIMUM) return;
    for (const result of results) taken.add(markKey(result));
    rows.push({ ...row, results });
  };

  add({ id: 'forYou' }, rankRecommendations(data.seeds));
  const source = data.seeds.find(({ seed, results }) => seed.title && results.length > 0);
  if (source) {
    const good = source.results.filter((r) => (r.score ?? 0) >= 6.3 && (r.votes ?? 0) >= 100);
    add({ id: 'because', title: source.seed.title }, good);
  }
  const order = (plan: ListPlan) => {
    if (plan.id === 'essentials') return Infinity;
    if (plan.id === 'recent') return Number.MAX_SAFE_INTEGER;
    if (plan.id === 'world') return 2;
    return tasteFor(items, plan.taste ?? []);
  };
  for (const { plan, results } of [...data.lists].sort((a, b) =>
    order(a.plan) === order(b.plan) ? 0 : order(b.plan) - order(a.plan),
  )) {
    const limit = plan.id === 'essentials' ? 40 : ROW_LIMIT;
    add({ id: plan.id }, deal(results).filter(travels), limit);
  }
  return rows;
}
