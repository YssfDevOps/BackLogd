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
}

function isReturning(status: string | undefined): boolean {
  return Boolean(status && /returning|production|planned|pilot/i.test(status));
}

/**
 * Derives an airing-aware status for a TV item, e.g. detecting that the user has
 * finished every aired season and is now "Waiting for Season 3". Combines the
 * user's own progress with provider airing metadata; never mutates anything.
 */
export function deriveTvStatus(item: LibraryItem): TvStatus {
  if (item.mediaType !== 'tv') return { kind: 'not-tv', waiting: false, label: '' };

  const md = item.metadata;
  const watchedSeason = item.progress?.seasonNumber ?? 0;
  const watchedEpisode = item.progress?.episodeNumber ?? 0;

  if (item.trackingState === 'dropped') {
    return { kind: 'up-to-date', waiting: false, label: 'Dropped' };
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
      return { kind: 'watching', waiting: false, label: 'Watching' };
    }
    return {
      kind: 'planned',
      waiting: false,
      label: item.trackingState === 'completed' ? 'Completed' : 'Planned',
    };
  }

  // Caught up on everything aired — is there anything to wait for?
  if (md.nextEpisodeAirDate) {
    const when = formatDate(md.nextEpisodeAirDate);
    if (md.nextEpisodeSeason && md.nextEpisodeSeason > watchedSeason) {
      return {
        kind: 'waiting-season',
        waiting: true,
        label: `Waiting for Season ${nextWaitingSeasonNumber(item)} · ${when}`,
      };
    }
    return { kind: 'waiting-episode', waiting: true, label: `Waiting for next episode · ${when}` };
  }

  const returning = isReturning(md.showStatus);
  const futureSeason =
    md.nextSeasonNumber && md.nextSeasonNumber > watchedSeason
      ? md.nextSeasonNumber
      : md.totalSeasons && md.totalSeasons > (lastAiredSeason ?? watchedSeason)
        ? (lastAiredSeason ?? watchedSeason) + 1
        : undefined;

  if (futureSeason && (returning || md.nextSeasonNumber)) {
    const when = md.nextSeasonAirDate ? formatDate(md.nextSeasonAirDate) : 'date TBA';
    return {
      kind: 'waiting-season',
      waiting: true,
      label: `Waiting for Season ${nextWaitingSeasonNumber(item)} · ${when}`,
    };
  }
  if (returning) {
    const next = nextWaitingSeasonNumber(item);
    return {
      kind: 'waiting-season',
      waiting: true,
      label: `Waiting for Season ${next} · date TBA`,
    };
  }

  return { kind: 'up-to-date', waiting: false, label: 'Up to date' };
}
