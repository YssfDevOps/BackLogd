import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { TagIcon, TvIcon } from '../components/icons';
import { libraryPathFor, uniqueTags, uniqueWatchProviders } from '../domain/activity';
import { itemHasWatchProvider } from '../domain/watchProviders';
import type { LibraryItem } from '../domain/types';

function titleCount(n: number): string {
  return n === 1 ? '1 title' : `${n} titles`;
}

export function CollectionsPage() {
  const items = useAllItems();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [params, setParams] = useSearchParams();
  const tag = params.get('tag');
  const setTag = (next: string | null) => {
    const nextParams = new URLSearchParams(params);
    if (next) nextParams.set('tag', next);
    else nextParams.delete('tag');
    setParams(nextParams, { replace: true });
  };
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
          <div className="page-title">Shelves</div>
          <div className="page-subtitle">
            Your library, sliced two ways: tags you add, and where a title streams. This is not a
            second catalog — it is a faster way to find something you already own.
          </div>
        </div>
      </div>

      {items === undefined ? (
        <div className="skeleton" style={{ height: 180 }} />
      ) : (
        <div className="collection-board">
          <section className="collection-panel" aria-labelledby="tags-heading">
            <div className="collection-kicker">
              <TagIcon />
              Your tags
            </div>
            <h2 id="tags-heading">Personal shelves</h2>
            <p className="collection-lede">
              Tag a title “comfort” or “with friends” from its detail card. Those labels become
              shelves here.
            </p>
            {tags.length === 0 ? (
              <div className="notice">
                No tags yet. Open any title and type a few labels — they show up immediately.
              </div>
            ) : (
              <div className="tag-shelf-grid">
                {tags.map((row) => (
                  <button
                    type="button"
                    key={row.tag}
                    className={`tag-shelf ${tag === row.tag ? 'active' : ''}`}
                    aria-pressed={tag === row.tag}
                    onClick={() => setTag(tag === row.tag ? null : row.tag)}
                  >
                    <span className="tag-hash">#</span>
                    <span className="tag-name">{row.tag}</span>
                    <span className="tag-meta">{titleCount(row.count)}</span>
                  </button>
                ))}
              </div>
            )}
            {tag ? (
              <div className="collection-results">
                <div className="section-head">
                  <h3>
                    #{tag}
                    <span className="collection-result-count">{titleCount(tagged.length)}</span>
                  </h3>
                  <button type="button" className="btn ghost sm" onClick={() => setTag(null)}>
                    Clear
                  </button>
                </div>
                {tagged.length === 0 ? (
                  <div className="notice">No titles with that tag.</div>
                ) : (
                  <div className="shelf-grid">
                    {tagged.map((item) => (
                      <MediaCard key={item.localId} item={item} onOpen={setSelected} />
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </section>

          <section
            className="collection-panel collection-panel-services"
            aria-labelledby="watch-heading"
          >
            <div className="collection-kicker">
              <TvIcon />
              Streaming
            </div>
            <h2 id="watch-heading">On streaming</h2>
            <p className="collection-lede">
              Services are grouped — Apple TV, Prime Video, and Max each appear once, even when TMDB
              lists channel variants.
            </p>
            {providers.length === 0 ? (
              <div className="notice">
                Refresh a movie or show after setting a TMDB key to pull services for your region.
              </div>
            ) : (
              <div className="service-list">
                {providers.map((name) => {
                  const matches = (items ?? []).filter((i) =>
                    itemHasWatchProvider(i.metadata.watchProviders, name),
                  );
                  const hit = matches[0];
                  return (
                    <Link
                      key={name}
                      className="service-row"
                      to={`${libraryPathFor(hit?.mediaType ?? 'movie')}?watch=${encodeURIComponent(name)}`}
                    >
                      <span>
                        {name}
                        <span className="service-count">{titleCount(matches.length)}</span>
                      </span>
                      <span className="service-go">Open</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>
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
