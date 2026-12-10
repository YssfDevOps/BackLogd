import Dexie, { type Table } from 'dexie';
import type { AppSettings, LibraryItem, UpdateEvent } from '../domain/types';

/**
 * Local IndexedDB database.
 *
 * The schema is explicitly versioned. Add a new `.version(n)` block (never edit
 * an existing one) and provide an `upgrade` callback for data migrations.
 *
 * Games were dropped from the app without a migration: any old game rows stay
 * untouched in the table and `repository.ts` simply never reads them.
 */
export class BackLogdDatabase extends Dexie {
  items!: Table<LibraryItem, string>;
  settings!: Table<AppSettings, string>;
  updates!: Table<UpdateEvent, string>;

  constructor(name = 'backlogd') {
    super(name);

    // v1 — initial schema.
    this.version(1).stores({
      items: 'localId, mediaType, trackingState, provider, addedAt, lastActivityAt',
      settings: 'id',
    });

    // v2 — local metadata-update events (release/new-season news).
    this.version(2).stores({
      items: 'localId, mediaType, trackingState, provider, addedAt, lastActivityAt',
      settings: 'id',
      updates: 'id, localId, createdAt, seen',
    });
  }
}

export const db = new BackLogdDatabase();

export const SCHEMA_VERSION = 2;
