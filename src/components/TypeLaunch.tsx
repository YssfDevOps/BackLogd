import { Link } from 'react-router-dom';
import { FilmIcon, GameIcon, TvIcon } from './icons';
import { MEDIA_LABELS } from '../domain/media';

interface Props {
  counts: { tv: number; movie: number; game: number };
  gameOwned?: number;
}

const TILES = [
  { key: 'tv' as const, to: '/tv', Icon: TvIcon },
  { key: 'movie' as const, to: '/movies', Icon: FilmIcon },
  { key: 'game' as const, to: '/games', Icon: GameIcon },
];

/** Three equal launch tiles — the only counts Home and Statistics lead with. */
export function TypeLaunch({ counts, gameOwned }: Props) {
  return (
    <div className="type-launch">
      {TILES.map(({ key, to, Icon }) => (
        <Link key={key} to={to} className="type-tile">
          <span className="type-tile-icon" aria-hidden>
            <Icon />
          </span>
          <span className="type-tile-copy">
            <span className="type-tile-count">{counts[key]}</span>
            <span className="type-tile-label">{MEDIA_LABELS[key]}</span>
            {key === 'game' && gameOwned !== undefined && counts.game > 0 ? (
              <span className="type-tile-hint">{gameOwned} owned</span>
            ) : null}
          </span>
        </Link>
      ))}
    </div>
  );
}
