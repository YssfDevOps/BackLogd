import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { GridIcon, ListIcon, SearchIcon } from '../components/icons';
import { Select } from '../components/Select';
import { useItemsByType, useLibraryActions } from '../hooks/useLibrary';
import { uniqueWatchProviders } from '../domain/activity';
import { itemHasWatchProvider } from '../domain/watchProviders';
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
import { deriveTvStatus } from '../domain/tvStatus';

type SortKey = 'added' | 'activity' | 'title' | 'rating' | 'release' | 'hours';
type TvShelf = 'all' | 'watching' | 'waiting';

const BASE_SORTS: { key: SortKey; label: string }[] = [
  { key: 'added', label: 'Date added' },
  { key: 'activity', label: 'Last activity' },
  { key: 'title', label: 'Title (A–Z)' },
  { key: 'rating', label: 'Rating' },
  { key: 'release', label: 'Release date' },
];

function sortsFor(mediaType: MediaType): { key: SortKey; label: string }[] {
  if (mediaType === 'tv') return BASE_SORTS;
  return [...BASE_SORTS, { key: 'hours', label: 'Estimated hours' }];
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
  const [tvShelf, setTvShelf] = useState<TvShelf>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'owned' | 'not-owned'>('all');
  const [playModeFilter, setPlayModeFilter] = useState<PlayMode | 'all'>('all');
  const [releaseFilter, setReleaseFilter] = useState<'all' | 'released' | 'upcoming'>('all');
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
    if (shelf === 'waiting' || shelf === 'watching') {
      setTvShelf(shelf);
      setStatusFilter('all');
    }
    if (!open && !shelf) return;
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
    if (mediaType === 'tv' && tvShelf === 'waiting') {
      list = list.filter((i) => deriveTvStatus(i).waiting);
    } else if ((mediaType === 'tv' || mediaType === 'movie') && tvShelf === 'watching') {
      list = list.filter(
        (i) =>
          i.trackingState === 'active' && (mediaType === 'movie' || !deriveTvStatus(i).waiting),
      );
    } else if (statusFilter !== 'all') {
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
    if (genreFilter) {
      list = list.filter((i) => i.metadata.genres.includes(genreFilter));
    }
    if (tagFilter) {
      list = list.filter((i) => i.tags.includes(tagFilter));
    }
    if (watchFilter) {
      list = list.filter((i) => itemHasWatchProvider(i.metadata.watchProviders, watchFilter));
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
    genreFilter,
    tagFilter,
    watchFilter,
    duration,
    hasDuration,
    sort,
    mediaType,
    playModeFilter,
    ownershipFilter,
    tvShelf,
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
  const providers = uniqueWatchProviders(items ?? []);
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

      {mediaType === 'tv' || mediaType === 'movie' ? (
        <div
          className="segmented"
          style={{ marginBottom: 14 }}
          role="tablist"
          aria-label="Library shelf"
        >
          <button
            type="button"
            className={tvShelf === 'all' ? 'active' : ''}
            aria-pressed={tvShelf === 'all'}
            onClick={() => setTvShelf('all')}
          >
            All
          </button>
          <button
            type="button"
            className={tvShelf === 'watching' ? 'active' : ''}
            aria-pressed={tvShelf === 'watching'}
            onClick={() => {
              setTvShelf('watching');
              setStatusFilter('all');
            }}
          >
            Watching
          </button>
          {mediaType === 'tv' ? (
            <button
              type="button"
              className={tvShelf === 'waiting' ? 'active' : ''}
              aria-pressed={tvShelf === 'waiting'}
              onClick={() => {
                setTvShelf('waiting');
                setStatusFilter('all');
              }}
            >
              Waiting
            </button>
          ) : null}
        </div>
      ) : null}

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
        <div className="search-field">
          <SearchIcon />
          <input
            className="search"
            placeholder={`Search your ${MEDIA_LABELS[mediaType].toLowerCase()}…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search library"
          />
        </div>
        {!(mediaType === 'game' && ownershipFilter === 'not-owned') && tvShelf === 'all' ? (
          <Select
            ariaLabel="Filter by status"
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as TrackingState | GamePlayState | 'all')}
            options={[
              { value: 'all', label: 'All statuses' },
              ...(mediaType === 'game'
                ? gameStatusOptions.map((s) => ({ value: s, label: GAME_PLAY_LABELS[s] }))
                : TRACKING_STATES.map((s) => ({ value: s, label: TRACKING_LABELS[s] }))),
            ]}
          />
        ) : null}
        {mediaType === 'game' ? (
          <Select
            ariaLabel="Filter by play mode"
            value={playModeFilter}
            onChange={(value) => setPlayModeFilter(value as PlayMode | 'all')}
            options={[
              { value: 'all', label: 'Any play mode' },
              ...(Object.keys(PLAY_MODE_LABELS) as PlayMode[])
                .filter((m) => m !== 'unknown')
                .map((m) => ({ value: m, label: PLAY_MODE_LABELS[m] })),
              { value: 'unknown', label: 'Unknown play mode' },
            ]}
          />
        ) : null}
        <Select
          ariaLabel="Filter by release"
          value={releaseFilter}
          onChange={(value) => setReleaseFilter(value as typeof releaseFilter)}
          options={[
            { value: 'all', label: 'Released & upcoming' },
            { value: 'released', label: 'Released' },
            { value: 'upcoming', label: 'Upcoming' },
          ]}
        />
        {hasDuration ? (
          <Select
            ariaLabel="Filter by estimated length"
            value={duration}
            onChange={(value) => setDuration(value as DurationBucket)}
            options={DURATION_BUCKETS.map((b) => ({ value: b.key, label: b.label }))}
          />
        ) : null}
        {genres.length > 0 ? (
          <Select
            ariaLabel="Filter by genre"
            value={genreFilter}
            onChange={(value) => setParam('genre', value)}
            options={[
              { value: '', label: 'All genres' },
              ...genres.map((g) => ({ value: g, label: g })),
            ]}
          />
        ) : null}
        {tags.length > 0 ? (
          <Select
            ariaLabel="Filter by tag"
            value={tagFilter}
            onChange={(value) => setParam('tag', value)}
            options={[
              { value: '', label: 'All tags' },
              ...tags.map((t) => ({ value: t, label: t })),
            ]}
          />
        ) : null}
        {providers.length > 0 ? (
          <Select
            ariaLabel="Filter by streaming service"
            value={watchFilter}
            onChange={(value) => setParam('watch', value)}
            options={[
              { value: '', label: 'Any service' },
              ...providers.map((p) => ({ value: p, label: p })),
            ]}
          />
        ) : null}
        <Select
          ariaLabel="Sort by"
          value={sort}
          onChange={(value) => setSort(value as SortKey)}
          options={sorts.map((s) => ({ value: s.key, label: `Sort: ${s.label}` }))}
        />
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
                : tvShelf === 'waiting'
                  ? 'Nothing waiting'
                  : tvShelf === 'watching'
                    ? 'Nothing in progress'
                    : 'No matches'}
          </h3>
          <p>
            {mediaType === 'game' && ownershipFilter !== 'all'
              ? 'Add a game and mark it Owned or Want to buy.'
              : tvShelf === 'waiting'
                ? 'Shows appear here once you catch up and the next season has not aired yet.'
                : tvShelf === 'watching'
                  ? 'Mark a title In progress to see it here.'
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
