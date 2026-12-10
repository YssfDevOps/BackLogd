import { Link } from 'react-router-dom';
import type { LibraryItem } from '../domain/types';
import { nextToWatch, progressPercent } from '../domain/episodes';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import { Poster } from './Poster';
import { CheckIcon } from './icons';
import { cardLine } from './summary';

/** A show in progress: open it, or tick off the next episode right here. */
export function ContinueCard({ item }: { item: LibraryItem }) {
  const f = useI18n();
  const { advance } = useTitleActions();
  const next = item.mediaType === 'tv' ? nextToWatch(item) : undefined;
  const percent = progressPercent(item) ?? 50;
  const label = next ? f.t('markEpisode', { code: f.code(item, next) }) : f.t('markWatched');
  return (
    <li className="continue-card">
      <Link to={`/title/${item.localId}`}>
        <span className="title-card-art">
          <Poster
            src={item.metadata.backdropUrl ?? item.metadata.posterUrl}
            title={item.metadata.title}
            className="still"
          />
          <span className="bar" aria-hidden>
            <span style={{ width: `${percent}%` }} />
          </span>
        </span>
        <span className="card-title">{item.metadata.title}</span>
        <span className="card-line">{cardLine(item, f)}</span>
      </Link>
      <button
        type="button"
        className="round-button"
        aria-label={`${item.metadata.title}: ${label}`}
        title={label}
        onClick={() => void advance(item)}
      >
        <CheckIcon />
      </button>
    </li>
  );
}
