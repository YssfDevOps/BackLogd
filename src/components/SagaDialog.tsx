import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { useMarkActions } from '../hooks/useDiscover';
import { useI18n } from '../i18n/useI18n';
import type { SagaInfo, SagaResult } from '../providers/types';
import { releaseYear } from '../utils/time';
import { Dialog } from './Dialog';
import { CheckIcon } from './icons';
import { Poster } from './Poster';

interface Props {
  saga: SagaResult;
  onClose: () => void;
}

/**
 * A saga in Discover. Seeing it is only a mark, the same as in “What have you already
 * seen?”: nothing reaches the library unless the user opens the saga and adds parts.
 */
export function SagaDialog({ saga, onClose }: Props) {
  const { tmdb } = useSettings();
  const f = useI18n();
  const { t } = f;
  const toast = useToast();
  const { set, setSaga } = useMarkActions();
  const [info, setInfo] = useState<SagaInfo>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    tmdb
      .getSaga(saga.id)
      .then((found) => active && setInfo(found))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [tmdb, saga.id]);

  const parts = info?.parts ?? [];
  const run = (action: () => Promise<void>, message: string, undo: () => Promise<void>) => {
    onClose();
    void action().then(() => toast(message, { label: t('undo'), run: () => void undo() }));
  };

  return (
    <Dialog open onClose={onClose} title={saga.name} className="dialog-preview dialog-saga">
      <div className="preview-art">
        {info?.backdropUrl ? (
          <img src={info.backdropUrl.replace('/w1280/', '/w780/')} alt="" />
        ) : null}
      </div>
      <p className="facts">
        <span>{info ? f.count(parts.length, 'moviesOne', 'moviesMany') : '…'}</span>
        {parts.length > 1 ? (
          <span>
            {releaseYear(parts[0].metadata.releaseDate)}–
            {releaseYear(parts.at(-1)?.metadata.releaseDate)}
          </span>
        ) : null}
      </p>
      {failed ? <p>{t('discoverFailed')}</p> : null}
      <ul className="saga-strip" aria-busy={!info}>
        {(info ? parts : Array.from({ length: 6 }, () => undefined)).map((part, i) => (
          <li key={part?.providerId ?? i}>
            {part ? (
              <>
                <Poster src={part.metadata.posterUrl} title={part.metadata.title} width={84} />
                <span>{part.metadata.title}</span>
              </>
            ) : (
              <span className="art poster" />
            )}
          </li>
        ))}
      </ul>
      <div className="preview-actions">
        <button
          type="button"
          className="button add-seen"
          disabled={!info}
          onClick={() =>
            run(
              () => setSaga(saga, 'seen'),
              t('markedSeen', { title: saga.name }),
              () => setSaga(saga, 'none'),
            )
          }
        >
          <CheckIcon />
          {t('sagaSeenAll')}
        </button>
        <button
          type="button"
          className="button"
          onClick={() =>
            run(
              () => set([saga.id], 'hidden'),
              t('markedHidden', { title: saga.name }),
              () => set([saga.id], 'none'),
            )
          }
        >
          {t('notInterested')}
        </button>
        <Link
          className="button"
          viewTransition
          to={`/collections/saga/${encodeURIComponent(saga.id)}`}
          onClick={onClose}
        >
          {t('sagaOpen')}
        </Link>
        <button type="button" className="button" onClick={onClose}>
          {t('close')}
        </button>
      </div>
    </Dialog>
  );
}
