import type { LibraryItem, MediaType, TrackingState } from './types';

const ARTICLES = /^(the|a|an|el|la|los|las|le|les)\s+/i;

/** Fold a title for duplicate matching: lowercase, strip punctuation and leading articles. */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(ARTICLES, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function releaseYearKey(iso: string | undefined): string {
  if (!iso) return '';
  const match = /^(\d{4})/.exec(iso);
  return match ? match[1] : '';
}

export function duplicateKey(item: Pick<LibraryItem, 'mediaType' | 'metadata'>): string {
  const year = releaseYearKey(item.metadata.releaseDate);
  return `${item.mediaType}|${year}|${normalizeTitle(item.metadata.title)}`;
}

export interface DuplicateGroup {
  key: string;
  items: LibraryItem[];
}

/** Groups of 2+ library items that look like the same title. */
export function findDuplicateGroups(items: LibraryItem[]): DuplicateGroup[] {
  const buckets = new Map<string, LibraryItem[]>();
  for (const item of items) {
    const key = duplicateKey(item);
    if (!key.endsWith('|')) {
      const list = buckets.get(key) ?? [];
      list.push(item);
      buckets.set(key, list);
    }
  }
  return [...buckets.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([key, groupItems]) => ({ key, items: groupItems }));
}

function crossTypeKey(item: Pick<LibraryItem, 'metadata'>): string {
  const year = releaseYearKey(item.metadata.releaseDate);
  return `${year}|${normalizeTitle(item.metadata.title)}`;
}

/**
 * TV show and movie that share a folded title (and year when both have one).
 * These are not mergeable — they are two formats of the same name.
 */
export function findCrossTypeDuplicateGroups(items: LibraryItem[]): DuplicateGroup[] {
  const buckets = new Map<string, LibraryItem[]>();
  for (const item of items) {
    if (item.mediaType !== 'tv' && item.mediaType !== 'movie') continue;
    const key = crossTypeKey(item);
    if (key.endsWith('|')) continue;
    const list = buckets.get(key) ?? [];
    list.push(item);
    buckets.set(key, list);
  }
  return [...buckets.entries()]
    .map(([key, groupItems]) => ({ key, items: groupItems }))
    .filter(
      (group) =>
        group.items.some((i) => i.mediaType === 'tv') &&
        group.items.some((i) => i.mediaType === 'movie'),
    );
}

const TRACKING_RANK: Record<TrackingState, number> = {
  planned: 0,
  dropped: 1,
  paused: 2,
  active: 3,
  completed: 4,
};

function progressScore(item: LibraryItem): number {
  if (item.mediaType === 'tv') {
    const s = item.progress?.seasonNumber ?? 0;
    const e = item.progress?.episodeNumber ?? 0;
    return s * 1000 + e;
  }
  if (item.mediaType === 'game') return item.game?.hoursPlayed ?? 0;
  return item.progress?.positionSeconds ?? 0;
}

/** Prefer a provider-backed row with more progress when choosing the survivor. */
export function preferKeep(a: LibraryItem, b: LibraryItem): LibraryItem {
  const aProvider = a.provider !== 'manual' ? 1 : 0;
  const bProvider = b.provider !== 'manual' ? 1 : 0;
  if (aProvider !== bProvider) return aProvider > bProvider ? a : b;
  const aTrack = TRACKING_RANK[a.trackingState] ?? 0;
  const bTrack = TRACKING_RANK[b.trackingState] ?? 0;
  if (aTrack !== bTrack) return aTrack > bTrack ? a : b;
  if (progressScore(a) !== progressScore(b)) return progressScore(a) > progressScore(b) ? a : b;
  return a.addedAt <= b.addedAt ? a : b;
}

function uniq(values: string[]): string[] {
  return [...new Set(values.map((v) => v.trim()).filter(Boolean))];
}

/**
 * Fold `drop` into `keep`. Caller must persist `keep` and delete `drop`.
 * User-owned fields are unioned; provider metadata prefers the non-empty keep value,
 * then drop, so a refresh can still overwrite provider fields later.
 */
export function mergeLibraryItems(keep: LibraryItem, drop: LibraryItem): LibraryItem {
  const keepMeta = keep.metadata;
  const dropMeta = drop.metadata;
  const notes = [keep.notes, drop.notes].filter(Boolean).join('\n\n') || undefined;
  const tags = uniq([...keep.tags, ...drop.tags]);
  const trackingState =
    TRACKING_RANK[drop.trackingState] > TRACKING_RANK[keep.trackingState]
      ? drop.trackingState
      : keep.trackingState;

  const merged: LibraryItem = {
    ...keep,
    trackingState,
    personalRating: keep.personalRating ?? drop.personalRating,
    notes,
    tags,
    favorite: keep.favorite || drop.favorite,
    priority: keep.priority || drop.priority,
    rewatchCount: Math.max(keep.rewatchCount ?? 0, drop.rewatchCount ?? 0) || undefined,
    startedAt: keep.startedAt ?? drop.startedAt,
    completedAt: keep.completedAt ?? drop.completedAt,
    addedAt: keep.addedAt <= drop.addedAt ? keep.addedAt : drop.addedAt,
    activityLog: [...(keep.activityLog ?? []), ...(drop.activityLog ?? [])].sort((a, b) =>
      a.at.localeCompare(b.at),
    ),
    metadata: {
      ...dropMeta,
      ...keepMeta,
      overview: keepMeta.overview || dropMeta.overview,
      posterUrl: keepMeta.coverUrl || keepMeta.posterUrl || dropMeta.coverUrl || dropMeta.posterUrl,
      coverUrl: keepMeta.coverUrl || dropMeta.coverUrl,
      backdropUrl: keepMeta.backdropUrl || dropMeta.backdropUrl,
      genres: uniq([...(keepMeta.genres ?? []), ...(dropMeta.genres ?? [])]),
      watchProviders: uniq([
        ...(keepMeta.watchProviders ?? []),
        ...(dropMeta.watchProviders ?? []),
      ]),
      platforms: uniq([...(keepMeta.platforms ?? []), ...(dropMeta.platforms ?? [])]),
      collectionId: keepMeta.collectionId || dropMeta.collectionId,
      collectionName: keepMeta.collectionName || dropMeta.collectionName,
      collectionPosterUrl: keepMeta.collectionPosterUrl || dropMeta.collectionPosterUrl,
      collectionIndex: keepMeta.collectionIndex ?? dropMeta.collectionIndex,
    },
  };

  if (progressScore(drop) > progressScore(keep)) {
    merged.progress = drop.progress ?? keep.progress;
  } else {
    merged.progress = keep.progress ?? drop.progress;
  }

  if (keep.game || drop.game) {
    merged.game = {
      ownershipState: keep.game?.ownershipState ?? drop.game?.ownershipState ?? 'unknown',
      playMode:
        keep.game?.playMode && keep.game.playMode !== 'unknown'
          ? keep.game.playMode
          : (drop.game?.playMode ?? 'unknown'),
      playState: keep.game?.playState ?? drop.game?.playState,
      platform: keep.game?.platform || drop.game?.platform,
      hoursPlayed: Math.max(keep.game?.hoursPlayed ?? 0, drop.game?.hoursPlayed ?? 0) || undefined,
      manualExpectedHours: keep.game?.manualExpectedHours ?? drop.game?.manualExpectedHours,
      lengthEstimate: keep.game?.lengthEstimate ?? drop.game?.lengthEstimate,
    };
  }

  if (keep.provider === 'manual' && drop.provider !== 'manual') {
    merged.provider = drop.provider;
    merged.providerId = drop.providerId;
  }

  return merged;
}

export function findExistingDuplicate(
  items: LibraryItem[],
  candidate: { mediaType: MediaType; metadata: { title: string; releaseDate?: string } },
): LibraryItem | undefined {
  const key = duplicateKey({
    mediaType: candidate.mediaType,
    metadata: {
      title: candidate.metadata.title,
      genres: [],
      releaseState: 'unknown',
      releaseDate: candidate.metadata.releaseDate,
    },
  });
  return items.find((item) => duplicateKey(item) === key);
}
