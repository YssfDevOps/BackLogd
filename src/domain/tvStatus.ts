import type { LibraryItem } from './types';
import { formatDate } from '../utils/time';
import { nextWaitingSeasonNumber } from './animeSeasons';

export type TvStatusKind =
  'not-tv' | 'planned' | 'watching' | 'waiting-episode' | 'waiting-season' | 'up-to-date';

export interface TvStatus {
  kind: TvStatusKind;
  /** True when the user has caught up and is waiting on unreleased content. */
  waiting: boolean;
  label: string;
  /** Compact chip on posters — never the long “Waiting for Season 3 · date TBA”. */
  shortLabel: string;
}

function isReturning(status: string | undefined): boolean {
  return Boolean(status && /returning|production|planned|pilot/i.test(status));
}

function pack(kind: TvStatusKind, waiting: boolean, label: string, shortLabel = label): TvStatus {
  return { kind, waiting, label, shortLabel };
}

function waitingSeasonCopy(
  item: LibraryItem,
  when?: string,
): { label: string; shortLabel: string } {
  const n = nextWaitingSeasonNumber(item);
  const shortLabel = `Season ${n}`;
  if (!when || when === 'date TBA') return { label: `Waiting for Season ${n}`, shortLabel };
  return { label: `Waiting for Season ${n} · ${when}`, shortLabel };
}

/**
 * Derives an airing-aware status for a TV item, e.g. detecting that the user has
 * finished every aired season and is now "Waiting for Season 3". Combines the
 * user's own progress with provider airing metadata; never mutates anything.
 */
export function deriveTvStatus(item: LibraryItem): TvStatus {
  if (item.mediaType !== 'tv') return pack('not-tv', false, '');

  const md = item.metadata;
  const watchedSeason = item.progress?.seasonNumber ?? 0;
  const watchedEpisode = item.progress?.episodeNumber ?? 0;

  if (item.trackingState === 'dropped') {
    return pack('up-to-date', false, 'Dropped');
  }

  const lastAiredSeason = md.lastAiredSeason;
  const lastAiredEpisode = md.lastAiredEpisode;

  const caughtUp =
    lastAiredSeason === undefined
      ? md.totalSeasons !== undefined && watchedSeason >= md.totalSeasons && watchedSeason > 0
      : watchedSeason > lastAiredSeason ||
        (watchedSeason === lastAiredSeason && watchedEpisode >= (lastAiredEpisode ?? 1));

  if (!caughtUp) {
    if (watchedSeason > 0 || watchedEpisode > 0) {
      return pack('watching', false, 'Watching');
    }
    return pack('planned', false, item.trackingState === 'completed' ? 'Completed' : 'Planned');
  }

  if (md.nextEpisodeAirDate) {
    const when = formatDate(md.nextEpisodeAirDate);
    if (md.nextEpisodeSeason && md.nextEpisodeSeason > watchedSeason) {
      const copy = waitingSeasonCopy(item, when);
      return pack('waiting-season', true, copy.label, copy.shortLabel);
    }
    return pack('waiting-episode', true, `Waiting for next episode · ${when}`, 'Next episode');
  }

  const returning = isReturning(md.showStatus);
  const futureSeason =
    md.nextSeasonNumber && md.nextSeasonNumber > watchedSeason
      ? md.nextSeasonNumber
      : md.totalSeasons && md.totalSeasons > (lastAiredSeason ?? watchedSeason)
        ? (lastAiredSeason ?? watchedSeason) + 1
        : undefined;

  if (futureSeason && (returning || md.nextSeasonNumber)) {
    const when = md.nextSeasonAirDate ? formatDate(md.nextSeasonAirDate) : undefined;
    const copy = waitingSeasonCopy(item, when);
    return pack('waiting-season', true, copy.label, copy.shortLabel);
  }
  if (returning) {
    const copy = waitingSeasonCopy(item);
    return pack('waiting-season', true, copy.label, copy.shortLabel);
  }

  return pack('up-to-date', false, 'Up to date');
}
