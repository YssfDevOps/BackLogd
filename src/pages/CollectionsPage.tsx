import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { MediaCard } from '../components/MediaCard';
import { DetailPanel } from '../components/DetailPanel';
import { TagIcon, TvIcon } from '../components/icons';
import { libraryPathFor, uniqueTags, uniqueWatchProviders } from '../domain/activity';
import { itemHasWatchProvider } from '../domain/watchProviders';
import { franchiseSets } from '../domain/franchise';
import { smartShelves, type SmartShelfId } from '../domain/smartShelves';
import { displayPosterUrl } from '../domain/covers';
import type { LibraryItem } from '../domain/types';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';

function titleCount(n: number): string {
  return String(n);
}

const SMART_LABEL: Record<SmartShelfId, MessageKey> = {
  unreleased: 'smartUnreleased',
  anime: 'smartAnime',
  'dropped-year': 'smartDroppedYear',
  'completed-year': 'smartCompletedYear',
  waiting: 'smartWaiting',
};

export function CollectionsPage() {
  const items = useAllItems();
  const { t } = useI18n();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [params, setParams] = useSearchParams();
  const tag = params.get('tag');
  const setId = params.get('set');
  const setTag = (next: string | null) => {
    const nextParams = new URLSearchParams(params);
    if (next) nextParams.set('tag', next);
    else nextParams.delete('tag');
    setParams(nextParams, { replace: true });
  };
  const setSet = (next: string | null) => {
    const nextParams = new URLSearchParams(params);
    if (next) nextParams.set('set', next);
    else nextParams.delete('set');
    setParams(nextParams, { replace: true });
  };
  const [selected, setSelected] = useState<LibraryItem | null>(null);

  const tags = useMemo(() => uniqueTags(items ?? []), [items]);
  const providers = useMemo(() => uniqueWatchProviders(items ?? []), [items]);
  const sets = useMemo(() => franchiseSets(items ?? []), [items]);
  const smart = useMemo(() => smartShelves(items ?? []), [items]);
  const [smartId, setSmartId] = useState<SmartShelfId | null>(null);
  const smartItems = useMemo(
    () => smart.find((row) => row.id === smartId)?.items ?? [],
    [smart, smartId],
  );
  const tagged = useMemo(
    () => (tag ? (items ?? []).filter((i) => i.tags.includes(tag)) : []),
    [items, tag],
  );
  const setItems = useMemo(() => sets.find((row) => row.id === setId)?.items ?? [], [sets, setId]);
  const currentSet = sets.find((row) => row.id === setId);

  const current = selected
    ? ((items ?? []).find((i) => i.localId === selected.localId) ?? null)
    : null;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">{t('shelvesTitle')}</div>
          <div className="page-subtitle">{t('shelvesSubtitle')}</div>
        </div>
      </div>

      {items === undefined ? (
        <div className="skeleton" style={{ height: 180 }} />
      ) : (
        <div className="collection-board">
          {smart.length > 0 ? (
            <section className="collection-panel" aria-labelledby="smart-heading">
              <div className="collection-kicker">{t('smartShelves')}</div>
              <h2 id="smart-heading">{t('smartShelves')}</h2>
              <p className="collection-lede">{t('smartShelvesLede')}</p>
              <div className="tag-shelf-grid">
                {smart.map((row) => (
                  <button
                    type="button"
                    key={row.id}
                    className={`tag-shelf ${smartId === row.id ? 'active' : ''}`}
                    aria-pressed={smartId === row.id}
                    onClick={() => setSmartId(smartId === row.id ? null : row.id)}
                  >
                    <span className="tag-name">{t(SMART_LABEL[row.id])}</span>
                    <span className="tag-meta">{titleCount(row.items.length)}</span>
                  </button>
                ))}
              </div>
              {smartId ? (
                <div className="collection-results">
                  <div className="section-head">
                    <h3>
                      {t(SMART_LABEL[smartId])}
                      <span className="collection-result-count">
                        {titleCount(smartItems.length)}
                      </span>
                    </h3>
                    <button type="button" className="btn ghost sm" onClick={() => setSmartId(null)}>
                      {t('clear')}
                    </button>
                  </div>
                  <div className="shelf-grid">
                    {smartItems.map((item) => (
                      <MediaCard key={item.localId} item={item} onOpen={setSelected} />
                    ))}
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="collection-panel" aria-labelledby="sets-heading">
            <div className="collection-kicker">{t('sets')}</div>
            <h2 id="sets-heading">{t('sets')}</h2>
            <p className="collection-lede">{t('setsLede')}</p>
            {sets.length === 0 ? (
              <div className="notice">{t('noSets')}</div>
            ) : (
              <div className="tag-shelf-grid">
                {sets.map((row) => (
                  <button
                    type="button"
                    key={row.id}
                    className={`tag-shelf ${setId === row.id ? 'active' : ''}`}
                    aria-pressed={setId === row.id}
                    onClick={() => setSet(setId === row.id ? null : row.id)}
                  >
                    <span
                      className="set-thumb"
                      style={
                        row.posterUrl || displayPosterUrl(row.items[0].metadata)
                          ? {
                              backgroundImage: `url(${row.posterUrl ?? displayPosterUrl(row.items[0].metadata)})`,
                            }
                          : undefined
                      }
                    />
                    <span className="tag-name">{row.name}</span>
                    <span className="tag-meta">{titleCount(row.items.length)}</span>
                  </button>
                ))}
              </div>
            )}
            {currentSet ? (
              <div className="collection-results">
                <div className="section-head">
                  <h3>
                    {currentSet.name}
                    <span className="collection-result-count">{titleCount(setItems.length)}</span>
                  </h3>
                  <button type="button" className="btn ghost sm" onClick={() => setSet(null)}>
                    {t('clear')}
                  </button>
                </div>
                <p className="hint watch-order-hint">{t('watchInOrder')}</p>
                <div className="shelf-grid watch-order-grid">
                  {setItems.map((item, index) => (
                    <div key={item.localId} className="watch-order-item">
                      <span className="watch-order-n">{index + 1}</span>
                      <MediaCard item={item} onOpen={setSelected} />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>

          <div className="collection-split">
            <section className="collection-panel" aria-labelledby="tags-heading">
              <div className="collection-kicker">
                <TagIcon />
                {t('yourTags')}
              </div>
              <h2 id="tags-heading">{t('personalShelves')}</h2>
              <p className="collection-lede">{t('personalShelvesLede')}</p>
              {tags.length === 0 ? (
                <div className="notice">{t('emptyNoTags')}</div>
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
                      {t('clear')}
                    </button>
                  </div>
                  {tagged.length === 0 ? (
                    <div className="notice">{t('noTitlesWithTag')}</div>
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
                {t('onStreaming')}
              </div>
              <h2 id="watch-heading">{t('onStreaming')}</h2>
              <p className="collection-lede">{t('streamingLede')}</p>
              {providers.length === 0 ? (
                <div className="notice">{t('emptyNoServices')}</div>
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
                        <span className="service-go">{t('openSet')}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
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
