import { useEffect, useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { isUpcoming } from '../domain/media';
import { providersOf } from '../domain/watchProviders';
import { useMarkActions } from '../hooks/useDiscover';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import type { ProviderSearchResult } from '../providers/types';
import { releaseYear } from '../utils/time';
import { Dialog } from './Dialog';
import { AddIcon, CheckIcon, PlayIcon } from './icons';

interface Props {
  result: ProviderSearchResult;
  /** In Discover, what was seen long ago is only noted; in search it goes to the library. */
  discover?: boolean;
  onClose: () => void;
}

/** What a title is about and where to watch it, before deciding anything. */
export function PreviewDialog({ result, discover, onClose }: Props) {
  const { tmdb } = useSettings();
  const f = useI18n();
  const { t } = f;
  const { add } = useTitleActions();
  const { mark } = useMarkActions();
  const [details, setDetails] = useState<ProviderSearchResult>();
  const [failed, setFailed] = useState(false);
  const { providerId, mediaType } = result;

  useEffect(() => {
    const controller = new AbortController();
    tmdb
      .getPreview(providerId, mediaType, controller.signal)
      .then(setDetails)
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [tmdb, providerId, mediaType]);

  const { title, overview, backdropUrl, genres, releaseDate } = result.metadata;
  const metadata = details?.metadata;
  const score = details?.score ?? result.score;
  const votes = details?.votes ?? result.votes;
  const services = providersOf(metadata?.watchProviders);
  const size =
    mediaType === 'movie'
      ? metadata?.runtimeMinutes && f.duration(metadata.runtimeMinutes)
      : metadata?.totalSeasons && f.count(metadata.totalSeasons, 'seasonsOne', 'seasonsMany');
  const facts = [
    t(mediaType),
    releaseYear(releaseDate),
    size,
    ...(genres.length ? genres : (metadata?.genres ?? [])).slice(0, 3).map(f.genre),
  ].filter(Boolean);

  const run = (action: Promise<void>) => {
    onClose();
    void action;
  };

  return (
    <Dialog open onClose={onClose} title={title} className="dialog-preview">
      <div className="preview-art">
        {backdropUrl ? <img src={backdropUrl.replace('/w1280/', '/w780/')} alt="" /> : null}
      </div>
      <p className="facts">
        {facts.map((fact) => (
          <span key={fact}>{fact}</span>
        ))}
      </p>
      {score && votes ? (
        <p className="preview-score">
          <strong>{t('scoreOf', { n: f.score(score) })}</strong>{' '}
          {t('scoreVotes', { n: votes.toLocaleString(f.lang) })}
        </p>
      ) : null}
      <p className="preview-overview">{overview || metadata?.overview || t('noOverview')}</p>
      <div className="preview-services">
        <h3>{t('whereToWatch')}</h3>
        {services.length > 0 ? (
          <ul className="services">
            {services.map((name) => (
              <li key={name} className="service">
                {metadata?.watchProviderLogos?.[name] ? (
                  <img src={metadata.watchProviderLogos[name]} alt="" />
                ) : null}
                {name}
              </li>
            ))}
          </ul>
        ) : (
          <p>{t(details ? 'noServices' : failed ? 'servicesFailed' : 'keyChecking')}</p>
        )}
      </div>
      <div className="preview-actions">
        <button type="button" className="button add-later" onClick={() => run(add(result))}>
          <AddIcon />
          {t('addWatchlist')}
        </button>
        {isUpcoming(result.metadata) ? null : (
          <button
            type="button"
            className="button add-seen"
            onClick={() => run(discover ? mark(result, 'seen') : add(result, true))}
          >
            <CheckIcon />
            {t(discover ? 'seenBefore' : 'addSeen')}
          </button>
        )}
        {details?.trailer ? (
          <a
            className="button"
            href={`https://www.youtube.com/watch?v=${details.trailer}`}
            target="_blank"
            rel="noreferrer"
          >
            <PlayIcon />
            {t('trailer')}
          </a>
        ) : null}
        {discover ? (
          <button type="button" className="button" onClick={() => run(mark(result, 'hidden'))}>
            {t('notInterested')}
          </button>
        ) : null}
        <button type="button" className="button" onClick={onClose}>
          {t('close')}
        </button>
      </div>
    </Dialog>
  );
}
