import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { LibraryItem } from '../domain/types';
import { buildAnimeWatchOrder, type WatchOrderEntry } from '../domain/animeMovies';
import { tvDisplaySeasons } from '../domain/animeSeasons';
import { isWatched } from '../domain/episodes';
import { useAllItems } from '../hooks/useLibrary';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import { releaseYear, todayIsoDate } from '../utils/time';
import { AddIcon, CheckIcon } from './icons';
import { Poster } from './Poster';
import { Shelf } from './Shelf';

interface Props {
  item: LibraryItem;
  onPickSeason: (id: string) => void;
}

/** Seasons and movies of an anime in release order, as a row of any length. */
export function WatchOrder({ item, onPickSeason }: Props) {
  const { t, season: seasonName } = useI18n();
  const { add } = useTitleActions();
  const library = useAllItems() ?? [];
  const [adding, setAdding] = useState<string>();
  const seasons = tvDisplaySeasons(item);
  const entries = buildAnimeWatchOrder(seasons, item.metadata.relatedTitles ?? []);
  if (!entries.some((entry) => entry.kind === 'movie')) return null;

  const movieOf = (entry: WatchOrderEntry) =>
    entry.kind === 'movie'
      ? library.find((i) => i.mediaType === 'movie' && i.providerId === entry.related.providerId)
      : undefined;
  const infoOf = (entry: Extract<WatchOrderEntry, { kind: 'season' }>) =>
    item.metadata.seasonEpisodeCounts?.find((s) => s.season === entry.tmdbSeason);
  const isDone = (entry: WatchOrderEntry) =>
    entry.kind === 'movie'
      ? movieOf(entry)?.trackingState === 'completed'
      : isWatched(item, {
          season: entry.tmdbSeason,
          episode: entry.endEpisode ?? infoOf(entry)?.episodes ?? 1,
        });
  /** “My Hero Academia: Two Heroes” is just “Two Heroes” on this page. */
  const shortName = (title: string) => {
    const own = item.metadata.title.toLowerCase();
    if (!title.toLowerCase().startsWith(own)) return title;
    const rest = title.slice(own.length).replace(/^[\s:–-]+/, '');
    return rest.length > 3 ? rest : title;
  };
  const current = entries.findIndex((entry) => !isDone(entry));

  return (
    <Shelf title={t('watchOrder')} hint={t('watchOrderHint')} startAtCurrent>
      {entries.map((entry, index) => {
        const movie = movieOf(entry);
        const label = entry.kind === 'season' ? seasonName(entry) : shortName(entry.label);
        const poster =
          entry.kind === 'movie'
            ? entry.related.posterUrl
            : (infoOf(entry)?.posterUrl ?? item.metadata.posterUrl);
        const body = (
          <>
            <span className="title-card-art">
              <Poster src={poster} title={label} className="poster" />
              {isDone(entry) ? (
                <span className="done-mark" role="img" aria-label={t('stateWatched')}>
                  <CheckIcon />
                </span>
              ) : null}
            </span>
            <span className="card-title">
              {index + 1}. {label}
            </span>
            <span className="card-line">
              {entry.kind === 'movie' ? `${t('movie')} ` : ''}
              {releaseYear(entry.date) || t('noDate')}
            </span>
          </>
        );
        return (
          <li
            key={entry.key}
            className="title-card"
            data-current={index === current ? '' : undefined}
          >
            {entry.kind === 'season' ? (
              <button
                type="button"
                onClick={() => {
                  const match = seasons.find(
                    (s) =>
                      s.tmdbSeason === entry.tmdbSeason && s.startEpisode === entry.startEpisode,
                  );
                  if (match) onPickSeason(match.id);
                }}
              >
                {body}
              </button>
            ) : movie ? (
              <Link to={`/title/${movie.localId}`} viewTransition>
                {body}
              </Link>
            ) : (
              <>
                <div className="title-card-static">{body}</div>
                <button
                  type="button"
                  className="round-button"
                  disabled={adding === entry.related.providerId}
                  aria-label={t('addWatchlistAria', { title: label })}
                  title={t('movieAdd')}
                  onClick={() => {
                    setAdding(entry.related.providerId);
                    void add({
                      provider: 'tmdb',
                      providerId: entry.related.providerId,
                      mediaType: 'movie',
                      metadata: {
                        title: entry.related.title,
                        originalTitle: entry.related.originalTitle,
                        posterUrl: entry.related.posterUrl,
                        releaseDate: entry.related.releaseDate,
                        releaseState: !entry.related.releaseDate
                          ? 'unknown'
                          : entry.related.releaseDate <= todayIsoDate()
                            ? 'released'
                            : 'upcoming',
                        genres: ['Animation'],
                      },
                    }).finally(() => setAdding(undefined));
                  }}
                >
                  <AddIcon />
                </button>
              </>
            )}
          </li>
        );
      })}
    </Shelf>
  );
}
