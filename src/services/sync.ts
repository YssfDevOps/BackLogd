import { SCHEMA_VERSION } from '../db/database';
import { libraryRepository, type LibraryRepository } from '../db/repository';
import { mergeMarks, type Marks } from '../domain/marks';
import { baseOf, fingerprint, mergeLibraries, sameBase } from '../domain/sync';
import type { LibraryItem } from '../domain/types';
import { GitHubStore, SyncError, type RemoteVersion } from '../providers/github';
import { parseBackup, type BackupFile } from '../utils/backup';
import { todayIsoDate } from '../utils/time';

const ATTEMPTS = 4;

type SharedFile = BackupFile & { marks?: Marks };

/** A normal copy with one title per line, so each version in GitHub only adds what changed. */
function serialize(items: LibraryItem[], marks: Marks): string {
  const head = { app: 'backlogd', schemaVersion: SCHEMA_VERSION, exportedAt: new Date(), marks };
  const rows = [...items]
    .sort((a, b) => (a.localId < b.localId ? -1 : 1))
    .map((item) => JSON.stringify(item));
  return `${JSON.stringify(head).slice(0, -1)},"items":[\n${rows.join(',\n')}\n]}\n`;
}

function parse(text: string): SharedFile {
  const result = parseBackup(text);
  if (!result.data) throw new SyncError('file');
  return result.data;
}

async function attempt(repo: LibraryRepository): Promise<void> {
  const link = await repo.getSync();
  if (!link) return;
  const store = new GitHubStore(link.token, link.repo);
  const file = await store.read();
  const remote = file ? parse(file.text) : undefined;

  // Reading, merging and saving in one transaction: nothing marked meanwhile is lost.
  const merged = await repo.mergeInto(link.token, (items, marks, base) => ({
    // Without a shared copy there is nothing to compare with: upload everything.
    items: remote ? mergeLibraries(items, remote.items, base) : items,
    marks: mergeMarks(marks, remote?.marks ?? {}),
  }));
  if (!merged) return;

  const base = baseOf(merged.items);
  const marksPrint = fingerprint(merged.marks);
  const current =
    remote &&
    sameBase(base, baseOf(remote.items)) &&
    marksPrint === fingerprint(remote.marks ?? {});
  if (!current) {
    const text = serialize(merged.items, merged.marks);
    await store.write(text, `${merged.items.length} titles`, file?.sha);
  }
  await repo.patchSync(link.token, {
    base,
    marksPrint,
    lastSyncAt: new Date().toISOString(),
    problem: undefined,
  });
}

async function run(repo: LibraryRepository): Promise<void> {
  for (let left = ATTEMPTS; ; left--) {
    try {
      await attempt(repo);
      return;
    } catch (err) {
      // Another device saved in between: read again and merge with that.
      if (err instanceof SyncError && err.kind === 'conflict' && left > 1) continue;
      throw err;
    }
  }
}

/** One at a time, also between tabs. */
function exclusive(task: () => Promise<void>): Promise<void> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return locks ? locks.request('backlogd-sync', task) : task();
}

export async function syncNow(repo = libraryRepository): Promise<void> {
  const link = await repo.getSync();
  if (!link) return;
  try {
    await exclusive(() => run(repo));
  } catch (err) {
    const problem = err instanceof SyncError ? err.kind : 'unknown';
    // No connection is not something the user has to fix.
    if (problem !== 'network') await repo.patchSync(link.token, { problem });
    throw err;
  }
}

export async function connectSync(token: string, repo = libraryRepository): Promise<void> {
  const store = await GitHubStore.open(token);
  await repo.saveSync({ id: 'sync', token, repo: store.repo });
  try {
    await syncNow(repo);
  } catch (err) {
    await repo.clearSync();
    throw err;
  }
}

export async function hasLocalChanges(repo = libraryRepository): Promise<boolean> {
  const link = await repo.getSync();
  if (!link) return false;
  return (
    !sameBase(baseOf(await repo.all()), link.base ?? {}) ||
    fingerprint(await repo.getMarks()) !== link.marksPrint
  );
}

/** The last version of each day, newest first. */
export async function listVersions(repo = libraryRepository): Promise<RemoteVersion[]> {
  const link = await repo.getSync();
  if (!link) return [];
  const days = new Map<string, RemoteVersion>();
  for (const version of await new GitHubStore(link.token, link.repo).versions()) {
    const day = todayIsoDate(new Date(version.at));
    if (!days.has(day)) days.set(day, version);
  }
  return [...days.values()];
}

export async function readVersion(ref: string, repo = libraryRepository): Promise<BackupFile> {
  const link = await repo.getSync();
  const file = link && (await new GitHubStore(link.token, link.repo).read(ref));
  if (!file) throw new SyncError('file');
  return parse(file.text);
}
