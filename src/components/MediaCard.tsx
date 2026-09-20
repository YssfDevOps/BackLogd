import type { LibraryItem } from '../domain/types';
import { deriveGamePlayState, deriveOwnership, gamePlayStateTone } from '../domain/game';
import { estimatedHours } from '../domain/picker';
import { cardProgressPercent } from '../domain/progress';
import { deriveTvStatus } from '../domain/tvStatus';
import { displayProgressCode } from '../domain/animeSeasons';
import { formatHours, formatReleaseLabel } from '../utils/time';
import { formatRelative } from '../utils/relativeTime';
import { GAME_PLAY_MESSAGE, OWNERSHIP_MESSAGE, TRACKING_MESSAGE } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { CoverArt } from './CoverArt';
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
    bits.push(
      displayProgressCode(item) ??
        `S${item.progress.seasonNumber}·E${item.progress.episodeNumber ?? 1}`,
    );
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
  const { t } = useI18n();
  const { metadata } = item;
  const tvStatus = deriveTvStatus(item);
  const gameState = item.mediaType === 'game' ? deriveGamePlayState(item) : undefined;
  const ownership = item.mediaType === 'game' ? deriveOwnership(item) : undefined;
  const progress = cardProgressPercent(item);
  const line = facts(item);

  const status = tvStatus.waiting ? (
    <span className="status-pill paused">{tvStatus.shortLabel}</span>
  ) : gameState && ownership === 'owned' ? (
    <span className={`status-pill ${gamePlayStateTone(gameState)}`}>
      {t(GAME_PLAY_MESSAGE[gameState])}
    </span>
  ) : ownership === 'not-owned' ? (
    <span className="status-pill paused">{t(OWNERSHIP_MESSAGE['not-owned'])}</span>
  ) : (
    <span className={`status-pill ${item.trackingState}`}>
      {t(TRACKING_MESSAGE[item.trackingState])}
    </span>
  );

  return (
    <div
      className={`card ${layout === 'list' ? 'list' : ''} card-${item.mediaType}`}
      role="button"
      tabIndex={0}
      aria-label={t('openTitle', { title: metadata.title })}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
    >
      <div className="poster">
        <CoverArt metadata={metadata} mediaType={item.mediaType} />
        {!metadata.coverUrl && !metadata.posterUrl && (
          <span className="fallback">
            <TypeMark type={item.mediaType} />
          </span>
        )}
        {metadata.releaseState === 'upcoming' && (
          <span className="badge upcoming">{t('upcomingBadge')}</span>
        )}
        {ownership === 'not-owned' && <span className="badge want">{t('wantToBuy')}</span>}
        {progress !== undefined && (
          <div
            className="card-progress"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t('percentComplete', { n: progress })}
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
        </div>
        {status}
        {layout === 'list' && (
          <div className="card-activity">{formatRelative(item.lastActivityAt)}</div>
        )}
      </div>
    </div>
  );
}
