import type { LibraryRepository } from '../db/repository';
import type { TmdbProvider } from '../providers/tmdb';
import { createLocalId } from '../utils/id';
import { isStale } from '../utils/time';
import { mergeMetadata } from '../domain/media';
import {
  METADATA_VERSION,
  type LibraryItem,
  type ProviderMetadata,
  type UpdateEvent,
} from '../domain/types';

export interface RefreshOptions {
  ttlHours: number;
  /** When true, refresh every provider-backed item regardless of TTL. */
  force?: boolean;
  /** Max concurrent provider requests (rate-limit friendliness). */
  concurrency?: number;
}

export interface RefreshResult {
  attempted: number;
  refreshed: number;
  errors: number;
  events: UpdateEvent[];
}

/**
 * Compares old vs. freshly-fetched provider metadata and produces update events
 * for the news worth interrupting for: something came out, or a new season was
 * announced. New episodes are not news; they show up in Continue watching.
 */
export function detectChanges(item: LibraryItem, fresh: ProviderMetadata): UpdateEvent[] {
  const old = item.metadata;
  const now = new Date().toISOString();
  const base = {
    localId: item.localId,
    mediaType: item.mediaType,
    title: fresh.title || old.title,
    createdAt: now,
    seen: false,
  };
  const events: UpdateEvent[] = [];

  if (old.releaseState !== 'released' && fresh.releaseState === 'released') {
    events.push({
      ...base,
      id: createLocalId(),
      kind: 'released',
      message: `${base.title} is now released.`,
    });
  }
  if ((fresh.totalSeasons ?? 0) > (old.totalSeasons ?? 0)) {
    events.push({
      ...base,
      id: createLocalId(),
      kind: 'new-season',
      message: `${base.title}: a new season is listed (now ${fresh.totalSeasons} seasons).`,
    });
  }
  return events;
}

/** Runs `fn` over `items` with a bounded number of concurrent workers. */
async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const workerCount = Math.max(1, Math.min(limit, items.length));
  const workers = Array.from({ length: workerCount }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Refreshes provider metadata for stale (or all, when forced) provider-backed
 * items. Per-item failures are isolated so an offline/rate-limited provider
 * never breaks the library or aborts the whole refresh. User data is preserved.
 */
export async function refreshLibrary(
  repo: LibraryRepository,
  tmdb: Pick<TmdbProvider, 'getDetails'>,
  options: RefreshOptions,
): Promise<RefreshResult> {
  const all = await repo.all();
  const candidates = all.filter(
    (item) =>
      item.provider !== 'manual' &&
      item.providerId &&
      (options.force ||
        (item.metadata.metadataVersion ?? 0) < METADATA_VERSION ||
        isStale(item.lastProviderRefreshAt, options.ttlHours)),
  );

  let refreshed = 0;
  let errors = 0;
  const allEvents: UpdateEvent[] = [];

  await mapPool(candidates, options.concurrency ?? 3, async (item) => {
    try {
      const fresh = await tmdb.getDetails(item.providerId!, item.mediaType, item.metadata);
      const events = detectChanges(item, fresh);
      const merged = mergeMetadata(item.metadata, fresh);
      await repo.patchMetadata(item.localId, merged, new Date().toISOString());
      allEvents.push(...events);
      refreshed += 1;
    } catch {
      errors += 1;
    }
  });

  await repo.addUpdates(allEvents);

  return { attempted: candidates.length, refreshed, errors, events: allEvents };
}
