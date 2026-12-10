import { db, type BackLogdDatabase } from './database';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type LibraryItem,
  type MediaType,
  type ProviderMetadata,
  type UpdateEvent,
} from '../domain/types';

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
}

export const libraryRepository = new LibraryRepository();
