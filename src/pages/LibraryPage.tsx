import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { GridIcon, ListIcon } from '../components/icons';
import { useItemsByType, useLibraryActions } from '../hooks/useLibrary';
import type {
  GamePlayState,
  LibraryItem,
  MediaType,
  PlayMode,
  TrackingState,
} from '../domain/types';
import {
  MEDIA_LABELS,
  TRACKING_LABELS,
  TRACKING_STATES,
  matchesLibraryQuery,
} from '../domain/media';
import {
  DURATION_BUCKETS,
  compareByEstimatedHours,
  matchesDurationBucket,
  type DurationBucket,
} from '../domain/picker';
import {
  GAME_PLAY_LABELS,
  OWNED_PLAY_STATES,
  PLAY_MODE_LABELS,
  deriveGamePlayState,
  deriveOwnership,
} from '../domain/game';
import { isQueued, queuedItems } from '../domain/queue';

type SortKey = 'added' | 'activity' | 'title' | 'rating' | 'release' | 'hours' | 'queue';

const BASE_SORTS: { key: SortKey; label: string }[] = [
  { key: 'added', label: 'Date added' },
  { key: 'activity', label: 'Last activity' },
  { key: 'title', label: 'Title (A–Z)' },
  { key: 'rating', label: 'Rating' },
  { key: 'release', label: 'Release date' },
];

function sortsFor(mediaType: MediaType): { key: SortKey; label: string }[] {
  const extra: { key: SortKey; label: string }[] = [{ key: 'queue', label: 'Up next rank' }];
  if (mediaType === 'tv') return [...BASE_SORTS, ...extra];
  return [...BASE_SORTS, { key: 'hours', label: 'Estimated hours' }, ...extra];
}

function sortItems(items: LibraryItem[], key: SortKey): LibraryItem[] {
  const copy = [...items];
  switch (key) {
    case 'title':
      return copy.sort((a, b) => a.metadata.title.localeCompare(b.metadata.title));
    case 'rating':
      return copy.sort((a, b) => (b.personalRating ?? -1) - (a.personalRating ?? -1));
    case 'release':
      return copy.sort((a, b) =>
        (b.metadata.releaseDate ?? '').localeCompare(a.metadata.releaseDate ?? ''),
      );
    case 'activity':
      return copy.sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
    case 'hours':
      return copy.sort(compareByEstimatedHours);
    case 'queue':
      return queuedItems(copy).concat(copy.filter((i) => !isQueued(i)));
    case 'added':
    default:
      return copy.sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  }
}

export function LibraryPage({ mediaType }: { mediaType: MediaType }) {
  const items = useItemsByType(mediaType);
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [params, setParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TrackingState | GamePlayState | 'all'>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'owned' | 'not-owned'>('all');
  const [playModeFilter, setPlayModeFilter] = useState<PlayMode | 'all'>('all');
  const [releaseFilter, setReleaseFilter] = useState<'all' | 'released' | 'upcoming'>('all');
  const [favOnly, setFavOnly] = useState(false);
  const [queueOnly, setQueueOnly] = useState(false);
  const [layout, setLayout] = useState<'grid' | 'list'>(() => {
    try {
      return localStorage.getItem('backlogd-library-layout') === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [duration, setDuration] = useState<DurationBucket>('all');
  const [sort, setSort] = useState<SortKey>('added');
  const hasDuration = mediaType === 'game' || mediaType === 'movie';
  const sorts = sortsFor(mediaType);

  // Command palette (and deep links) open a title via ?open=<localId>.
  useEffect(() => {
    const open = params.get('open');
    const shelf = params.get('shelf');
    if (shelf === 'owned' || shelf === 'want') {
      setOwnershipFilter(shelf === 'want' ? 'not-owned' : 'owned');
    }
    if (params.get('queue') === '1') setQueueOnly(true);
    if (!open && !shelf && params.get('queue') !== '1') return;
    if (open) setSelectedId(open);
    const next = new URLSearchParams(params);
    next.delete('open');
    next.delete('shelf');
    next.delete('queue');
    setParams(next, { replace: true });
  }, [params, setParams]);

  const genreFilter = params.get('genre') ?? '';
  const tagFilter = params.get('tag') ?? '';
  const watchFilter = params.get('watch') ?? '';

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const filtered = useMemo(() => {
    let list = items ?? [];
    if (query.trim()) {
      list = list.filter((i) => matchesLibraryQuery(i, query));
    }
    if (mediaType === 'game' && ownershipFilter !== 'all') {
      list = list.filter((i) => deriveOwnership(i) === ownershipFilter);
    }
    if (statusFilter !== 'all') {
      list =
        mediaType === 'game'
          ? list.filter((i) => deriveGamePlayState(i) === statusFilter)
          : list.filter((i) => i.trackingState === statusFilter);
    }
    if (mediaType === 'game' && playModeFilter !== 'all') {
      list = list.filter((i) => (i.game?.playMode ?? 'unknown') === playModeFilter);
    }
    if (releaseFilter !== 'all')
      list = list.filter((i) => i.metadata.releaseState === releaseFilter);
    if (favOnly) list = list.filter((i) => i.favorite);
    if (queueOnly) list = list.filter(isQueued);
    if (genreFilter) {
      list = list.filter((i) => i.metadata.genres.includes(genreFilter));
    }
    if (tagFilter) {
      list = list.filter((i) => i.tags.includes(tagFilter));
    }
    if (watchFilter) {
      list = list.filter((i) => (i.metadata.watchProviders ?? []).includes(watchFilter));
    }
    if (hasDuration && duration !== 'all') {
      list = list.filter((i) => matchesDurationBucket(i, duration));
    }
    return sortItems(list, sort);
  }, [
    items,
    query,
    statusFilter,
    releaseFilter,
    favOnly,
    queueOnly,
    genreFilter,
    tagFilter,
    watchFilter,
    duration,
    hasDuration,
    sort,
    mediaType,
    playModeFilter,
    ownershipFilter,
  ]);

  const selected = selectedId
    ? ((items ?? []).find((i) => i.localId === selectedId) ?? null)
    : null;
  const total = items?.length ?? 0;
  const ownedCount =
    mediaType === 'game' ? (items ?? []).filter((i) => deriveOwnership(i) === 'owned').length : 0;
  const wantedCount =
    mediaType === 'game'
      ? (items ?? []).filter((i) => deriveOwnership(i) === 'not-owned').length
      : 0;
  const genres = [...new Set((items ?? []).flatMap((i) => i.metadata.genres))].sort();
  const tags = [...new Set((items ?? []).flatMap((i) => i.tags))].sort();
  const providers = [
    ...new Set((items ?? []).flatMap((i) => i.metadata.watchProviders ?? [])),
  ].sort();
  const gameStatusOptions =
    ownershipFilter === 'owned'
      ? OWNED_PLAY_STATES
      : ownershipFilter === 'not-owned'
        ? []
        : (['wishlist', ...OWNED_PLAY_STATES] as GamePlayState[]);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">{MEDIA_LABELS[mediaType]}</div>
          <div className="page-subtitle">
            {mediaType === 'game'
              ? `${ownedCount} owned · ${wantedCount} to buy`
              : `${total} ${total === 1 ? 'title' : 'titles'} in your library`}
          </div>
        </div>
        <Link to={`/add?type=${mediaType}`} className="btn primary">
          ＋ Add {mediaType === 'game' ? 'game' : mediaType === 'tv' ? 'show' : 'movie'}
        </Link>
      </div>

      {mediaType === 'game' ? (
        <div
          className="segmented"
          style={{ marginBottom: 14 }}
          role="tablist"
          aria-label="Game shelf"
        >
          <button
            type="button"
            className={ownershipFilter === 'all' ? 'active' : ''}
            aria-pressed={ownershipFilter === 'all'}
            onClick={() => {
              setOwnershipFilter('all');
              setStatusFilter('all');
            }}
          >
            All ({total})
          </button>
          <button
            type="button"
            className={ownershipFilter === 'owned' ? 'active' : ''}
            aria-pressed={ownershipFilter === 'owned'}
            onClick={() => {
              setOwnershipFilter('owned');
              setStatusFilter('all');
            }}
          >
            Owned ({ownedCount})
          </button>
          <button
            type="button"
            className={ownershipFilter === 'not-owned' ? 'active' : ''}
            aria-pressed={ownershipFilter === 'not-owned'}
            onClick={() => {
              setOwnershipFilter('not-owned');
              setStatusFilter('all');
            }}
          >
            Want to buy ({wantedCount})
          </button>
        </div>
      ) : null}

      <div className="toolbar">
        <input
          className="search"
          placeholder={`Search your ${MEDIA_LABELS[mediaType].toLowerCase()}…`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search library"
        />
        {!(mediaType === 'game' && ownershipFilter === 'not-owned') ? (
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as TrackingState | GamePlayState | 'all')
            }
            aria-label="Filter by status"
          >
            <option value="all">All statuses</option>
            {mediaType === 'game'
              ? gameStatusOptions.map((s) => (
                  <option key={s} value={s}>
                    {GAME_PLAY_LABELS[s]}
                  </option>
                ))
              : TRACKING_STATES.map((s) => (
                  <option key={s} value={s}>
                    {TRACKING_LABELS[s]}
                  </option>
                ))}
          </select>
        ) : null}
        {mediaType === 'game' ? (
          <select
            value={playModeFilter}
            onChange={(e) => setPlayModeFilter(e.target.value as PlayMode | 'all')}
            aria-label="Filter by play mode"
          >
            <option value="all">Any play mode</option>
            {(Object.keys(PLAY_MODE_LABELS) as PlayMode[])
              .filter((m) => m !== 'unknown')
              .map((m) => (
                <option key={m} value={m}>
                  {PLAY_MODE_LABELS[m]}
                </option>
              ))}
            <option value="unknown">Unknown play mode</option>
          </select>
        ) : null}
        <select
          value={releaseFilter}
          onChange={(e) => setReleaseFilter(e.target.value as typeof releaseFilter)}
          aria-label="Filter by release"
        >
          <option value="all">Released & upcoming</option>
          <option value="released">Released</option>
          <option value="upcoming">Upcoming</option>
        </select>
        {hasDuration ? (
          <select
            value={duration}
            onChange={(e) => setDuration(e.target.value as DurationBucket)}
            aria-label="Filter by estimated length"
          >
            {DURATION_BUCKETS.map((b) => (
              <option key={b.key} value={b.key}>
                {b.label}
              </option>
            ))}
          </select>
        ) : null}
        {genres.length > 0 ? (
          <select
            value={genreFilter}
            onChange={(e) => setParam('genre', e.target.value)}
            aria-label="Filter by genre"
          >
            <option value="">All genres</option>
            {genres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        ) : null}
        {tags.length > 0 ? (
          <select
            value={tagFilter}
            onChange={(e) => setParam('tag', e.target.value)}
            aria-label="Filter by tag"
          >
            <option value="">All tags</option>
            {tags.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        ) : null}
        {providers.length > 0 ? (
          <select
            value={watchFilter}
            onChange={(e) => setParam('watch', e.target.value)}
            aria-label="Filter by streaming service"
          >
            <option value="">Any service</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        ) : null}
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as SortKey)}
          aria-label="Sort by"
        >
          {sorts.map((s) => (
            <option key={s.key} value={s.key}>
              Sort: {s.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={`btn sm ${favOnly ? 'primary' : ''}`}
          aria-pressed={favOnly}
          onClick={() => setFavOnly((v) => !v)}
          title="Show favorites only"
        >
          ★ Favorites
        </button>
        <button
          type="button"
          className={`btn sm ${queueOnly ? 'primary' : ''}`}
          aria-pressed={queueOnly}
          onClick={() => setQueueOnly((v) => !v)}
          title="Show Up next queue only"
        >
          Up next
        </button>
        <div className="view-toggle" role="group" aria-label="Library layout">
          <button
            type="button"
            className={layout === 'grid' ? 'active' : ''}
            aria-pressed={layout === 'grid'}
            onClick={() => {
              setLayout('grid');
              try {
                localStorage.setItem('backlogd-library-layout', 'grid');
              } catch {
                /* ignore */
              }
            }}
            title="Grid view"
          >
            <GridIcon />
          </button>
          <button
            type="button"
            className={layout === 'list' ? 'active' : ''}
            aria-pressed={layout === 'list'}
            onClick={() => {
              setLayout('list');
              try {
                localStorage.setItem('backlogd-library-layout', 'list');
              } catch {
                /* ignore */
              }
            }}
            title="List view"
          >
            <ListIcon />
          </button>
        </div>
      </div>

      {items === undefined ? (
        <div className="grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ aspectRatio: '2 / 3' }} />
          ))}
        </div>
      ) : total === 0 ? (
        <div className="empty">
          <div className="emoji">🎞️</div>
          <h3>No {MEDIA_LABELS[mediaType].toLowerCase()} yet</h3>
          <p>Search a provider or add a custom entry to get started.</p>
          <Link to={`/add?type=${mediaType}`} className="btn primary" style={{ marginTop: 14 }}>
            Add {MEDIA_LABELS[mediaType].toLowerCase()}
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <div className="emoji">🔍</div>
          <h3>
            {mediaType === 'game' && ownershipFilter === 'not-owned'
              ? 'Nothing to buy yet'
              : mediaType === 'game' && ownershipFilter === 'owned'
                ? 'No owned games here'
                : 'No matches'}
          </h3>
          <p>
            {mediaType === 'game' && ownershipFilter !== 'all'
              ? 'Add a game and mark it Owned or Want to buy.'
              : 'Try clearing filters or searching a different term.'}
          </p>
        </div>
      ) : (
        <div className={`grid ${layout === 'list' ? 'list-view' : ''}`}>
          {filtered.map((item) => (
            <MediaCard
              key={item.localId}
              item={item}
              layout={layout}
              rank={
                queueOnly || sort === 'queue'
                  ? queuedItems(items ?? []).findIndex((i) => i.localId === item.localId) + 1 ||
                    undefined
                  : undefined
              }
              onOpen={(i) => setSelectedId(i.localId)}
            />
          ))}
        </div>
      )}

      {selected && (
        <DetailPanel
          item={selected}
          onClose={() => setSelectedId(null)}
          onChange={(changes) => update(selected.localId, changes)}
          onRemove={() => {
            remove(selected.localId);
            setSelectedId(null);
          }}
          onRefresh={() => refresh(selected)}
          refreshing={refreshingId === selected.localId}
          refreshError={refreshError}
        />
      )}
    </div>
  );
}
