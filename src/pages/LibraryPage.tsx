import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ambient } from '../components/Ambient';
import { Select } from '../components/Select';
import { TitleCard } from '../components/TitleCard';
import { SearchIcon } from '../components/icons';
import {
  loadLibraryPrefs,
  saveLibraryPrefs,
  SORT_KEYS,
  type SortKey,
} from '../domain/libraryPrefs';
import { matchesLibraryQuery } from '../domain/media';
import { deriveStatus, STATUSES, type Status } from '../domain/status';
import type { LibraryItem, MediaType } from '../domain/types';
import { providersOf } from '../domain/watchProviders';
import { useKeptState } from '../hooks/useKeptState';
import { useAllItems } from '../hooks/useLibrary';
import { useSlidingPill } from '../hooks/useMotion';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';

const SORT_LABEL: Record<SortKey, MessageKey> = {
  activity: 'sortActivity',
  added: 'sortAdded',
  title: 'sortTitle',
  release: 'sortRelease',
  rating: 'sortRating',
};

const COMPARE: Record<SortKey, (a: LibraryItem, b: LibraryItem) => number> = {
  activity: (a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt),
  added: (a, b) => b.addedAt.localeCompare(a.addedAt),
  title: (a, b) => a.metadata.title.localeCompare(b.metadata.title),
  release: (a, b) => (b.metadata.releaseDate ?? '').localeCompare(a.metadata.releaseDate ?? ''),
  rating: (a, b) => (b.personalRating ?? -1) - (a.personalRating ?? -1),
};

export function LibraryPage({ mediaType }: { mediaType: MediaType }) {
  const all = useAllItems();
  const f = useI18n();
  const { t } = f;
  const [prefs, setPrefs] = useState(() => loadLibraryPrefs(mediaType));
  const [query, setQuery] = useKeptState('query', '');
  const [genre, setGenre] = useKeptState('genre', '');
  const [service, setService] = useKeptState('service', '');

  useEffect(() => saveLibraryPrefs(mediaType, prefs), [mediaType, prefs]);

  const items = useMemo(() => all?.filter((i) => i.mediaType === mediaType), [all, mediaType]);

  const { byStatus, genres, services } = useMemo(() => {
    const groups = new Map<Status, LibraryItem[]>();
    for (const item of items ?? []) {
      const status = deriveStatus(item);
      groups.set(status, [...(groups.get(status) ?? []), item]);
    }
    return {
      byStatus: groups,
      genres: [...new Set((items ?? []).flatMap((i) => i.metadata.genres))],
      services: [
        ...new Set((items ?? []).flatMap((i) => providersOf(i.metadata.watchProviders))),
      ].sort((a, b) => a.localeCompare(b)),
    };
  }, [items]);

  // A remembered tab that has emptied since falls back to everything.
  const tab = prefs.status !== 'all' && byStatus.has(prefs.status) ? prefs.status : 'all';

  const visible = useMemo(
    () =>
      (tab === 'all' ? (items ?? []) : (byStatus.get(tab) ?? []))
        .filter(
          (i) =>
            matchesLibraryQuery(i, query) &&
            (!genre || i.metadata.genres.includes(genre)) &&
            (!service || providersOf(i.metadata.watchProviders).includes(service)),
        )
        .sort(COMPARE[prefs.sort]),
    [tab, items, byStatus, query, genre, service, prefs.sort],
  );

  const tabsRef = useRef<HTMLDivElement>(null);
  useSlidingPill(tabsRef, `${tab}-${items?.length}`);

  if (items === undefined) return <div className="page" aria-busy />;

  const name = t(mediaType === 'tv' ? 'navTv' : 'navMovies');
  if (items.length === 0) {
    return (
      <div className="page">
        <div className="empty">
          <h1>{t(mediaType === 'tv' ? 'noShows' : 'noMoviesYet')}</h1>
          <p>{t('emptyBody')}</p>
          <Link to="/search" className="button primary">
            {t('emptyAction')}
          </Link>
        </div>
      </div>
    );
  }

  const tabs: { key: Status | 'all'; label: string; n: number }[] = [
    { key: 'all', label: t('all'), n: items.length },
    ...STATUSES.filter((s) => byStatus.has(s)).map((s) => ({
      key: s,
      label: f.status(s, mediaType),
      n: byStatus.get(s)?.length ?? 0,
    })),
  ];

  return (
    <div className="page">
      <Ambient src={visible[0]?.metadata.backdropUrl ?? visible[0]?.metadata.posterUrl} />
      <h1>{name}</h1>
      <div ref={tabsRef} className="tabs pills" role="group" aria-label={name}>
        {tabs.map(({ key, label, n }) => (
          <button
            key={key}
            type="button"
            aria-pressed={tab === key}
            onClick={() => setPrefs((old) => ({ ...old, status: key }))}
          >
            {key === 'all' ? null : <span className={`tab-dot tone-${key}`} aria-hidden />}
            {label} <span className="count">{n}</span>
          </button>
        ))}
      </div>
      <div className="filters">
        <div className="search-box small">
          <SearchIcon />
          <input
            type="search"
            value={query}
            placeholder={t('filterSearch')}
            aria-label={t('filterSearch')}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="filter-choices">
          {genres.length > 1 ? (
            <Select
              ariaLabel={t('genre')}
              value={genre}
              onChange={setGenre}
              options={[
                { value: '', label: t('allGenres') },
                ...genres
                  .map((value) => ({ value, label: f.genre(value) }))
                  .sort((a, b) => a.label.localeCompare(b.label)),
              ]}
            />
          ) : null}
          {services.length > 1 ? (
            <Select
              ariaLabel={t('service')}
              value={service}
              onChange={setService}
              options={[
                { value: '', label: t('allServices') },
                ...services.map((value) => ({ value, label: value })),
              ]}
            />
          ) : null}
          <Select
            ariaLabel={t('sortBy')}
            value={prefs.sort}
            onChange={(sort) => setPrefs((old) => ({ ...old, sort }))}
            options={SORT_KEYS.map((key) => ({ value: key, label: t(SORT_LABEL[key]) }))}
          />
        </div>
      </div>

      {visible.length > 0 ? (
        <ul key={tab} className="poster-grid arriving">
          {visible.map((item, index) => (
            <TitleCard key={item.localId} item={item} index={index} />
          ))}
        </ul>
      ) : (
        <div className="empty">
          <h2>{t('noMatches')}</h2>
          <button
            type="button"
            className="button"
            onClick={() => {
              setQuery('');
              setGenre('');
              setService('');
            }}
          >
            {t('clearFilters')}
          </button>
        </div>
      )}
    </div>
  );
}
