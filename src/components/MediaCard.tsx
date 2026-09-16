import type { LibraryItem } from '../domain/types';
import { TRACKING_LABELS } from '../domain/media';
import {
  GAME_PLAY_LABELS,
  OWNERSHIP_LABELS,
  deriveGamePlayState,
  deriveOwnership,
  gamePlayStateTone,
} from '../domain/game';
import { estimatedHours } from '../domain/picker';
import { cardProgressPercent } from '../domain/progress';
import { deriveTvStatus } from '../domain/tvStatus';
import { formatHours, formatReleaseLabel } from '../utils/time';
import { formatRelative } from '../utils/relativeTime';
import { displayPosterUrl } from '../domain/covers';
import { FilmIcon, GameIcon, TvIcon } from './icons';

interface Props {
  item: LibraryItem;
  onOpen: (item: LibraryItem) => void;
  layout?: 'grid' | 'list';
}

function TypeMark({ type }: { type: LibraryItem['mediaType'] }) {
  if (type === 'tv') return <TvIcon />;
  if (type === 'movie') return <FilmIcon />;
  return <GameIcon />;
}

function facts(item: LibraryItem): string[] {
  const { metadata } = item;
  const bits: string[] = [];
  const dateLabel =
    item.mediaType === 'movie' || metadata.releaseState === 'upcoming'
      ? formatReleaseLabel(metadata.releaseDate, 'full')
      : formatReleaseLabel(metadata.releaseDate, 'year');
  if (dateLabel) bits.push(dateLabel);

  if (item.mediaType === 'tv' && item.progress?.seasonNumber !== undefined) {
    bits.push(`S${item.progress.seasonNumber}·E${item.progress.episodeNumber ?? 1}`);
  }
  if (item.mediaType === 'movie' && metadata.runtimeMinutes) {
    bits.push(`${metadata.runtimeMinutes} min`);
  }
  if (item.mediaType === 'game') {
    if (item.game?.platform) bits.push(item.game.platform);
    else {
      const hours = estimatedHours(item);
      if (hours !== undefined) bits.push(formatHours(hours * 3600) ?? '');
    }
  }
  return bits.filter(Boolean).slice(0, 2);
}

export function MediaCard({ item, onOpen, layout = 'grid' }: Props) {
  const { metadata } = item;
  const tvStatus = deriveTvStatus(item);
  const gameState = item.mediaType === 'game' ? deriveGamePlayState(item) : undefined;
  const ownership = item.mediaType === 'game' ? deriveOwnership(item) : undefined;
  const progress = cardProgressPercent(item);
  const line = facts(item);

  const status = tvStatus.waiting ? (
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
  );

  const poster = displayPosterUrl(metadata);
  const screenshotOnly = item.mediaType === 'game' && !metadata.coverUrl;

  return (
    <div
      className={`card ${layout === 'list' ? 'list' : ''} card-${item.mediaType}${screenshotOnly ? ' card-shot' : ''}`}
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
      <div className="poster" style={poster ? { backgroundImage: `url(${poster})` } : undefined}>
        {!poster && (
          <span className="fallback">
            <TypeMark type={item.mediaType} />
          </span>
        )}
        {metadata.releaseState === 'upcoming' && <span className="badge upcoming">Upcoming</span>}
        {ownership === 'not-owned' && <span className="badge want">Want to buy</span>}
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
          {line.map((bit) => (
            <span key={bit}>{bit}</span>
          ))}
          {status}
        </div>
        {layout === 'list' && (
          <div className="card-activity">{formatRelative(item.lastActivityAt)}</div>
        )}
      </div>
    </div>
  );
}
