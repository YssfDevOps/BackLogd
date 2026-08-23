import Dexie, { type Table } from 'dexie';
import type { AppSettings, LibraryItem } from '../domain/types';

/**
 * Local IndexedDB database.
 *
 * The schema is explicitly versioned. Add a new `.version(n)` block (never edit
 * an existing one) and provide an `upgrade` callback for data migrations.
 */
export class BackLogdDatabase extends Dexie {
  items!: Table<LibraryItem, string>;
  settings!: Table<AppSettings, string>;

  constructor(name = 'backlogd') {
    super(name);

    // v1 — initial schema.
    this.version(1).stores({
      items: 'localId, mediaType, trackingState, provider, addedAt, lastActivityAt',
      settings: 'id',
    });
  }
}

export const db = new BackLogdDatabase();

export const SCHEMA_VERSION = 1;
