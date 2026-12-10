import { useCallback, useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/database';
import { libraryRepository } from '../db/repository';
import { refreshLibrary, type RefreshResult } from '../services/refresh';
import { useSettings } from '../context/SettingsContext';
import { REFRESH_TTL_HOURS } from '../domain/types';

// Module-level guard so the automatic refresh runs at most once per app load
// (React StrictMode intentionally double-invokes effects in development).
let startedAutoRefresh = false;

/** News the user has not dismissed yet, newest first. */
export function useNews(limit = 6) {
  return useLiveQuery(async () => {
    const unseen = await db.updates
      .filter((u) => !u.seen && (u.kind === 'released' || u.kind === 'new-season'))
      .toArray();
    return unseen.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }, [limit]);
}

/** Kicks off a TTL-bounded background metadata refresh once, on first load. */
export function useAutoRefresh(): void {
  const { tmdb, loading } = useSettings();
  useEffect(() => {
    if (loading || startedAutoRefresh) return;
    if (!navigator.onLine || !tmdb.isConfigured()) return;
    startedAutoRefresh = true;
    refreshLibrary(libraryRepository, tmdb, { ttlHours: REFRESH_TTL_HOURS }).catch(() => {
      // Refresh is best-effort; the library keeps working with cached data.
    });
  }, [loading, tmdb]);
}

/** Manual "update everything now" action for Settings. */
export function useManualRefresh() {
  const { tmdb } = useSettings();
  const [running, setRunning] = useState(false);

  const run = useCallback(async (): Promise<RefreshResult> => {
    setRunning(true);
    try {
      return await refreshLibrary(libraryRepository, tmdb, {
        ttlHours: REFRESH_TTL_HOURS,
        force: true,
      });
    } finally {
      setRunning(false);
    }
  }, [tmdb]);

  return { run, running };
}
