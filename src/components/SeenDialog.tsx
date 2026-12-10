import { useEffect, useRef, useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { markKey } from '../domain/marks';
import type { MediaType } from '../domain/types';
import { useMarkActions, useMarks } from '../hooks/useDiscover';
import { useAllItems } from '../hooks/useLibrary';
import { useI18n } from '../i18n/useI18n';
import type { ProviderSearchResult, SagaResult } from '../providers/types';
import { loadFamous, loadSagas } from '../services/discover';
import { Dialog } from './Dialog';
import { CheckIcon } from './icons';
import { Poster } from './Poster';
import { Segmented } from './Segmented';

interface Props {
  initialType: MediaType;
  /** Says whether anything was marked, to work out new recommendations. */
  onClose: (changed: boolean) => void;
}

/**
 * Famous titles to tick off in a moment. What was seen before using the app
 * teaches Discover, and stays out of the library and the statistics.
 */
export function SeenDialog({ initialType, onClose }: Props) {
  const { t } = useI18n();
  const [mediaType, setMediaType] = useState(initialType);
  const changed = useRef(false);
  const close = () => onClose(changed.current);
  return (
    <Dialog
      open
      onClose={close}
      title={t('seenPrompt')}
      className="dialog-seen"
      actions={
        <button type="button" className="button primary" onClick={close}>
          {t('done')}
        </button>
      }
    >
      <p>{t('seenDialogHint')}</p>
      <Segmented
        label={t('manualType')}
        value={mediaType}
        onChange={setMediaType}
        options={[
          { value: 'movie', label: t('navMovies') },
          { value: 'tv', label: t('navTv') },
        ]}
      />
      <Choices key={mediaType} mediaType={mediaType} onChange={() => (changed.current = true)} />
    </Dialog>
  );
}

function Choices({ mediaType, onChange }: { mediaType: MediaType; onChange: () => void }) {
  const { t } = useI18n();
  const { tmdb } = useSettings();
  const items = useAllItems();
  const marks = useMarks();
  const { set, setSaga } = useMarkActions();
  const [sagas, setSagas] = useState<SagaResult[]>([]);
  const [titles, setTitles] = useState<ProviderSearchResult[]>([]);
  const [page, setPage] = useState(1);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [busy, setBusy] = useState<string>();

  useEffect(() => {
    let active = true;
    setState('loading');
    loadFamous(tmdb, mediaType, page)
      .then((more) => {
        if (!active) return;
        setTitles((old) => {
          const known = new Set(old.map(markKey));
          return [...old, ...more.filter((r) => !known.has(markKey(r)))];
        });
        setState('ready');
      })
      .catch(() => active && setState('failed'));
    return () => {
      active = false;
    };
  }, [tmdb, mediaType, page]);

  useEffect(() => {
    if (mediaType !== 'movie') return undefined;
    let active = true;
    loadSagas(tmdb)
      .then((found) => active && setSagas(found))
      .catch(() => {
        // The titles on their own are enough.
      });
    return () => {
      active = false;
    };
  }, [tmdb, mediaType]);

  const isSeen = (key: string) => marks?.[key]?.state === 'seen';
  const owned = new Set((items ?? []).map(markKey));

  const choice = (key: string, name: string, posterUrl: string | undefined, toggle: () => void) => (
    <li key={key}>
      <button
        type="button"
        className="seen-choice"
        aria-pressed={isSeen(key)}
        disabled={busy === key}
        onClick={() => {
          onChange();
          toggle();
        }}
      >
        <span className="title-card-art">
          <Poster src={posterUrl} title={name} className="poster" />
          {isSeen(key) ? (
            <span className="done-mark">
              <CheckIcon />
            </span>
          ) : null}
        </span>
        <span className="card-title">{name}</span>
      </button>
    </li>
  );

  return (
    <div className="seen-scroll">
      {sagas.length > 0 ? (
        <>
          <h3>{t('seenSagas')}</h3>
          <ul className="seen-grid">
            {sagas.map((saga) =>
              choice(saga.id, saga.name, saga.posterUrl, () => {
                setBusy(saga.id);
                void setSaga(saga, isSeen(saga.id) ? 'none' : 'seen')
                  .catch(() => setState('failed'))
                  .finally(() => setBusy(undefined));
              }),
            )}
          </ul>
          <h3>{t('seenTitles')}</h3>
        </>
      ) : null}
      <ul className="seen-grid">
        {titles
          .filter((r) => !owned.has(markKey(r)))
          .map((result) => {
            const key = markKey(result);
            return choice(key, result.metadata.title, result.metadata.posterUrl, () => {
              void set([key], isSeen(key) ? 'none' : 'seen');
            });
          })}
      </ul>
      {state === 'failed' ? <p role="alert">{t('discoverFailed')}</p> : null}
      <button
        type="button"
        className="button"
        disabled={state === 'loading'}
        onClick={() => setPage((n) => n + 1)}
      >
        {t(state === 'loading' ? 'keyChecking' : 'showAll')}
      </button>
    </div>
  );
}
