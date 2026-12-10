import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BackLogdDatabase } from '../db/database';
import { LibraryRepository } from '../db/repository';
import { buildLibraryItem } from '../domain/media';
import { connectSync, hasLocalChanges, listVersions, readVersion, syncNow } from './sync';

/** Just enough of GitHub: one file, with its versions. */
function fakeGitHub() {
  const state = {
    versions: [] as string[],
    isPrivate: true,
    status: 0,
    beforeWrite: undefined as undefined | (() => Promise<void>),
  };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const { pathname, searchParams } = new URL(url);
    if (state.status) return reply(state.status, {});
    if (pathname === '/user') return reply(200, { login: 'me' });
    if (pathname === '/repos/me/backlogd-data') return reply(200, { private: state.isPrivate });
    if (pathname.endsWith('/commits')) {
      const commits = state.versions.map((_, i) => ({
        sha: String(i + 1),
        commit: { message: `${i} titles`, committer: { date: `2026-01-0${i + 1}T12:00:00Z` } },
      }));
      return reply(200, commits.reverse());
    }
    if (init.method === 'PUT') {
      const hook = state.beforeWrite;
      state.beforeWrite = undefined;
      await hook?.();
      const body = JSON.parse(String(init.body)) as { content: string; sha?: string };
      const current = state.versions.length ? String(state.versions.length) : undefined;
      if (body.sha !== current) return reply(409, {});
      state.versions.push(body.content);
      return reply(200, {});
    }
    const version = Number(searchParams.get('ref') ?? state.versions.length);
    if (!version) return reply(404, {});
    return reply(200, { sha: String(version), content: state.versions[version - 1] });
  });
  return state;
}

const device = () =>
  new LibraryRepository(new BackLogdDatabase(`sync-${Math.random().toString(36).slice(2)}`));
const movie = (id: string) =>
  buildLibraryItem({
    mediaType: 'movie',
    provider: 'tmdb',
    providerId: id,
    metadata: { title: `Película 映画 ${id}`, genres: [], releaseState: 'released' },
  });
const titles = async (repo: LibraryRepository) =>
  (await repo.all()).map((i) => i.metadata.title).sort();

describe('sync between two devices', () => {
  let github: ReturnType<typeof fakeGitHub>;
  let pc: LibraryRepository;
  let phone: LibraryRepository;

  beforeEach(async () => {
    github = fakeGitHub();
    pc = device();
    phone = device();
    await pc.add(movie('1'));
    await connectSync('key', pc);
    await connectSync('key', phone);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('brings the library to a new device', async () => {
    expect(await titles(phone)).toEqual(['Película 映画 1']);
    expect(await hasLocalChanges(phone)).toBe(false);
    expect(github.versions).toHaveLength(1);
  });

  it('carries changes, marks and deletions both ways', async () => {
    const [item] = await phone.all();
    await phone.update(item.localId, { trackingState: 'completed' });
    await phone.setMarks({ 'movie-9': { state: 'seen', at: '2026-01-01' } });
    expect(await hasLocalChanges(phone)).toBe(true);
    await syncNow(phone);
    await syncNow(pc);
    expect((await pc.all())[0].trackingState).toBe('completed');
    expect(await pc.getMarks()).toHaveProperty('movie-9');
    await pc.remove(item.localId);
    await syncNow(pc);
    await syncNow(phone);
    expect(await phone.all()).toEqual([]);
  });

  it('merges again when the other device saves in between', async () => {
    await pc.add(movie('2'));
    await phone.add(movie('3'));
    github.beforeWrite = () => syncNow(phone);
    await syncNow(pc);
    await syncNow(phone);
    expect(await titles(pc)).toHaveLength(3);
    expect(await titles(phone)).toEqual(await titles(pc));
  });

  it('keeps what is marked while it is saving', async () => {
    await pc.add(movie('2'));
    github.beforeWrite = async () => void (await pc.add(movie('3')));
    await syncNow(pc);
    expect(await hasLocalChanges(pc)).toBe(true);
    await syncNow(pc);
    await syncNow(phone);
    expect(await titles(phone)).toHaveLength(3);
  });

  it('does not save a version when only TMDB data changed', async () => {
    const [item] = await pc.all();
    await pc.patchMetadata(item.localId, { ...item.metadata, title: 'Other' }, '2027-01-01');
    await syncNow(pc);
    expect(github.versions).toHaveLength(1);
  });

  it('lists and reads earlier versions', async () => {
    await pc.add(movie('2'));
    await syncNow(pc);
    expect((await listVersions(pc)).map((v) => v.ref)).toEqual(['2', '1']);
    expect((await readVersion('1', pc)).items).toHaveLength(1);
  });

  it('touches nothing when the key stops working or the file is damaged', async () => {
    github.status = 401;
    await expect(syncNow(pc)).rejects.toMatchObject({ kind: 'key' });
    expect((await pc.getSync())?.problem).toBe('key');
    github.status = 0;
    github.versions.push(btoa('{"app":'));
    await expect(syncNow(pc)).rejects.toMatchObject({ kind: 'file' });
    expect(await titles(pc)).toHaveLength(1);
    expect(github.versions).toHaveLength(2);
  });

  it('refuses a public repository', async () => {
    github.isPrivate = false;
    const other = device();
    await expect(connectSync('key', other)).rejects.toMatchObject({ kind: 'public' });
    expect(await other.getSync()).toBeUndefined();
  });
});
