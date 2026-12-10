import { SCHEMA_VERSION } from '../db/database';
import type { AppSettings, LibraryItem } from '../domain/types';

export interface BackupFile {
  app: 'backlogd';
  schemaVersion: number;
  exportedAt: string;
  items: LibraryItem[];
  /** Settings are exported without secret API keys by default. */
  settings?: Partial<AppSettings>;
}

export interface ImportResult {
  ok: boolean;
  error?: string;
  data?: BackupFile;
}

export function buildBackup(items: LibraryItem[], settings?: AppSettings): BackupFile {
  const safeSettings: Partial<AppSettings> | undefined = settings
    ? { theme: settings.theme }
    : undefined;
  return {
    app: 'backlogd',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    items,
    settings: safeSettings,
  };
}

/** Validates a parsed backup before it is allowed to replace/merge local data. */
export function validateBackup(raw: unknown): ImportResult {
  if (typeof raw !== 'object' || raw === null) {
    return { ok: false, error: 'File is not a valid BackLogd backup (not an object).' };
  }
  const data = raw as Partial<BackupFile>;
  if (data.app !== 'backlogd') {
    return { ok: false, error: 'This file is not a BackLogd backup.' };
  }
  if (typeof data.schemaVersion !== 'number') {
    return { ok: false, error: 'Backup is missing a schema version.' };
  }
  if (data.schemaVersion > SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Backup was created by a newer app version (schema ${data.schemaVersion}).`,
    };
  }
  if (!Array.isArray(data.items)) {
    return { ok: false, error: 'Backup does not contain an items array.' };
  }
  const invalid = data.items.find(
    (i) =>
      typeof i?.localId !== 'string' ||
      typeof i?.mediaType !== 'string' ||
      typeof i?.metadata?.title !== 'string',
  );
  if (invalid) {
    return { ok: false, error: 'Backup contains one or more malformed items.' };
  }
  const items = data.items
    .filter((i) => i.mediaType === 'tv' || i.mediaType === 'movie')
    .map((i) => ({
      ...i,
      tags: i.tags ?? [],
      metadata: { ...i.metadata, genres: i.metadata.genres ?? [] },
    }));
  return { ok: true, data: { ...(data as BackupFile), items } };
}

export function parseBackup(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'File is not valid JSON.' };
  }
  return validateBackup(parsed);
}

export type ImportMode = 'replace' | 'merge';

/**
 * Computes the merged item set. In `merge` mode existing items are
 * preserved and only genuinely new items are added.
 */
export function applyImport(
  existing: LibraryItem[],
  incoming: LibraryItem[],
  mode: ImportMode,
): LibraryItem[] {
  if (mode === 'replace') return incoming;
  const byId = new Map(existing.map((i) => [i.localId, i]));
  const providerKey = (i: LibraryItem) =>
    i.providerId ? `${i.provider}|${i.mediaType}|${i.providerId}` : i.localId;
  const known = new Set(existing.map(providerKey));
  for (const item of incoming) {
    if (!byId.has(item.localId) && !known.has(providerKey(item))) byId.set(item.localId, item);
  }
  return Array.from(byId.values());
}
