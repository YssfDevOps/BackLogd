import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { libraryRepository } from '../db/repository';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../i18n/useI18n';
import { buildLibraryItem, mergeMetadata } from '../domain/media';
import { findExistingDuplicate } from '../domain/duplicates';
import { nextToWatch } from '../domain/episodes';
import { markMovieWatched, setTrackingState, watchNext } from '../domain/progress';
import type { LibraryItem } from '../domain/types';
import type { ProviderSearchResult } from '../providers/types';

function reasonOf(err: unknown): string {
  return err instanceof Error ? err.message : '';
}

/** Everything the interface can do to a title. Changes to progress can be undone. */
export function useTitleActions() {
  const { tmdb } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const { t, code } = useI18n();

  return useMemo(() => {
    const offerUndo = (message: string, item: LibraryItem) =>
      toast(message, { label: t('undo'), run: () => void libraryRepository.restore(item) });

    const change = async (item: LibraryItem, changes: Partial<LibraryItem>, message?: string) => {
      await libraryRepository.update(item.localId, changes);
      if (message) offerUndo(message, item);
    };

    const fullMetadata = async (result: ProviderSearchResult) => {
      try {
        return mergeMetadata(
          result.metadata,
          await tmdb.getDetails(result.providerId, result.mediaType),
        );
      } catch {
        // The search data is enough; the next refresh fills in the rest.
        return result.metadata;
      }
    };

    /** Adds a search result, or returns the one already in the library. */
    const insert = async (result: ProviderSearchResult, seen: boolean): Promise<LibraryItem> => {
      const existing =
        (await libraryRepository.findByProvider('tmdb', result.providerId, result.mediaType)) ??
        // Only a hand-made entry can be the same title under another id.
        findExistingDuplicate(
          (await libraryRepository.all()).filter((i) => i.provider === 'manual'),
          result,
        );
      if (existing) return existing;
      let item = buildLibraryItem({
        mediaType: result.mediaType,
        provider: 'tmdb',
        providerId: result.providerId,
        metadata: await fullMetadata(result),
      });
      if (seen) item = { ...item, ...setTrackingState(item, 'completed') };
      await libraryRepository.add(item);
      return item;
    };

    return {
      change,

      /** Ticks off the next episode, or the movie. */
      async advance(item: LibraryItem) {
        const title = item.metadata.title;
        if (item.mediaType === 'movie') {
          await change(item, markMovieWatched(item), t('markedWatched', { title }));
          return;
        }
        const next = nextToWatch(item);
        if (!next) return;
        await change(item, watchNext(item), t('markedEpisode', { title, code: code(item, next) }));
      },

      async add(result: ProviderSearchResult, seen = false) {
        try {
          const item = await insert(result, seen);
          toast(t('added', { title: item.metadata.title }), {
            label: t('open'),
            run: () => void navigate(`/title/${item.localId}`),
          });
        } catch (err) {
          toast(t('addFailed', { reason: reasonOf(err) }));
        }
      },

      async addMany(results: ProviderSearchResult[]) {
        try {
          for (const result of results) await insert(result, false);
          toast(t('addedMany', { n: results.length }));
        } catch (err) {
          toast(t('addFailed', { reason: reasonOf(err) }));
        }
      },

      async remove(item: LibraryItem) {
        await libraryRepository.remove(item.localId);
        offerUndo(t('removed', { title: item.metadata.title }), item);
      },

      async refresh(item: LibraryItem) {
        if (item.provider !== 'tmdb' || !item.providerId) return;
        try {
          const fresh = await tmdb.getDetails(item.providerId, item.mediaType, item.metadata);
          await libraryRepository.patchMetadata(
            item.localId,
            mergeMetadata(item.metadata, fresh),
            new Date().toISOString(),
          );
          toast(t('updated'));
        } catch (err) {
          toast(t('updateFailed', { reason: reasonOf(err) }));
        }
      },
    };
  }, [tmdb, toast, navigate, t, code]);
}
