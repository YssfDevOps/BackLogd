import {
  AVOID_KEYWORDS,
  GREAT_SAGAS,
  listPlans,
  pickSeeds,
  type DiscoverData,
  type ListPlan,
} from '../domain/discover';
import type { Marks } from '../domain/marks';
import type { LibraryItem, MediaType } from '../domain/types';
import type { TmdbProvider } from '../providers/tmdb';
import type { ProviderSearchResult, SagaResult } from '../providers/types';

type Source = Pick<
  TmdbProvider,
  'discover' | 'recommendations' | 'findSaga' | 'keywordIds' | 'checkKey'
>;

/** Answers by question, so the rows can be worked out again without asking again. */
const answers = new WeakMap<Source, Map<string, Promise<unknown>>>();

function once<T>(source: Source, key: string, ask: () => Promise<T>): Promise<T> {
  const known = answers.get(source) ?? new Map<string, Promise<unknown>>();
  answers.set(source, known);
  let answer = known.get(key) as Promise<T> | undefined;
  if (!answer) {
    answer = ask();
    known.set(key, answer);
    // A failure must not be remembered.
    answer.catch(() => known.delete(key));
  }
  return answer;
}

/** One list missing is better than no page. */
const orElse = <T>(answer: Promise<T>, fallback: T): Promise<T> => answer.catch(() => fallback);

async function loadList(source: Source, mediaType: MediaType, plan: ListPlan, day: string) {
  const avoid = await once(source, 'keywords', () => source.keywordIds(AVOID_KEYWORDS));
  // With “or” between them, having any one is enough to be left out.
  const without: Record<string, string> = avoid.length ? { without_keywords: avoid.join('|') } : {};
  const results = await Promise.all(
    plan.queries.map((query, index) =>
      orElse(
        once(source, `${day} ${mediaType} ${plan.id} ${index}`, () =>
          source.discover(mediaType, { ...without, ...query }, plan.pages),
        ),
        [] as ProviderSearchResult[],
      ),
    ),
  );
  return { plan, results };
}

export interface DiscoverInput {
  mediaType: MediaType;
  items: LibraryItem[];
  marks: Marks;
  day: string;
}

/** Personal picks and the best rated titles: enough for Home, with few requests. */
export async function loadPicks(
  source: Source,
  { mediaType, items, marks, day }: DiscoverInput,
): Promise<Pick<DiscoverData, 'seeds' | 'lists'>> {
  const essentials = listPlans(mediaType, day).filter((plan) => plan.id === 'essentials');
  const [seeds, lists] = await Promise.all([
    Promise.all(
      pickSeeds(items, marks, mediaType, day).map(async (seed) => ({
        seed,
        results: await orElse(
          once(source, `${day} ${seed.key}`, () =>
            source.recommendations(seed.providerId, mediaType),
          ),
          [] as ProviderSearchResult[],
        ),
      })),
    ),
    Promise.all(essentials.map((plan) => loadList(source, mediaType, plan, day))),
  ]);
  return { seeds, lists };
}

export function loadSagas(source: Source): Promise<SagaResult[]> {
  return once(source, 'sagas', async () => {
    const found = await Promise.all(
      GREAT_SAGAS.map((name) => orElse(source.findSaga(name), undefined)),
    );
    const sagas = found.filter((saga): saga is SagaResult => Boolean(saga));
    if (sagas.length === 0) throw new Error('No sagas');
    return sagas;
  });
}

export async function loadDiscover(source: Source, input: DiscoverInput): Promise<DiscoverData> {
  const { mediaType, day } = input;
  const rest = listPlans(mediaType, day).filter((plan) => plan.id !== 'essentials');
  const [picks, lists, sagas] = await Promise.all([
    loadPicks(source, input),
    Promise.all(rest.map((plan) => loadList(source, mediaType, plan, day))),
    mediaType === 'movie' ? orElse(loadSagas(source), []) : [],
  ]);
  const all = { seeds: picks.seeds, lists: [...picks.lists, ...lists], sagas };
  if (all.lists.every((list) => list.results.every((r) => r.length === 0))) {
    // Nothing at all: let the real reason (no connection, bad key) come out.
    await source.discover(mediaType, {}, 1);
  }
  return all;
}

/** The titles most people know, to say quickly which ones have been seen. */
export function loadFamous(
  source: Source,
  mediaType: MediaType,
  page: number,
): Promise<ProviderSearchResult[]> {
  return once(source, `famous ${mediaType} ${page}`, () =>
    source.discover(mediaType, { sort_by: 'vote_count.desc', page: String(page) }, 1),
  );
}
