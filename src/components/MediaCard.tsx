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
import { cardProgressPercent } from '../domain/progress';
import { isQueued } from '../domain/queue';
import { deriveTvStatus } from '../domain/tvStatus';
import { formatHours, formatReleaseLabel } from '../utils/time';
import { formatRelative } from '../utils/relativeTime';
import { FilmIcon, GameIcon, TvIcon } from './icons';

interface Props {
  item: LibraryItem;
  onOpen: (item: LibraryItem) => void;
  layout?: 'grid' | 'list';
  rank?: number;
}

function TypeMark({ type }: { type: LibraryItem['mediaType'] }) {
  if (type === 'tv') return <TvIcon />;
  if (type === 'movie') return <FilmIcon />;
  return <GameIcon />;
}

function StarRow({ value }: { value?: number }) {
  if (value === undefined) return null;
  const filled = Math.max(0, Math.min(5, Math.round((value / 10) * 5)));
  return (
    <span className="star-rating" aria-label={`Rated ${value} out of 10`}>
      <span className="star-filled">{'★'.repeat(filled)}</span>
      <span className="star-empty">{'★'.repeat(5 - filled)}</span>
    </span>
  );
}

export function MediaCard({ item, onOpen, layout = 'grid', rank }: Props) {
  const { metadata } = item;
  const dateLabel =
    item.mediaType === 'movie' || metadata.releaseState === 'upcoming'
      ? formatReleaseLabel(metadata.releaseDate, 'full')
      : formatReleaseLabel(metadata.releaseDate, 'year');
  const tvStatus = deriveTvStatus(item);
  const hours = estimatedHours(item);
  const hoursLabel = hours !== undefined ? formatHours(hours * 3600) : undefined;
  const gameState = item.mediaType === 'game' ? deriveGamePlayState(item) : undefined;
  const ownership = item.mediaType === 'game' ? deriveOwnership(item) : undefined;
  const playMode = item.game?.playMode;
  const progress = cardProgressPercent(item);
  const queued = isQueued(item);
  const tvLabel =
    item.mediaType === 'tv' && item.progress?.seasonNumber !== undefined
      ? `S${item.progress.seasonNumber}·E${item.progress.episodeNumber ?? 1}`
      : undefined;

  return (
    <div
      className={`card ${layout === 'list' ? 'list' : ''}`}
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
        {!metadata.posterUrl && (
          <span className="fallback">
            <TypeMark type={item.mediaType} />
          </span>
        )}
        {metadata.releaseState === 'upcoming' && <span className="badge upcoming">Upcoming</span>}
        {ownership === 'owned' && <span className="badge owned">Owned</span>}
        {ownership === 'not-owned' && <span className="badge want">Want to buy</span>}
        {queued && <span className="badge queue">{rank ? `#${rank} Up next` : 'Up next'}</span>}
        {item.favorite && <span className="fav">★</span>}
        {progress !== undefined && (
          <div
            className="card-progress"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${progress}% complete`}
          >
            <span style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
      <div className="card-body">
        <div className="card-title">{metadata.title}</div>
        <div className="card-meta">
          {dateLabel && <span>{dateLabel}</span>}
          {tvLabel && <span>{tvLabel}</span>}
          {item.mediaType === 'game' && item.game?.platform ? (
            <span>{item.game.platform}</span>
          ) : null}
          {hoursLabel && <span>{hoursLabel}</span>}
          {item.mediaType === 'game' && playMode && playMode !== 'unknown' ? (
            <span>{PLAY_MODE_LABELS[playMode]}</span>
          ) : null}
          {item.rewatchCount ? <span>{item.rewatchCount}× rewatch</span> : null}
          {metadata.watchProviders?.[0] ? <span>{metadata.watchProviders[0]}</span> : null}
          {item.tags[0] ? <span>#{item.tags[0]}</span> : null}
          {tvStatus.waiting && item.metadata.nextEpisodeAirDate ? (
            <span>{formatRelative(item.metadata.nextEpisodeAirDate)}</span>
          ) : null}
          <StarRow value={item.personalRating} />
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
        {layout === 'list' && (
          <div className="card-activity">{formatRelative(item.lastActivityAt)}</div>
        )}
      </div>
    </div>
  );
}
