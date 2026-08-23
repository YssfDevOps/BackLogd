import { db, type BackLogdDatabase } from './database';
import {
  DEFAULT_SETTINGS,
  type AppSettings,
  type LibraryItem,
  type MediaType,
} from '../domain/types';

/**
 * Repository / service layer over IndexedDB. The UI depends on this abstraction
 * rather than on Dexie directly, so the storage engine can be swapped later.
 */
export class LibraryRepository {
  constructor(private readonly database: BackLogdDatabase = db) {}

  async all(): Promise<LibraryItem[]> {
    return this.database.items.toArray();
  }

  async byType(mediaType: MediaType): Promise<LibraryItem[]> {
    return this.database.items.where('mediaType').equals(mediaType).toArray();
  }

  async get(localId: string): Promise<LibraryItem | undefined> {
    return this.database.items.get(localId);
  }

  async add(item: LibraryItem): Promise<string> {
    return this.database.items.add(item);
  }

  /** Updates only user-owned fields; provider metadata is patched separately. */
  async update(localId: string, changes: Partial<LibraryItem>): Promise<void> {
    await this.database.items.update(localId, {
      ...changes,
      lastActivityAt: new Date().toISOString(),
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

  // ----- settings -----

  async getSettings(): Promise<AppSettings> {
    const existing = await this.database.settings.get('app');
    return existing ?? DEFAULT_SETTINGS;
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    await this.database.settings.put({ ...settings, id: 'app' });
  }
}

export const libraryRepository = new LibraryRepository();
