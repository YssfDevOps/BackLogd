import { mergeLibraryItems, preferKeep } from './duplicates';
import type { ActivityLogEntry, LibraryItem } from './types';

/**
 * What each title looked like when this device last synced, by id. It tells a
 * title that was deleted here from one that was added there.
 */
export type SyncBase = Record<string, string>;

/** From this many titles on, an empty library looks like lost data, not like a decision. */
const SUSPICIOUS_LOSS = 3;

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined && v !== null && !(Array.isArray(v) && v.length === 0))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => [k, canonical(v)]),
  );
}

/** 53-bit string hash (cyrb53). */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export function fingerprint(value: unknown): string {
  return hash(JSON.stringify(canonical(value)));
}

/** Only what belongs to the user: TMDB data changes on its own on every device. */
export function itemFingerprint(item: LibraryItem): string {
  return fingerprint({
    ...item,
    localId: undefined,
    metadata: undefined,
    lastProviderRefreshAt: undefined,
  });
}

export function baseOf(items: LibraryItem[]): SyncBase {
  return Object.fromEntries(items.map((i) => [i.localId, itemFingerprint(i)]));
}

export function sameBase(a: SyncBase, b: SyncBase): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((k) => a[k] === b[k]);
}

function joinLogs(a: ActivityLogEntry[] = [], b: ActivityLogEntry[] = []): ActivityLogEntry[] {
  const seen = new Map([...a, ...b].map((e) => [`${e.at}|${e.kind}`, e]));
  return [...seen.values()].sort((x, y) => x.at.localeCompare(y.at));
}

/** Two libraries that never met: nobody's progress, rating or notes may get lost. */
function combine(a: LibraryItem, b: LibraryItem): LibraryItem {
  const keep = preferKeep(a, b);
  const drop = keep === a ? b : a;
  return {
    ...mergeLibraryItems(keep, keep.notes === drop.notes ? { ...drop, notes: undefined } : drop),
    activityLog: joinLogs(a.activityLog, b.activityLog),
    lastActivityAt: a.lastActivityAt > b.lastActivityAt ? a.lastActivityAt : b.lastActivityAt,
  };
}

/** Changed on both sides since the last sync: the latest change stays. */
function newest(a: LibraryItem, b: LibraryItem): LibraryItem {
  return {
    ...(a.lastActivityAt >= b.lastActivityAt ? a : b),
    activityLog: joinLogs(a.activityLog, b.activityLog),
  };
}

function withFreshMetadata(item: LibraryItem, a: LibraryItem, b: LibraryItem): LibraryItem {
  const fresh = (a.lastProviderRefreshAt ?? '') >= (b.lastProviderRefreshAt ?? '') ? a : b;
  return {
    ...item,
    metadata: fresh.metadata,
    lastProviderRefreshAt: fresh.lastProviderRefreshAt,
  };
}

const identity = (i: LibraryItem) =>
  i.providerId ? `${i.provider}|${i.mediaType}|${i.providerId}` : undefined;

/** Brings two copies of the library together, title by title. */
export function mergeLibraries(
  local: LibraryItem[],
  remote: LibraryItem[],
  knownBase: SyncBase | undefined,
): LibraryItem[] {
  const lost =
    Object.keys(knownBase ?? {}).length >= SUSPICIOUS_LOSS &&
    (local.length === 0 || remote.length === 0);
  const base = lost ? {} : (knownBase ?? {});

  const remoteIds = new Set(remote.map((i) => i.localId));
  const localById = new Map(local.map((i) => [i.localId, i]));
  // The same title added on two devices can have two ids; the shared copy's id stays.
  const unpaired = new Map<string, LibraryItem>();
  for (const item of local) {
    const key = identity(item);
    if (key && !remoteIds.has(item.localId) && !unpaired.has(key)) unpaired.set(key, item);
  }

  const out: LibraryItem[] = [];
  const handled = new Set<string>();
  for (const theirs of remote) {
    const key = identity(theirs);
    let mine = localById.get(theirs.localId);
    if (!mine && key) {
      mine = unpaired.get(key);
      unpaired.delete(key);
    }
    const before = base[theirs.localId];
    const theirPrint = itemFingerprint(theirs);
    if (!mine) {
      // Deleted here, unless it is new or has changed there since.
      if (before !== theirPrint) out.push(theirs);
      continue;
    }
    handled.add(mine.localId);
    const myPrint = itemFingerprint(mine);
    let result: LibraryItem;
    if (myPrint === theirPrint || before === theirPrint) result = mine;
    else if (before === myPrint) result = theirs;
    else result = before === undefined ? combine(mine, theirs) : newest(mine, theirs);
    out.push({ ...withFreshMetadata(result, mine, theirs), localId: theirs.localId });
  }
  for (const mine of local) {
    if (handled.has(mine.localId)) continue;
    // Deleted there, unless it is new or has changed here since.
    if (base[mine.localId] !== itemFingerprint(mine)) out.push(mine);
  }
  return out;
}
