import Dexie, { type Table } from 'dexie';
import type { AppSettings, LibraryItem, UpdateEvent } from '../domain/types';

/**
 * Local IndexedDB database.
 *
 * The schema is explicitly versioned. Add a new `.version(n)` block (never edit
 * an existing one) and provide an `upgrade` callback for data migrations.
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

    // v2 — local metadata-update events (release/new-episode/new-season badges).
    this.version(2).stores({
      items: 'localId, mediaType, trackingState, provider, addedAt, lastActivityAt',
      settings: 'id',
      updates: 'id, localId, createdAt, seen',
    });
  }
}

export const db = new BackLogdDatabase();

export const SCHEMA_VERSION = 2;
