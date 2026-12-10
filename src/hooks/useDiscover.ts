import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { libraryRepository } from '../db/repository';
import { buildRows, type DiscoverData } from '../domain/discover';
import { markKey, type Mark, type Marks } from '../domain/marks';
import type { MediaType } from '../domain/types';
import type { TmdbProvider } from '../providers/tmdb';
import type { ProviderSearchResult, SagaResult } from '../providers/types';
import { loadDiscover, loadPicks } from '../services/discover';
import { todayIsoDate } from '../utils/time';
import { useI18n } from '../i18n/useI18n';
import { useAllItems } from './useLibrary';
import { useOnlineStatus } from './useOnlineStatus';

/** The last ones read, so a page the user comes back to is complete at once. */
let latestMarks: Marks | undefined;

/** Titles the user has marked without adding them to the library. */
export function useMarks(): Marks | undefined {
  return useLiveQuery(
    async () => {
      latestMarks = await libraryRepository.getMarks();
      return latestMarks;
    },
    [],
    latestMarks,
  );
}

const stamp = (keys: string[], state: Mark['state']): Marks => {
  const at = new Date().toISOString();
  return Object.fromEntries(keys.map((key) => [key, { state, at }]));
};

export function useMarkActions() {
  const toast = useToast();
  const { t } = useI18n();
  const { tmdb } = useSettings();
  return useMemo(
    () => ({
      set: (keys: string[], state: Mark['state']) => libraryRepository.setMarks(stamp(keys, state)),

      /** Marks a title and offers the way back. */
      async mark(result: ProviderSearchResult, state: 'seen' | 'hidden') {
        const key = markKey(result);
        await libraryRepository.setMarks(stamp([key], state));
        toast(
          t(state === 'seen' ? 'markedSeen' : 'markedHidden', { title: result.metadata.title }),
          {
            label: t('undo'),
            run: () => void libraryRepository.setMarks(stamp([key], 'none')),
          },
        );
      },

      /** A whole saga at once: every part that is out. */
      async setSaga(saga: SagaResult, state: 'seen' | 'none') {
        const { parts } = await tmdb.getSaga(saga.id);
        const out = parts.filter((part) => part.metadata.releaseState === 'released');
        await libraryRepository.setMarks(stamp([saga.id, ...out.map(markKey)], state));
      },
    }),
    [toast, t, tmdb],
  );
}

type Scope = 'all' | 'picks';

interface Loaded {
  tmdb: TmdbProvider;
  day: string;
  data: DiscoverData;
}

/** Kept so that coming back from a title finds the same rows in the same place. */
const latest = new Map<string, Loaded>();

/**
 * Rows to discover. What they start from stays the same until `renew`, so
 * marking one title takes it away without shuffling the rest.
 */
export function useDiscover(mediaType: MediaType, scope: Scope = 'all') {
  const { tmdb, loading } = useSettings();
  const online = useOnlineStatus();
  const items = useAllItems();
  const marks = useMarks();
  const day = todayIsoDate();
  const key = `${scope} ${mediaType}`;
  const [version, setVersion] = useState(0);
  const [error, setError] = useState<string>();

  const known = latest.get(key);
  const current = known?.tmdb === tmdb && known.day === day ? known.data : undefined;
  const ready = !loading && online && tmdb.isConfigured() && Boolean(items && marks);

  useEffect(() => {
    if (!ready || current || !items || !marks) return undefined;
    let active = true;
    setError(undefined);
    const input = { mediaType, items, marks, day };
    const answer: Promise<DiscoverData> =
      scope === 'all'
        ? loadDiscover(tmdb, input)
        : loadPicks(tmdb, input).then((picks) => ({ ...picks, sagas: [] }));
    answer
      .then((data) => {
        latest.set(key, { tmdb, day, data });
        if (active) setVersion((v) => v + 1);
      })
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : ''));
    return () => {
      active = false;
    };
  }, [ready, current, items, marks, mediaType, scope, tmdb, day, key, version]);

  const rows = useMemo(
    () => (current && items && marks ? buildRows(current, items, marks) : undefined),
    [current, items, marks],
  );
  const sagas = useMemo(
    () =>
      (current?.sagas ?? []).filter((saga) => !marks?.[saga.id] || marks[saga.id].state === 'none'),
    [current, marks],
  );
  const renew = () => {
    latest.clear();
    setVersion((v) => v + 1);
  };
  return { rows, sagas, marks, error, renew };
}
