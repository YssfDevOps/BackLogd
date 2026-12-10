import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import type { LibraryItem } from '../domain/types';
import { progressPercent } from '../domain/episodes';
import { signalOf } from '../domain/signal';
import { deriveStatus } from '../domain/status';
import { morphFrom } from '../hooks/useMotion';
import { useI18n } from '../i18n/useI18n';
import { Badge } from './Badge';
import { Poster } from './Poster';
import { CheckIcon, StarIcon } from './icons';
import { cardLine } from './summary';

interface Props {
  item: LibraryItem;
  line?: string;
  /** Position in the grid, so the first ones arrive one after another. */
  index?: number;
}

/** Poster, title and the one fact that matters right now, in the colour of its meaning. */
export function TitleCard({ item, line, index = 0 }: Props) {
  const f = useI18n();
  const status = deriveStatus(item);
  const percent = status === 'watching' ? progressPercent(item) : undefined;
  const signal = signalOf(item);
  const rating = item.personalRating ? (item.personalRating / 2).toLocaleString(f.lang) : undefined;
  return (
    <li className="title-card" style={{ '--i': Math.min(index, 20) } as CSSProperties}>
      <Link
        className="tilt-area"
        to={`/title/${item.localId}`}
        viewTransition
        onClick={(e) => morphFrom(e.currentTarget)}
      >
        <span className="title-card-art tilt">
          <Poster src={item.metadata.posterUrl} title={item.metadata.title} className="poster" />
          {signal ? <Badge signal={signal} mediaType={item.mediaType} /> : null}
          {percent !== undefined ? (
            <span className="bar" aria-hidden>
              <span style={{ width: `${percent}%` }} />
            </span>
          ) : null}
        </span>
        <span className="card-title">{item.metadata.title}</span>
        <span className="card-foot">
          <span className={`card-line ${line ? '' : `tone-${signal?.kind ?? status}`}`}>
            {!line && status === 'finished' && !signal ? <CheckIcon /> : null}
            {line ?? cardLine(item, f)}
          </span>
          {rating ? (
            <span className="card-rating" role="img" aria-label={f.t('rateStars', { n: rating })}>
              <StarIcon />
              {rating}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}
