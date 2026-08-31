import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { markUpdatesSeen, useUpdates } from '../hooks/useRefresh';
import type { LibraryItem } from '../domain/types';
import { MEDIA_LABELS } from '../domain/media';
import { deriveGamePlayState, deriveOwnership } from '../domain/game';
import { queuedItems } from '../domain/queue';
import { becauseYouLiked } from '../domain/recommend';
import { deriveTvStatus } from '../domain/tvStatus';
import { formatRelative } from '../utils/relativeTime';

function Rail({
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
  if (items.length === 0) return null;
  return (
    <div className="section">
      <div className="section-head">
        <h2>{title}</h2>
        {href ? (
          <Link to={href} className="section-more">
            View all
          </Link>
        ) : null}
      </div>
      <div className="row">
        {items.map((item) => (
          <MediaCard key={item.localId} item={item} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

export function Dashboard() {
  const items = useAllItems();
  const updates = useUpdates(8);
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [selected, setSelected] = useState<LibraryItem | null>(null);

  const unseenUpdates = updates?.filter((u) => !u.seen) ?? [];

  const data = useMemo(() => {
    const all = items ?? [];
    const byActivity = [...all].sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
    const byAdded = [...all].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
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
        total: all.length,
        tv: all.filter((i) => i.mediaType === 'tv').length,
        movie: all.filter((i) => i.mediaType === 'movie').length,
        game: all.filter((i) => i.mediaType === 'game').length,
      },
      continueWatching,
      continuePlaying,
      wantToBuy,
      ownedGames,
      upNext: queuedItems(all),
      becauseYouLiked: becauseYouLiked(all),
      waitingForNext: all.filter((i) => deriveTvStatus(i).waiting),
      favorites: all.filter((i) => i.favorite),
      upcoming: all
        .filter((i) => i.metadata.releaseState === 'upcoming')
        .sort((a, b) => (a.metadata.releaseDate ?? '').localeCompare(b.metadata.releaseDate ?? '')),
      recent: byAdded.slice(0, 12),
      recentlyActive: byActivity.slice(0, 12),
    };
  }, [items]);

  const current = selected
    ? ((items ?? []).find((i) => i.localId === selected.localId) ?? null)
    : null;

  const isEmpty = (items?.length ?? 0) === 0;
  const hasRails =
    data.upNext.length +
      data.continueWatching.length +
      data.continuePlaying.length +
      data.wantToBuy.length +
      data.waitingForNext.length +
      data.upcoming.length +
      data.favorites.length +
      data.becauseYouLiked.length +
      data.recent.length >
    0;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Welcome back</div>
          <div className="page-subtitle">What are you watching, playing, and waiting for next?</div>
        </div>
        <Link to="/add" className="btn primary">
          Add something
        </Link>
      </div>

      {items === undefined ? (
        <div className="stat-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 84 }} />
          ))}
        </div>
      ) : isEmpty ? (
        <div className="empty">
          <div className="emoji">🍿</div>
          <h3>Your library is empty</h3>
          <p>Add a TV show, movie, or game to start tracking your progress.</p>
          <Link to="/add" className="btn primary" style={{ marginTop: 14 }}>
            Add your first title
          </Link>
        </div>
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat">
              <div className="num">{data.counts.total}</div>
              <div className="label">Total titles</div>
            </div>
            <Link to="/tv" className="stat">
              <div className="num">{data.counts.tv}</div>
              <div className="label">{MEDIA_LABELS.tv}</div>
            </Link>
            <Link to="/movies" className="stat">
              <div className="num">{data.counts.movie}</div>
              <div className="label">{MEDIA_LABELS.movie}</div>
            </Link>
            <Link to="/games" className="stat">
              <div className="num">{data.counts.game}</div>
              <div className="label">{MEDIA_LABELS.game}</div>
            </Link>
            {data.counts.game > 0 ? (
              <>
                <Link to="/games?shelf=owned" className="stat">
                  <div className="num">{data.ownedGames.length}</div>
                  <div className="label">Owned games</div>
                </Link>
                <Link to="/games?shelf=want" className="stat">
                  <div className="num">{data.wantToBuy.length}</div>
                  <div className="label">Want to buy</div>
                </Link>
              </>
            ) : null}
          </div>

          {updates && updates.length > 0 && (
            <div className="section">
              <div className="section-head">
                <h2>What's new</h2>
                {unseenUpdates.length > 0 ? (
                  <button type="button" className="btn ghost sm" onClick={() => markUpdatesSeen()}>
                    Mark as read
                  </button>
                ) : null}
              </div>
              {updates.map((u) => (
                <div className="update-item" key={u.id}>
                  <span className="dot" aria-hidden />
                  <span className="u-msg">{u.message}</span>
                  <span className="u-time">{formatRelative(u.createdAt)}</span>
                </div>
              ))}
            </div>
          )}

          {data.upNext.length > 0 ? (
            <div className="section">
              <div className="section-head">
                <h2>Up next</h2>
                <button
                  type="button"
                  className="btn sm primary"
                  onClick={() => setSelected(data.upNext[0])}
                >
                  Jump in
                </button>
              </div>
              <div className="row">
                {data.upNext.map((item, index) => (
                  <MediaCard key={item.localId} item={item} rank={index + 1} onOpen={setSelected} />
                ))}
              </div>
            </div>
          ) : null}
          <Rail title="Because you liked…" items={data.becauseYouLiked} onOpen={setSelected} />
          <Rail title="Favorites" items={data.favorites} onOpen={setSelected} />
          <Rail
            title="Continue watching"
            items={data.continueWatching}
            onOpen={setSelected}
            href="/tv"
          />
          <Rail
            title="Continue playing"
            items={data.continuePlaying}
            onOpen={setSelected}
            href="/games?shelf=owned"
          />
          <Rail
            title="Want to buy"
            items={data.wantToBuy}
            onOpen={setSelected}
            href="/games?shelf=want"
          />
          <Rail
            title="Waiting for next episode / season"
            items={data.waitingForNext}
            onOpen={setSelected}
            href="/upcoming"
          />
          <Rail
            title="Upcoming releases"
            items={data.upcoming.slice(0, 12)}
            onOpen={setSelected}
            href="/upcoming"
          />
          <Rail title="Recently active" items={data.recentlyActive} onOpen={setSelected} />
          <Rail title="Recently added" items={data.recent} onOpen={setSelected} />

          {!hasRails ? (
            <div className="notice">
              Your library is here — mark a title In progress or add it to Up next to fill this home
              screen.
            </div>
          ) : null}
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
