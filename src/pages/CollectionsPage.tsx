import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { uniqueTags, uniqueWatchProviders, libraryPathFor } from '../domain/activity';
import { MEDIA_LABELS } from '../domain/media';
import type { LibraryItem } from '../domain/types';

export function CollectionsPage() {
  const items = useAllItems();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [tag, setTag] = useState<string | null>(null);
  const [selected, setSelected] = useState<LibraryItem | null>(null);

  const tags = useMemo(() => uniqueTags(items ?? []), [items]);
  const providers = useMemo(() => uniqueWatchProviders(items ?? []), [items]);
  const tagged = useMemo(
    () => (tag ? (items ?? []).filter((i) => i.tags.includes(tag)) : []),
    [items, tag],
  );

  const current = selected
    ? ((items ?? []).find((i) => i.localId === selected.localId) ?? null)
    : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Collections</div>
          <div className="page-subtitle">
            Tags you add on titles become shelves. Streaming services from TMDB jump into the
            matching library filter.
          </div>
        </div>
      </div>

      {items === undefined ? (
        <div className="skeleton" style={{ height: 180 }} />
      ) : (
        <>
          <div className="section">
            <div className="section-head">
              <h2>Your tags</h2>
            </div>
            {tags.length === 0 ? (
              <div className="notice">
                Open a title and add tags like <code>comfort</code> or <code>2026-goals</code> to
                build collections.
              </div>
            ) : (
              <div className="chip-cloud">
                {tags.map((row) => (
                  <button
                    type="button"
                    key={row.tag}
                    className={`chip clickable ${tag === row.tag ? 'active' : ''}`}
                    onClick={() => setTag(tag === row.tag ? null : row.tag)}
                  >
                    {row.tag}
                    <span className="chip-count">{row.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {tag ? (
            <div className="section">
              <div className="section-head">
                <h2>Tagged “{tag}”</h2>
                <button type="button" className="btn ghost sm" onClick={() => setTag(null)}>
                  Clear
                </button>
              </div>
              {tagged.length === 0 ? (
                <div className="notice">No titles with that tag.</div>
              ) : (
                <div className="grid">
                  {tagged.map((item) => (
                    <MediaCard key={item.localId} item={item} onOpen={setSelected} />
                  ))}
                </div>
              )}
            </div>
          ) : null}

          <div className="section">
            <div className="section-head">
              <h2>Where you can watch</h2>
            </div>
            {providers.length === 0 ? (
              <div className="notice">
                Refresh movie or TV metadata to pull streaming services for your region.
              </div>
            ) : (
              <div className="chip-cloud">
                {providers.map((name) => (
                  <Link
                    key={name}
                    className="chip clickable"
                    to={`/movies?watch=${encodeURIComponent(name)}`}
                  >
                    {name}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="section">
            <div className="section-head">
              <h2>Jump to a library</h2>
            </div>
            <div className="stat-grid">
              {(['tv', 'movie', 'game'] as const).map((t) => (
                <Link key={t} to={libraryPathFor(t)} className="stat">
                  <div className="num">{(items ?? []).filter((i) => i.mediaType === t).length}</div>
                  <div className="label">{MEDIA_LABELS[t]}</div>
                </Link>
              ))}
            </div>
          </div>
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
