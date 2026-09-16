import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { TypeLaunch } from '../components/TypeLaunch';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { clearUpdates, useUnseenUpdates } from '../hooks/useRefresh';
import type { LibraryItem } from '../domain/types';
import { deriveGamePlayState, deriveOwnership } from '../domain/game';
import { deriveTvStatus } from '../domain/tvStatus';
import { matchesLibraryQuery } from '../domain/media';
import { formatRelative } from '../utils/relativeTime';
import { SearchIcon } from '../components/icons';
import { useI18n } from '../i18n/useI18n';

function Shelf({
  title,
  items,
  onOpen,
  href,
}: {
  title: string;
  items: LibraryItem[];
  onOpen: (i: LibraryItem) => void;
  href?: string;
}) {
  const { t } = useI18n();
  if (items.length === 0) return null;
  return (
    <div className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {href ? (
          <Link to={href} className="section-more">
            {t('viewAll')}
          </Link>
        ) : null}
      </div>
      <div className="shelf-grid">
        {items.map((item) => (
          <MediaCard key={item.localId} item={item} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

function waitingShort(item: LibraryItem, t: ReturnType<typeof useI18n>['t']): string {
  const status = deriveTvStatus(item);
  if (status.kind === 'waiting-episode') return t('nextEpisode');
  const season =
    item.metadata.nextSeasonNumber ??
    item.metadata.nextEpisodeSeason ??
    (item.progress?.seasonNumber ? item.progress.seasonNumber + 1 : undefined);
  if (season) return t('seasonN', { n: season });
  return t('nextSeason');
}

function WaitingShelf({
  items,
  onOpen,
}: {
  items: LibraryItem[];
  onOpen: (i: LibraryItem) => void;
}) {
  const { t } = useI18n();
  if (items.length === 0) return null;
  return (
    <div className="section">
      <div className="section-head">
        <h2>{t('waiting')}</h2>
        <Link to="/tv?shelf=waiting" className="section-more">
          {t('viewAll')}
        </Link>
      </div>
      <div className="waiting-list">
        {items.map((item) => (
          <button
            key={item.localId}
            type="button"
            className="waiting-row"
            onClick={() => onOpen(item)}
          >
            <span
              className="waiting-poster"
              style={
                item.metadata.posterUrl
                  ? { backgroundImage: `url(${item.metadata.posterUrl})` }
                  : undefined
              }
              aria-hidden
            />
            <span className="waiting-copy">
              <span className="waiting-title">{item.metadata.title}</span>
              <span className="waiting-meta">{waitingShort(item, t)}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Dashboard() {
  const items = useAllItems();
  const updates = useUnseenUpdates(8);
  const { t } = useI18n();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [selected, setSelected] = useState<LibraryItem | null>(null);
  const [newsDismissed, setNewsDismissed] = useState(false);
  const [query, setQuery] = useState('');
  const visibleUpdates = newsDismissed ? [] : (updates ?? []);

  const data = useMemo(() => {
    const all = items ?? [];
    const byActivity = [...all].sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
    const byAdded = [...all].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
    const recent: LibraryItem[] = [];
    const seenRecent = new Set<string>();
    for (const item of [...byActivity, ...byAdded]) {
      if (seenRecent.has(item.localId)) continue;
      seenRecent.add(item.localId);
      recent.push(item);
      if (recent.length >= 12) break;
    }
    const continueWatching = all.filter(
      (i) =>
        (i.mediaType === 'tv' || i.mediaType === 'movie') &&
        i.trackingState === 'active' &&
        !deriveTvStatus(i).waiting,
    );
    const continuePlaying = all.filter(
      (i) => i.mediaType === 'game' && deriveGamePlayState(i) === 'playing',
    );
    const wantToBuy = all.filter(
      (i) => i.mediaType === 'game' && deriveOwnership(i) === 'not-owned',
    );
    const ownedGames = all.filter((i) => i.mediaType === 'game' && deriveOwnership(i) === 'owned');
    return {
      counts: {
        tv: all.filter((i) => i.mediaType === 'tv').length,
        movie: all.filter((i) => i.mediaType === 'movie').length,
        game: all.filter((i) => i.mediaType === 'game').length,
      },
      continueWatching,
      continuePlaying,
      wantToBuy,
      ownedGames,
      waitingForNext: all.filter((i) => deriveTvStatus(i).waiting),
      recent,
    };
  }, [items]);

  const searchHits = useMemo(() => {
    if (!query.trim()) return [];
    return (items ?? []).filter((item) => matchesLibraryQuery(item, query)).slice(0, 24);
  }, [items, query]);

  const current = selected
    ? ((items ?? []).find((i) => i.localId === selected.localId) ?? null)
    : null;

  const isEmpty = (items?.length ?? 0) === 0;
  const hasShelves =
    data.continueWatching.length +
      data.continuePlaying.length +
      data.wantToBuy.length +
      data.waitingForNext.length +
      data.recent.length >
    0;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">{t('navHome')}</div>
          <div className="page-subtitle">{t('homeSubtitle')}</div>
        </div>
        <Link to="/add" className="btn primary">
          {t('addSomething')}
        </Link>
      </div>

      {!isEmpty ? (
        <div className="search-field search-field-lg" style={{ marginBottom: 22 }}>
          <SearchIcon />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchLibrary')}
            aria-label={t('searchLibrary')}
          />
        </div>
      ) : null}

      {items === undefined ? (
        <div className="type-launch">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 96 }} />
          ))}
        </div>
      ) : isEmpty ? (
        <div className="empty">
          <div className="emoji">🍿</div>
          <h3>{t('emptyLibrary')}</h3>
          <p>{t('emptyLibraryHint')}</p>
          <Link to="/add" className="btn primary" style={{ marginTop: 14 }}>
            {t('addFirstTitle')}
          </Link>
        </div>
      ) : (
        <>
          <TypeLaunch counts={data.counts} gameOwned={data.ownedGames.length} />

          {query.trim() ? (
            searchHits.length > 0 ? (
              <Shelf
                title={t('titlesCount', { n: searchHits.length })}
                items={searchHits}
                onOpen={setSelected}
              />
            ) : (
              <div className="notice">{t('noTitlesMatch', { q: query })}</div>
            )
          ) : (
            <>
              {visibleUpdates.length > 0 && (
                <div className="section">
                  <div className="section-head">
                    <h2>{t('whatsNew')}</h2>
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => {
                        setNewsDismissed(true);
                        void clearUpdates();
                      }}
                    >
                      {t('gotIt')}
                    </button>
                  </div>
                  {visibleUpdates.map((u) => (
                    <div className="update-item" key={u.id}>
                      <span className="dot" aria-hidden />
                      <span className="u-msg">{u.message}</span>
                      <span className="u-time">{formatRelative(u.createdAt)}</span>
                    </div>
                  ))}
                </div>
              )}

              <Shelf
                title={t('continueWatching')}
                items={data.continueWatching}
                onOpen={setSelected}
                href={
                  data.continueWatching.every((i) => i.mediaType === 'movie')
                    ? '/movies?shelf=watching'
                    : '/tv?shelf=watching'
                }
              />
              <Shelf
                title={t('continuePlaying')}
                items={data.continuePlaying}
                onOpen={setSelected}
                href="/games?shelf=owned"
              />
              <Shelf
                title={t('wantToBuy')}
                items={data.wantToBuy}
                onOpen={setSelected}
                href="/games?shelf=want"
              />
              <WaitingShelf items={data.waitingForNext} onOpen={setSelected} />
              <Shelf title={t('recent')} items={data.recent} onOpen={setSelected} />

              {!hasShelves ? <div className="notice">{t('homeFillHint')}</div> : null}
            </>
          )}
        </>
      )}

      {current && (
        <DetailPanel
          item={current}
          onClose={() => setSelected(null)}
          onChange={(changes) => update(current.localId, changes)}
          onRemove={() => {
            remove(current.localId);
            setSelected(null);
          }}
          onRefresh={() => refresh(current)}
          refreshing={refreshingId === current.localId}
          refreshError={refreshError}
        />
      )}
    </div>
  );
}
