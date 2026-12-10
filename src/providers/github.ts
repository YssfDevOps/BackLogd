/**
 * The shared copy of the library: one file in a private GitHub repository of
 * the user. GitHub keeps every earlier version of it.
 */
const API = 'https://api.github.com';
export const SYNC_REPO = 'backlogd-data';
const FILE = 'library.json';

export type SyncProblem =
  'key' | 'repo' | 'public' | 'write' | 'conflict' | 'network' | 'file' | 'unknown';

export class SyncError extends Error {
  constructor(readonly kind: SyncProblem) {
    super(kind);
    this.name = 'SyncError';
  }
}

export interface RemoteFile {
  sha: string;
  text: string;
}

export interface RemoteVersion {
  ref: string;
  at: string;
  titles?: number;
}

function encode(text: string): string {
  let binary = '';
  const bytes = new TextEncoder().encode(text);
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function decode(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0)));
}

export class GitHubStore {
  constructor(
    private readonly token: string,
    readonly repo: string,
  ) {}

  /** Finds the user's repository and refuses one that others could read. */
  static async open(token: string): Promise<GitHubStore> {
    const { login } = await new GitHubStore(token, '').json<{ login: string }>('/user');
    const store = new GitHubStore(token, `${login}/${SYNC_REPO}`);
    await store.checkPrivate();
    return store;
  }

  private async checkPrivate(): Promise<void> {
    const info = await this.json<{ private: boolean }>(`/repos/${this.repo}`);
    if (!info.private) throw new SyncError('public');
  }

  private async request(path: string, init?: RequestInit): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(API + path, {
        // Browsers may reuse GitHub's answers for a minute: always ask if they are current.
        cache: 'no-cache',
        ...init,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${this.token}`,
        },
      });
    } catch {
      throw new SyncError('network');
    }
    if (res.status === 401) throw new SyncError('key');
    if (res.status === 429 || res.status >= 500) throw new SyncError('network');
    if (res.status === 403) {
      throw new SyncError(res.headers.get('x-ratelimit-remaining') === '0' ? 'network' : 'write');
    }
    return res;
  }

  private async json<T>(path: string): Promise<T> {
    const res = await this.request(path);
    if (res.status === 404) throw new SyncError('repo');
    if (!res.ok) throw new SyncError('unknown');
    return (await res.json()) as T;
  }

  /** Undefined when there is nothing saved yet. */
  async read(ref?: string): Promise<RemoteFile | undefined> {
    const query = ref ? `?ref=${encodeURIComponent(ref)}` : '';
    const res = await this.request(`/repos/${this.repo}/contents/${FILE}${query}`);
    if (res.status === 404) {
      // An empty repository, or one the key cannot see any more.
      await this.checkPrivate();
      return undefined;
    }
    if (!res.ok) throw new SyncError('unknown');
    const file = (await res.json()) as { sha: string; content?: string };
    // Over 1 MB the content comes apart.
    const content =
      file.content ||
      (await this.json<{ content: string }>(`/repos/${this.repo}/git/blobs/${file.sha}`)).content;
    return { sha: file.sha, text: decode(content) };
  }

  /** Fails with `conflict` when another device saved since `sha` was read. */
  async write(text: string, message: string, sha?: string): Promise<void> {
    const res = await this.request(`/repos/${this.repo}/contents/${FILE}`, {
      method: 'PUT',
      body: JSON.stringify({ message, content: encode(text), sha }),
    });
    if (res.status === 409 || res.status === 422) throw new SyncError('conflict');
    if (res.status === 404) throw new SyncError('write');
    if (!res.ok) throw new SyncError('unknown');
  }

  async versions(): Promise<RemoteVersion[]> {
    const commits = await this.json<
      { sha: string; commit: { message: string; committer: { date: string } } }[]
    >(`/repos/${this.repo}/commits?path=${FILE}&per_page=100`);
    return commits.map(({ sha, commit }) => ({
      ref: sha,
      at: commit.committer.date,
      titles: Number(/^(\d+) titles/.exec(commit.message)?.[1]) || undefined,
    }));
  }
}
