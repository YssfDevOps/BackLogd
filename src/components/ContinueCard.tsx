import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { LibraryItem } from '../domain/types';
import { nextToWatch, progressPercent } from '../domain/episodes';
import { signalOf } from '../domain/signal';
import { morphFrom } from '../hooks/useMotion';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import { Badge } from './Badge';
import { Poster } from './Poster';
import { CheckIcon } from './icons';
import { continueLine } from './summary';

/** A show in progress: open it, or tick off the next episode right here. */
export function ContinueCard({ item }: { item: LibraryItem }) {
  const f = useI18n();
  const { advance } = useTitleActions();
  const [ticks, setTicks] = useState(0);
  const next = item.mediaType === 'tv' ? nextToWatch(item) : undefined;
  const signal = signalOf(item);
  const percent = progressPercent(item) ?? 50;
  const label = next ? f.t('markEpisode', { code: f.code(item, next) }) : f.t('markWatched');
  return (
    <li className="continue-card">
      <Link
        className="tilt-area"
        to={`/title/${item.localId}`}
        viewTransition
        onClick={(e) => morphFrom(e.currentTarget)}
      >
        <span className="title-card-art tilt">
          <Poster
            src={item.metadata.backdropUrl ?? item.metadata.posterUrl}
            title={item.metadata.title}
            className="still"
          />
          {signal ? <Badge signal={signal} mediaType={item.mediaType} /> : null}
          <span className="continue-copy">
            <span className="card-title">{item.metadata.title}</span>
            <span className="card-line">{continueLine(item, f)}</span>
          </span>
          <span className="bar" aria-hidden>
            <span style={{ width: `${percent}%` }} />
          </span>
        </span>
      </Link>
      <button
        type="button"
        className="round-button"
        aria-label={`${item.metadata.title}: ${label}`}
        title={label}
        onClick={() => {
          setTicks((n) => n + 1);
          void advance(item);
        }}
      >
        {/* A new key restarts the tick, so every episode gets its own. */}
        <span key={ticks} className={ticks ? 'ticked' : undefined}>
          <CheckIcon />
        </span>
      </button>
    </li>
  );
}
