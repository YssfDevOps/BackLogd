import { useLiveQuery } from 'dexie-react-hooks';
import { libraryRepository } from '../db/repository';
import type { LibraryItem } from '../domain/types';

/** Reactive list of every show and movie (undefined while loading). */
export function useAllItems(): LibraryItem[] | undefined {
  return useLiveQuery(() => libraryRepository.all(), []);
}

/** One title: undefined while loading, null when it does not exist. */
export function useItem(localId: string | undefined): LibraryItem | null | undefined {
  return useLiveQuery(
    async () => (localId ? ((await libraryRepository.get(localId)) ?? null) : null),
    [localId],
  );
}
