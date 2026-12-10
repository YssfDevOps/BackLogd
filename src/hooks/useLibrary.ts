import { useLiveQuery } from 'dexie-react-hooks';
import { libraryRepository } from '../db/repository';
import type { LibraryItem } from '../domain/types';

/** The last list read, so moving between pages paints at once instead of blinking. */
let latest: LibraryItem[] | undefined;

/** Reactive list of every show and movie (undefined while loading). */
export function useAllItems(): LibraryItem[] | undefined {
  return useLiveQuery(
    async () => {
      latest = await libraryRepository.all();
      return latest;
    },
    [],
    latest,
  );
}

/** One title: undefined while loading, null when it does not exist. */
export function useItem(localId: string | undefined): LibraryItem | null | undefined {
  return useLiveQuery(
    async () => (localId ? ((await libraryRepository.get(localId)) ?? null) : null),
    [localId],
    latest?.find((item) => item.localId === localId),
  );
}
