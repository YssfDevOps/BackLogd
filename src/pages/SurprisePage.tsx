import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { backlogCandidates, pickFromBacklog, type PickerFilters } from '../domain/picker';
import type { LibraryItem, MediaType } from '../domain/types';
import { formatReleaseLabel } from '../utils/time';

const TYPES: { value: MediaType | 'all'; label: string }[] = [
  { value: 'all', label: 'Anything' },
  { value: 'tv', label: 'TV' },
  { value: 'movie', label: 'Movie' },
  { value: 'game', label: 'Game' },
];

const DURATIONS: { value: string; hours?: number; label: string }[] = [
  { value: '', label: 'Any length' },
  { value: '2', hours: 2, label: 'Under 2 hours' },
  { value: '5', hours: 5, label: 'Under 5 hours' },
  { value: '10', hours: 10, label: 'Under 10 hours' },
];

export function SurprisePage() {
  const items = useAllItems();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [mediaType, setMediaType] = useState<MediaType | 'all'>('all');
  const [maxHours, setMaxHours] = useState('');
  const [pick, setPick] = useState<LibraryItem | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noMatch, setNoMatch] = useState(false);
  const [spinning, setSpinning] = useState(false);

  const filters: PickerFilters = useMemo(
    () => ({
      mediaType,
      ...(maxHours ? { maxHours: Number(maxHours) } : {}),
    }),
    [mediaType, maxHours],
  );
  const candidateCount = backlogCandidates(items ?? [], filters).length;

  const roll = () => {
    setSpinning(true);
    window.setTimeout(() => {
      const chosen = pickFromBacklog(items ?? [], filters);
      setPick(chosen ?? null);
      setNoMatch(!chosen);
      setSpinning(false);
    }, 240);
  };

  const selected = selectedId
    ? ((items ?? []).find((i) => i.localId === selectedId) ?? null)
    : null;
  const livePick = pick ? ((items ?? []).find((i) => i.localId === pick.localId) ?? pick) : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Surprise me</div>
          <div className="page-subtitle">
            One pick from your planned backlog. Unreleased titles stay on Upcoming.
          </div>
        </div>
      </div>

      <div className={`surprise-stage ${livePick ? 'has-pick' : ''}`}>
        <div className="surprise-controls">
          <p className="lede">
            {items === undefined
              ? 'Loading your library…'
              : `${candidateCount} released planned title${candidateCount === 1 ? '' : 's'} match this filter.`}
          </p>
          <div className="field">
            <label>What kind of night?</label>
            <div className="choice-grid">
              {TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  className={`choice-chip ${mediaType === t.value ? 'active' : ''}`}
                  onClick={() => setMediaType(t.value)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>How much time?</label>
            <div className="choice-grid">
              {DURATIONS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  className={`choice-chip ${maxHours === d.value ? 'active' : ''}`}
                  onClick={() => setMaxHours(d.value)}
                >
                  {d.label}
                </button>
              ))}
            </div>
            <span className="hint">
              Time filters apply to movies and games with a known length.
            </span>
          </div>
          <button className="btn primary" onClick={roll} disabled={!items?.length || spinning}>
            {spinning ? 'Picking…' : livePick ? 'Pick again' : 'Pick for me'}
          </button>
        </div>

        <div className="surprise-result">
          {livePick ? (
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
          ) : noMatch ? (
            <div className="empty" style={{ margin: 0 }}>
              <div className="emoji">🎲</div>
              <h3>Nothing matched</h3>
              <p>Widen the type or time, or add a released Planned title.</p>
            </div>
          ) : (
            <div className="empty" style={{ margin: 0 }}>
              <div className="emoji">✦</div>
              <h3>Ready when you are</h3>
              <p>Choose a type if you want, then let BackLogd pick one title.</p>
            </div>
          )}
        </div>
      </div>

      {items && items.length === 0 ? (
        <div className="empty" style={{ marginTop: 18 }}>
          <div className="emoji">🎲</div>
          <h3>Your backlog is empty</h3>
          <p>Add a few Planned titles, then come back here.</p>
          <Link to="/add" className="btn primary" style={{ marginTop: 14 }}>
            Add something
          </Link>
        </div>
      ) : null}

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
