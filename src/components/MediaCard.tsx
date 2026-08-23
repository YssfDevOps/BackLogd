import type { LibraryItem } from '../domain/types';
import { TRACKING_LABELS } from '../domain/media';
import {
  GAME_PLAY_LABELS,
  OWNERSHIP_LABELS,
  PLAY_MODE_LABELS,
  deriveGamePlayState,
  deriveOwnership,
  gamePlayStateTone,
} from '../domain/game';
import { estimatedHours } from '../domain/picker';
import { deriveTvStatus } from '../domain/tvStatus';
import { formatHours, releaseYear } from '../utils/time';

const TYPE_EMOJI: Record<LibraryItem['mediaType'], string> = {
  tv: '📺',
  movie: '🎬',
  game: '🎮',
};

interface Props {
  item: LibraryItem;
  onOpen: (item: LibraryItem) => void;
}

export function MediaCard({ item, onOpen }: Props) {
  const { metadata } = item;
  const year = releaseYear(metadata.releaseDate);
  const tvStatus = deriveTvStatus(item);
  const hours = estimatedHours(item);
  const hoursLabel = hours !== undefined ? formatHours(hours * 3600) : undefined;
  const gameState = item.mediaType === 'game' ? deriveGamePlayState(item) : undefined;
  const ownership = item.mediaType === 'game' ? deriveOwnership(item) : undefined;
  const playMode = item.game?.playMode;
  return (
    <div
      className="card"
      role="button"
      tabIndex={0}
      aria-label={`Open ${metadata.title}`}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
    >
      <div
        className="poster"
        style={metadata.posterUrl ? { backgroundImage: `url(${metadata.posterUrl})` } : undefined}
      >
        {!metadata.posterUrl && <span className="fallback">{TYPE_EMOJI[item.mediaType]}</span>}
        {metadata.releaseState === 'upcoming' && <span className="badge upcoming">Upcoming</span>}
        {ownership === 'owned' && <span className="badge owned">Owned</span>}
        {ownership === 'not-owned' && <span className="badge want">Want to buy</span>}
        {item.favorite && <span className="fav">★</span>}
      </div>
      <div className="card-body">
        <div className="card-title">{metadata.title}</div>
        <div className="card-meta">
          {year && <span>{year}</span>}
          {item.mediaType === 'game' && item.game?.platform ? (
            <span>{item.game.platform}</span>
          ) : null}
          {hoursLabel && <span>{hoursLabel}</span>}
          {item.mediaType === 'game' && playMode && playMode !== 'unknown' ? (
            <span>{PLAY_MODE_LABELS[playMode]}</span>
          ) : null}
          {tvStatus.waiting ? (
            <span className="status-pill paused">{tvStatus.label}</span>
          ) : gameState && ownership === 'owned' ? (
            <span className={`status-pill ${gamePlayStateTone(gameState)}`}>
              {GAME_PLAY_LABELS[gameState]}
            </span>
          ) : ownership === 'not-owned' ? (
            <span className="status-pill paused">{OWNERSHIP_LABELS['not-owned']}</span>
          ) : (
            <span className={`status-pill ${item.trackingState}`}>
              {TRACKING_LABELS[item.trackingState]}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
