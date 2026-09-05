import { useMemo, useState } from 'react';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { DetailPanel } from '../components/DetailPanel';
import { Select } from '../components/Select';
import { ACTIVITY_LABELS, buildDiary, groupDiaryByMonth } from '../domain/activity';
import { MEDIA_LABELS } from '../domain/media';
import type { ActivityKind, MediaType } from '../domain/types';
import { formatDate } from '../utils/time';
import { formatRelative } from '../utils/relativeTime';

const KINDS: (ActivityKind | 'all')[] = ['all', 'completed', 'rewatch', 'started', 'added'];

export function ActivityPage() {
  const items = useAllItems();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [typeFilter, setTypeFilter] = useState<MediaType | 'all'>('all');
  const [kindFilter, setKindFilter] = useState<ActivityKind | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const groups = useMemo(() => {
    let entries = buildDiary(items ?? []);
    if (typeFilter !== 'all') entries = entries.filter((e) => e.item.mediaType === typeFilter);
    if (kindFilter !== 'all') entries = entries.filter((e) => e.kind === kindFilter);
    return groupDiaryByMonth(entries);
  }, [items, typeFilter, kindFilter]);

  const selected = selectedId
    ? ((items ?? []).find((i) => i.localId === selectedId) ?? null)
    : null;
  const empty = items !== undefined && groups.length === 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Diary</div>
          <div className="page-subtitle">
            A log of what you added, started, finished, and rewatched — kept on this device.
          </div>
        </div>
        <div className="toolbar" style={{ margin: 0 }}>
          <Select
            className="select-compact"
            ariaLabel="Filter by type"
            value={typeFilter}
            onChange={(value) => setTypeFilter(value as MediaType | 'all')}
            options={[
              { value: 'all', label: 'All types' },
              { value: 'tv', label: 'TV Shows' },
              { value: 'movie', label: 'Movies' },
              { value: 'game', label: 'Games' },
            ]}
          />
          <Select
            className="select-compact"
            ariaLabel="Filter by activity"
            value={kindFilter}
            onChange={(value) => setKindFilter(value as ActivityKind | 'all')}
            options={KINDS.map((k) => ({
              value: k,
              label: k === 'all' ? 'All activity' : ACTIVITY_LABELS[k],
            }))}
          />
        </div>
      </div>

      {items === undefined ? (
        <div className="skeleton" style={{ height: 220 }} />
      ) : empty ? (
        <div className="empty">
          <div className="emoji">📓</div>
          <h3>Nothing in the diary yet</h3>
          <p>Add a title, start it, or mark it finished — each action lands here.</p>
        </div>
      ) : (
        groups.map((group) => (
          <div className="section" key={group.month}>
            <div className="section-head">
              <h2>{group.label}</h2>
              <span className="section-more">{group.entries.length}</span>
            </div>
            {group.entries.map((entry) => (
              <button
                type="button"
                className="result diary-row"
                key={entry.key}
                onClick={() => setSelectedId(entry.item.localId)}
              >
                <div
                  className="thumb"
                  style={
                    entry.item.metadata.posterUrl
                      ? { backgroundImage: `url(${entry.item.metadata.posterUrl})` }
                      : undefined
                  }
                />
                <div className="info">
                  <h4>{entry.item.metadata.title}</h4>
                  <p>
                    {ACTIVITY_LABELS[entry.kind]} · {MEDIA_LABELS[entry.item.mediaType]}
                    {entry.item.personalRating != null ? ` · ${entry.item.personalRating}/10` : ''}
                    {entry.item.notes ? ` · ${entry.item.notes.slice(0, 80)}` : ''}
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontWeight: 700 }}>{formatDate(entry.at)}</div>
                  <div className="upcoming-when">{formatRelative(entry.at)}</div>
                </div>
              </button>
            ))}
          </div>
        ))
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
