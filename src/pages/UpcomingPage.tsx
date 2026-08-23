import { useMemo, useState } from 'react';
import { useAllItems } from '../hooks/useLibrary';
import type { MediaType } from '../domain/types';
import { MEDIA_LABELS } from '../domain/media';
import { formatDate } from '../utils/time';

const TYPE_EMOJI: Record<MediaType, string> = { tv: '📺', movie: '🎬', game: '🎮' };

export function UpcomingPage() {
  const items = useAllItems();
  const [typeFilter, setTypeFilter] = useState<MediaType | 'all'>('all');

  const upcoming = useMemo(() => {
    let list = (items ?? []).filter(
      (i) => i.metadata.releaseState === 'upcoming' || (i.metadata.releaseDate ?? '') > todayIso(),
    );
    if (typeFilter !== 'all') list = list.filter((i) => i.mediaType === typeFilter);
    return list.sort((a, b) =>
      (a.metadata.releaseDate ?? '9999').localeCompare(b.metadata.releaseDate ?? '9999'),
    );
  }, [items, typeFilter]);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Upcoming</div>
          <div className="page-subtitle">Release dates across your whole library.</div>
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as MediaType | 'all')}
          style={{ width: 'auto' }}
          aria-label="Filter by type"
        >
          <option value="all">All types</option>
          <option value="tv">TV Shows</option>
          <option value="movie">Movies</option>
          <option value="game">Games</option>
        </select>
      </div>

      {items === undefined ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : upcoming.length === 0 ? (
        <div className="empty">
          <div className="emoji">📅</div>
          <h3>Nothing upcoming</h3>
          <p>Add unreleased movies, shows, or games to track their release dates here.</p>
        </div>
      ) : (
        <div>
          {upcoming.map((item) => (
            <div className="result" key={item.localId}>
              <div
                className="thumb"
                style={
                  item.metadata.posterUrl
                    ? { backgroundImage: `url(${item.metadata.posterUrl})` }
                    : undefined
                }
              />
              <div className="info">
                <h4>
                  {TYPE_EMOJI[item.mediaType]} {item.metadata.title}
                </h4>
                <p>
                  {MEDIA_LABELS[item.mediaType]} · {item.metadata.genres.join(', ') || 'No genres'}
                </p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 700 }}>{formatDate(item.metadata.releaseDate)}</div>
                <div className="badge upcoming" style={{ position: 'static', marginTop: 6 }}>
                  Upcoming
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
