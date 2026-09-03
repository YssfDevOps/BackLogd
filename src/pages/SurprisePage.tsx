import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { backlogCandidates, pickFromBacklog, type PickerFilters } from '../domain/picker';
import type { LibraryItem, MediaType } from '../domain/types';
import { formatReleaseLabel } from '../utils/time';

export function SurprisePage() {
  const items = useAllItems();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [mediaType, setMediaType] = useState<MediaType | 'all'>('all');
  const [maxHours, setMaxHours] = useState<string>('');
  const [pick, setPick] = useState<LibraryItem | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noMatch, setNoMatch] = useState(false);

  const filters: PickerFilters = {
    mediaType,
    ...(maxHours ? { maxHours: Number(maxHours) } : {}),
  };
  const candidateCount = backlogCandidates(items ?? [], filters).length;

  const roll = () => {
    const chosen = pickFromBacklog(items ?? [], filters);
    setPick(chosen ?? null);
    setNoMatch(!chosen);
  };

  const selected = selectedId
    ? ((items ?? []).find((i) => i.localId === selectedId) ?? null)
    : null;
  // Keep the shown pick in sync with any edits made in the detail panel.
  const livePick = pick ? ((items ?? []).find((i) => i.localId === pick.localId) ?? pick) : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Surprise me</div>
          <div className="page-subtitle">
            Can't decide? Pick a random <strong>released</strong> title from your planned backlog.
            Unreleased movies and shows stay on Upcoming.
          </div>
        </div>
      </div>

      <div className="toolbar">
        <select
          value={mediaType}
          onChange={(e) => setMediaType(e.target.value as MediaType | 'all')}
          aria-label="Media type"
        >
          <option value="all">Any type</option>
          <option value="tv">TV Shows</option>
          <option value="movie">Movies</option>
          <option value="game">Games</option>
        </select>
        <input
          type="number"
          min={1}
          placeholder="Max hours (games/movies)"
          value={maxHours}
          onChange={(e) => setMaxHours(e.target.value)}
          aria-label="Maximum hours"
          style={{ width: 220 }}
        />
        <button className="btn primary" onClick={roll} disabled={(items?.length ?? 0) === 0}>
          {livePick ? 'Pick again' : 'Pick for me'}
        </button>
        <span style={{ color: 'var(--text-2)', fontSize: 13 }}>
          {candidateCount} match{candidateCount === 1 ? '' : 'es'} in backlog
          {candidateCount > 0 ? ' · Up next titles are preferred' : ''}
        </span>
      </div>

      {items && items.length === 0 && (
        <div className="empty">
          <div className="emoji">🎲</div>
          <h3>Your backlog is empty</h3>
          <p>Add some “Planned” titles, then let BackLogd choose one for you.</p>
          <Link to="/add" className="btn primary" style={{ marginTop: 14 }}>
            Add something
          </Link>
        </div>
      )}

      {noMatch && (
        <div className="notice warn">
          No released backlog titles match those filters. Upcoming titles are skipped — try widening
          the type or hours, or add a released Planned title.
        </div>
      )}

      {livePick && (
        <div className="surprise-pick">
          <MediaCard item={livePick} onOpen={(i) => setSelectedId(i.localId)} />
          <div className="surprise-copy">
            <h3>{livePick.metadata.title}</h3>
            <p>
              {formatReleaseLabel(
                livePick.metadata.releaseDate,
                livePick.mediaType === 'movie' ? 'full' : 'year',
              )}
              {livePick.metadata.genres[0] ? ` · ${livePick.metadata.genres[0]}` : ''}
            </p>
            <button className="btn primary" onClick={() => setSelectedId(livePick.localId)}>
              Open details
            </button>
          </div>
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
            setPick(null);
          }}
          onRefresh={() => refresh(selected)}
          refreshing={refreshingId === selected.localId}
          refreshError={refreshError}
        />
      )}
    </div>
  );
}
