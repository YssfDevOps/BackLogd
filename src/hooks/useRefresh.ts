import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { libraryRepository } from '../db/repository';
import { refreshLibrary, type RefreshResult } from '../services/refresh';
import { useSettings } from '../context/SettingsContext';

// Module-level guard so the automatic refresh runs at most once per app load
// (React StrictMode intentionally double-invokes effects in development).
let startedAutoRefresh = false;

export function useUpdates(limit = 30) {
  return useLiveQuery(
    () => db.updates.orderBy('createdAt').reverse().limit(limit).toArray(),
    [limit],
  );
}

/** Home What's new: only items the user has not dismissed yet. */
export function useUnseenUpdates(limit = 8) {
  return useLiveQuery(async () => {
    const unseen = await db.updates.filter((u) => !u.seen).toArray();
    return unseen.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }, [limit]);
}

export function useUnseenUpdateCount(): number {
  return useLiveQuery(() => db.updates.filter((u) => !u.seen).count(), []) ?? 0;
}

/** Kicks off a TTL-bounded background metadata refresh once, on first load. */
export function useAutoRefresh(): void {
  const { settings, registry, loading } = useSettings();
  useEffect(() => {
    if (loading || startedAutoRefresh) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    if (!registry.tmdb.isConfigured() && !registry.rawg.isConfigured()) return;
    startedAutoRefresh = true;
    refreshLibrary(libraryRepository, registry, { ttlHours: settings.refreshTtlHours }).catch(
      () => {
        // Refresh is best-effort; the library keeps working with cached data.
      },
    );
  }, [loading, registry, settings.refreshTtlHours]);
}

/** Manual "refresh everything now" action for the Settings screen. */
export function useManualRefresh() {
  const { settings, registry } = useSettings();
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RefreshResult | null>(null);

  const run = useCallback(async () => {
    setRunning(true);
    try {
      const res = await refreshLibrary(libraryRepository, registry, {
        ttlHours: settings.refreshTtlHours,
        force: true,
      });
      setResult(res);
    } finally {
      setRunning(false);
    }
  }, [registry, settings.refreshTtlHours]);

  return { run, running, result };
}

export function markUpdatesSeen(): Promise<void> {
  return libraryRepository.markUpdatesSeen();
}

export function clearUpdates(): Promise<void> {
  return libraryRepository.clearUpdates();
}
