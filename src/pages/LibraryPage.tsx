import { useEffect, useMemo, useRef, useState } from 'react';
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
import { TRACKING_STATES, matchesLibraryQuery } from '../domain/media';
import {
  DURATION_BUCKETS,
  compareByEstimatedHours,
  matchesDurationBucket,
  type DurationBucket,
} from '../domain/picker';
import { OWNED_PLAY_STATES, deriveGamePlayState, deriveOwnership } from '../domain/game';
import { deriveTvStatus } from '../domain/tvStatus';
import {
  loadLibraryPrefs,
  saveLibraryPrefs,
  type LayoutMode,
  type SortKey,
  type TvShelf,
} from '../domain/libraryPrefs';
import { useI18n } from '../i18n/useI18n';
import {
  DURATION_MESSAGE,
  GAME_PLAY_MESSAGE,
  PLAY_MODE_MESSAGE,
  TRACKING_MESSAGE,
} from '../i18n/messages';

function sortLabel(key: SortKey, t: ReturnType<typeof useI18n>['t']): string {
  switch (key) {
    case 'activity':
      return t('sortLastActivity');
    case 'title':
      return t('sortTitle');
    case 'rating':
      return t('sortRating');
    case 'release':
      return t('sortRelease');
    case 'hours':
      return t('sortHours');
    case 'added':
    default:
      return t('sortDateAdded');
  }
}

function sortsFor(
  mediaType: MediaType,
  t: ReturnType<typeof useI18n>['t'],
): { key: SortKey; label: string }[] {
  const base: SortKey[] = ['added', 'activity', 'title', 'rating', 'release'];
  const keys = mediaType === 'tv' ? base : [...base, 'hours' as const];
  return keys.map((key) => ({ key, label: sortLabel(key, t) }));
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
  const { t } = useI18n();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [params, setParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TrackingState | GamePlayState | 'all'>('all');
  const [tvShelf, setTvShelf] = useState<TvShelf>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<'all' | 'owned' | 'not-owned'>('all');
  const [playModeFilter, setPlayModeFilter] = useState<PlayMode | 'all'>('all');
  const [releaseFilter, setReleaseFilter] = useState<'all' | 'released' | 'upcoming'>('all');
  const [layout, setLayout] = useState<LayoutMode>('grid');
  const [duration, setDuration] = useState<DurationBucket>('all');
  const [sort, setSort] = useState<SortKey>('added');
  const hasDuration = mediaType === 'game' || mediaType === 'movie';
  const sorts = sortsFor(mediaType, t);
  const typeLabel =
    mediaType === 'tv' ? t('navTv') : mediaType === 'movie' ? t('navMovies') : t('navGames');

  const skipSave = useRef(true);

  useEffect(() => {
    const prefs = loadLibraryPrefs(mediaType);
    setLayout(prefs.layout);
    setSort(prefs.sort);
    setStatusFilter(prefs.statusFilter);
    setTvShelf(prefs.tvShelf);
    setOwnershipFilter(prefs.ownershipFilter);
    setPlayModeFilter(prefs.playModeFilter);
    setReleaseFilter(prefs.releaseFilter);
    setDuration(prefs.duration);
    skipSave.current = true;
  }, [mediaType]);

  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveLibraryPrefs(mediaType, {
      layout,
      sort,
      statusFilter,
      tvShelf,
      ownershipFilter,
      playModeFilter,
      releaseFilter,
      duration,
    });
  }, [
    mediaType,
    layout,
    sort,
    statusFilter,
    tvShelf,
    ownershipFilter,
    playModeFilter,
    releaseFilter,
    duration,
  ]);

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
          <div className="page-title">{typeLabel}</div>
          <div className="page-subtitle">
            {mediaType === 'game'
              ? t('ownedToBuy', { owned: ownedCount, wanted: wantedCount })
              : total === 1
                ? t('titleInLibrary', { n: total })
                : t('titlesInLibrary', { n: total })}
          </div>
        </div>
        <Link to={`/add?type=${mediaType}`} className="btn primary">
          {mediaType === 'game'
            ? t('addGameBtn')
            : mediaType === 'tv'
              ? t('addShow')
              : t('addMovie')}
        </Link>
      </div>

      {mediaType === 'tv' || mediaType === 'movie' ? (
        <div
          className="segmented"
          style={{ marginBottom: 14 }}
          role="tablist"
          aria-label={t('libraryShelf')}
        >
          <button
            type="button"
            className={tvShelf === 'all' ? 'active' : ''}
            aria-pressed={tvShelf === 'all'}
            onClick={() => setTvShelf('all')}
          >
            {t('all')}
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
            {t('watching')}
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
              {t('waiting')}
            </button>
          ) : null}
        </div>
      ) : null}

      {mediaType === 'game' ? (
        <div
          className="segmented"
          style={{ marginBottom: 14 }}
          role="tablist"
          aria-label={t('gameShelf')}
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
            {t('allCount', { n: total })}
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
            {t('ownedCount', { n: ownedCount })}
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
            {t('wantCount', { n: wantedCount })}
          </button>
        </div>
      ) : null}

      <div className="toolbar">
        <div className="search-field">
          <SearchIcon />
          <input
            className="search"
            placeholder={t('searchYour', { type: typeLabel.toLowerCase() })}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t('librarySearchAria')}
          />
        </div>
        {!(mediaType === 'game' && ownershipFilter === 'not-owned') && tvShelf === 'all' ? (
          <Select
            ariaLabel={t('filterByStatus')}
            value={statusFilter}
            onChange={(value) => setStatusFilter(value as TrackingState | GamePlayState | 'all')}
            options={[
              { value: 'all', label: t('allStatuses') },
              ...(mediaType === 'game'
                ? gameStatusOptions.map((s) => ({ value: s, label: t(GAME_PLAY_MESSAGE[s]) }))
                : TRACKING_STATES.map((s) => ({ value: s, label: t(TRACKING_MESSAGE[s]) }))),
            ]}
          />
        ) : null}
        {mediaType === 'game' ? (
          <Select
            ariaLabel={t('filterByPlayMode')}
            value={playModeFilter}
            onChange={(value) => setPlayModeFilter(value as PlayMode | 'all')}
            options={[
              { value: 'all', label: t('anyPlayMode') },
              ...(Object.keys(PLAY_MODE_MESSAGE) as PlayMode[])
                .filter((m) => m !== 'unknown')
                .map((m) => ({ value: m, label: t(PLAY_MODE_MESSAGE[m]) })),
              { value: 'unknown', label: t('unknownPlayMode') },
            ]}
          />
        ) : null}
        <Select
          ariaLabel={t('filterByRelease')}
          value={releaseFilter}
          onChange={(value) => setReleaseFilter(value as typeof releaseFilter)}
          options={[
            { value: 'all', label: t('releasedUpcoming') },
            { value: 'released', label: t('released') },
            { value: 'upcoming', label: t('navUpcoming') },
          ]}
        />
        {hasDuration ? (
          <Select
            ariaLabel={t('filterByLength')}
            value={duration}
            onChange={(value) => setDuration(value as DurationBucket)}
            options={DURATION_BUCKETS.map((b) => ({
              value: b.key,
              label: t(DURATION_MESSAGE[b.key]),
            }))}
          />
        ) : null}
        {genres.length > 0 ? (
          <Select
            ariaLabel={t('filterByGenre')}
            value={genreFilter}
            onChange={(value) => setParam('genre', value)}
            options={[
              { value: '', label: t('allGenres') },
              ...genres.map((g) => ({ value: g, label: g })),
            ]}
          />
        ) : null}
        {tags.length > 0 ? (
          <Select
            ariaLabel={t('filterByTag')}
            value={tagFilter}
            onChange={(value) => setParam('tag', value)}
            options={[
              { value: '', label: t('allTags') },
              ...tags.map((t) => ({ value: t, label: t })),
            ]}
          />
        ) : null}
        {providers.length > 0 ? (
          <Select
            ariaLabel={t('filterByService')}
            value={watchFilter}
            onChange={(value) => setParam('watch', value)}
            options={[
              { value: '', label: t('anyService') },
              ...providers.map((p) => ({ value: p, label: p })),
            ]}
          />
        ) : null}
        <Select
          ariaLabel={t('sortBy')}
          value={sort}
          onChange={(value) => setSort(value as SortKey)}
          options={sorts.map((s) => ({ value: s.key, label: t('sortPrefix', { label: s.label }) }))}
        />
        <div className="view-toggle" role="group" aria-label={t('libraryLayout')}>
          <button
            type="button"
            className={layout === 'grid' ? 'active' : ''}
            aria-pressed={layout === 'grid'}
            onClick={() => setLayout('grid')}
            title={t('gridView')}
            aria-label={t('gridView')}
          >
            <GridIcon />
          </button>
          <button
            type="button"
            className={layout === 'list' ? 'active' : ''}
            aria-pressed={layout === 'list'}
            onClick={() => setLayout('list')}
            title={t('listView')}
            aria-label={t('listView')}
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
          <h3>{t('noTypeYet', { type: typeLabel.toLowerCase() })}</h3>
          <p>{t('searchOrAddHint')}</p>
          <Link to={`/add?type=${mediaType}`} className="btn primary" style={{ marginTop: 14 }}>
            {t('addType', { type: typeLabel.toLowerCase() })}
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty">
          <div className="emoji">🔍</div>
          <h3>
            {mediaType === 'game' && ownershipFilter === 'not-owned'
              ? t('nothingToBuy')
              : mediaType === 'game' && ownershipFilter === 'owned'
                ? t('noOwnedGames')
                : tvShelf === 'waiting'
                  ? t('nothingWaiting')
                  : tvShelf === 'watching'
                    ? t('nothingWatching')
                    : t('noMatches')}
          </h3>
          <p>
            {mediaType === 'game' && ownershipFilter !== 'all'
              ? t('addGameWantHint')
              : tvShelf === 'waiting'
                ? t('waitingShelfHint')
                : tvShelf === 'watching'
                  ? t('watchingShelfHint')
                  : t('tryClearFilters')}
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
