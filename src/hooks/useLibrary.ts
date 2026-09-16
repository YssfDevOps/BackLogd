import { useCallback, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { libraryRepository } from '../db/repository';
import { mergeProviderMetadata } from '../domain/media';
import { mergeLibraryItems } from '../domain/duplicates';
import type { LibraryItem, MediaType } from '../domain/types';
import { useSettings } from '../context/SettingsContext';

/** Reactive list of all library items (undefined while loading). */
export function useAllItems(): LibraryItem[] | undefined {
  return useLiveQuery(() => db.items.toArray(), []);
}

/** Reactive list filtered by media type. */
export function useItemsByType(mediaType: MediaType): LibraryItem[] | undefined {
  return useLiveQuery(() => db.items.where('mediaType').equals(mediaType).toArray(), [mediaType]);
}

/** Shared mutation helpers: update personal data, remove, and refresh metadata. */
export function useLibraryActions() {
  const { registry } = useSettings();
  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | undefined>();

  const update = useCallback(async (localId: string, changes: Partial<LibraryItem>) => {
    await libraryRepository.update(localId, changes);
  }, []);

  const remove = useCallback(async (localId: string) => {
    await libraryRepository.remove(localId);
  }, []);

  const mergeDuplicates = useCallback(async (keep: LibraryItem, drop: LibraryItem) => {
    const merged = mergeLibraryItems(keep, drop);
    await libraryRepository.update(keep.localId, merged);
    await libraryRepository.remove(drop.localId);
  }, []);

  const refresh = useCallback(
    async (item: LibraryItem) => {
      if (item.provider === 'manual' || !item.providerId) return;
      setRefreshingId(item.localId);
      setRefreshError(undefined);
      try {
        const provider = registry.providerFor(item.mediaType);
        const fresh = await provider.getDetails(item.providerId, item.mediaType);
        const merged = mergeProviderMetadata(item, fresh);
        const changes: Partial<LibraryItem> = {
          metadata: merged.metadata,
          lastProviderRefreshAt: merged.lastProviderRefreshAt,
        };
        // Best-effort game-length estimate (never overwrites the manual override).
        if (item.mediaType === 'game' && item.game && registry.gameLength.isConfigured()) {
          try {
            const estimate = await registry.gameLength.getEstimate(merged.metadata.title);
            if (estimate) changes.game = { ...item.game, lengthEstimate: estimate };
          } catch {
            // Ignore: length data is optional and must not fail a metadata refresh.
          }
        }
        await libraryRepository.update(item.localId, changes);
      } catch (err) {
        setRefreshError(err instanceof Error ? err.message : 'Failed to refresh metadata.');
      } finally {
        setRefreshingId(null);
      }
    },
    [registry],
  );

  return { update, remove, refresh, mergeDuplicates, refreshingId, refreshError };
}
