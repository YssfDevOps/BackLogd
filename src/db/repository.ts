import type { Table } from 'dexie';
import { db, type BackLogdDatabase } from './database';
import type { Marks } from '../domain/marks';
import { fingerprint, type SyncBase } from '../domain/sync';
import type { SyncProblem } from '../providers/github';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type LibraryItem,
  type MediaType,
  type ProviderMetadata,
  type UpdateEvent,
} from '../domain/types';

/**
 * The connection with the shared copy. It sits in the same database as the
 * library on purpose: if the browser ever drops one it drops both, so missing
 * titles cannot be mistaken for deleted ones.
 */
export interface SyncLink {
  id: 'sync';
  token: string;
  /** owner/name */
  repo: string;
  base?: SyncBase;
  marksPrint?: string;
  lastSyncAt?: string;
  problem?: SyncProblem;
}

interface MarksRow {
  id: 'marks';
  marks: Marks;
}

interface Snapshot {
  items: LibraryItem[];
  marks: Marks;
}

/**
 * Repository / service layer over IndexedDB. The UI depends on this abstraction
 * rather than on Dexie directly, so the storage engine can be swapped later.
 */
export class LibraryRepository {
  constructor(private readonly database: BackLogdDatabase = db) {}

  async all(): Promise<LibraryItem[]> {
    return this.database.items.where('mediaType').anyOf('tv', 'movie').toArray();
  }

  async get(localId: string): Promise<LibraryItem | undefined> {
    return this.database.items.get(localId);
  }

  async add(item: LibraryItem): Promise<string> {
    return this.database.items.add(item);
  }

  /** Puts an item back exactly as it was (undo). */
  async restore(item: LibraryItem): Promise<void> {
    await this.database.items.put(item);
  }

  /** Swaps the whole library in one transaction: it all lands or nothing changes. */
  async replaceAll(items: LibraryItem[]): Promise<void> {
    await this.database.transaction('rw', this.database.items, async () => {
      await this.database.items.clear();
      await this.database.items.bulkPut(items);
    });
  }

  /** Updates only user-owned fields; provider metadata is patched separately. */
  async update(localId: string, changes: Partial<LibraryItem>): Promise<void> {
    await this.database.items.update(localId, {
      ...changes,
      lastActivityAt: new Date().toISOString(),
    });
  }

  /**
   * Patches provider-owned metadata from a refresh. Deliberately does NOT touch
   * `lastActivityAt` (that reflects user activity, not background refreshes).
   */
  async patchMetadata(
    localId: string,
    metadata: ProviderMetadata,
    refreshedAt: string,
  ): Promise<void> {
    await this.database.items.update(localId, {
      metadata,
      lastProviderRefreshAt: refreshedAt,
    });
  }

  async remove(localId: string): Promise<void> {
    await this.database.items.delete(localId);
  }

  async clearAll(): Promise<void> {
    await this.database.items.clear();
  }

  /**
   * Detects whether an item from a provider is already tracked, to prevent
   * accidental duplicate additions.
   */
  async findByProvider(
    provider: LibraryItem['provider'],
    providerId: string | undefined,
    mediaType: MediaType,
  ): Promise<LibraryItem | undefined> {
    if (!providerId) return undefined;
    const candidates = await this.database.items.where('mediaType').equals(mediaType).toArray();
    return candidates.find((i) => i.provider === provider && i.providerId === providerId);
  }

  // ----- update events -----

  /** Newest-first cap so the news list cannot grow forever. */
  static readonly MAX_STORED_UPDATES = 24;

  async addUpdates(events: UpdateEvent[]): Promise<void> {
    if (events.length === 0) return;
    await this.database.updates.bulkPut(events);
    const all = await this.database.updates.toArray();
    if (all.length <= LibraryRepository.MAX_STORED_UPDATES) return;
    const extras = all
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(LibraryRepository.MAX_STORED_UPDATES);
    await this.database.updates.bulkDelete(extras.map((u) => u.id));
  }

  async recentUpdates(limit = 30): Promise<UpdateEvent[]> {
    const all = await this.database.updates.toArray();
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, limit);
  }

  /** Removes the news once the user dismisses it. */
  async clearUpdates(): Promise<void> {
    await this.database.updates.clear();
  }

  // ----- settings -----

  async getSettings(): Promise<AppSettings> {
    const existing = await this.database.settings.get('app');
    return { ...DEFAULT_SETTINGS, ...existing, id: 'app' };
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    await this.database.settings.put({ ...settings, id: 'app' });
  }

  // ----- other rows of the settings table, each under its own id -----

  private get rows(): Table<SyncLink | MarksRow, string> {
    return this.database.settings as unknown as Table<SyncLink | MarksRow, string>;
  }

  async getMarks(): Promise<Marks> {
    return ((await this.rows.get('marks')) as MarksRow | undefined)?.marks ?? {};
  }

  async setMarks(changes: Marks): Promise<void> {
    await this.database.transaction('rw', this.database.settings, async () => {
      await this.rows.put({ id: 'marks', marks: { ...(await this.getMarks()), ...changes } });
    });
  }

  async getSync(): Promise<SyncLink | undefined> {
    return (await this.rows.get('sync')) as SyncLink | undefined;
  }

  async saveSync(link: SyncLink): Promise<void> {
    await this.rows.put(link);
  }

  async clearSync(): Promise<void> {
    await this.rows.delete('sync');
  }

  /** Does nothing if the user disconnected, or changed the key, in the meantime. */
  async patchSync(token: string, changes: Partial<SyncLink>): Promise<void> {
    await this.database.transaction('rw', this.database.settings, async () => {
      const link = await this.getSync();
      if (link?.token === token) await this.rows.put({ ...link, ...changes });
    });
  }

  /** Replaces the library with what `merge` makes of it, writing only what changes. */
  async mergeInto(
    token: string,
    merge: (items: LibraryItem[], marks: Marks, base: SyncBase | undefined) => Snapshot,
  ): Promise<Snapshot | undefined> {
    const { items, settings } = this.database;
    return this.database.transaction('rw', items, settings, async () => {
      const link = await this.getSync();
      if (link?.token !== token) return undefined;
      const before = await this.all();
      const marks = await this.getMarks();
      const after = merge(before, marks, link.base);
      const kept = new Set(after.items.map((i) => i.localId));
      const known = new Map(before.map((i) => [i.localId, fingerprint(i)]));
      const gone = before.map((i) => i.localId).filter((id) => !kept.has(id));
      if (gone.length > 0) await items.bulkDelete(gone);
      const changed = after.items.filter((i) => known.get(i.localId) !== fingerprint(i));
      if (changed.length > 0) await items.bulkPut(changed);
      if (fingerprint(marks) !== fingerprint(after.marks)) {
        await this.rows.put({ id: 'marks', marks: after.marks });
      }
      return after;
    });
  }
}

export const libraryRepository = new LibraryRepository();
