import { Link } from 'react-router-dom';
import { useMemo } from 'react';
import { useAllItems } from '../hooks/useLibrary';
import { useI18n } from '../i18n/useI18n';
import { deriveGamePlayState } from '../domain/game';
import { deriveTvStatus } from '../domain/tvStatus';
import { buildUpcomingEntries } from '../domain/calendar';
import { displayPosterUrl } from '../domain/covers';
import { libraryItemPath } from '../utils/commands';
import { formatDate } from '../utils/time';
import { LogoMark } from '../components/LogoMark';

/** Compact widget-style home for an installed PWA (also linked from the manifest). */
export function GlancePage() {
  const items = useAllItems();
  const { t } = useI18n();

  const data = useMemo(() => {
    const all = items ?? [];
    const continueWatching = all.filter(
      (i) =>
        (i.mediaType === 'tv' || i.mediaType === 'movie') &&
        i.trackingState === 'active' &&
        !deriveTvStatus(i).waiting,
    );
    const continuePlaying = all.filter(
      (i) => i.mediaType === 'game' && deriveGamePlayState(i) === 'playing',
    );
    const waiting = all.filter((i) => deriveTvStatus(i).waiting);
    const upcoming = buildUpcomingEntries(all).slice(0, 3);
    const next = continueWatching[0] ?? continuePlaying[0];
    return {
      counts: {
        tv: all.filter((i) => i.mediaType === 'tv').length,
        movie: all.filter((i) => i.mediaType === 'movie').length,
        game: all.filter((i) => i.mediaType === 'game').length,
      },
      next,
      waiting,
      upcoming,
    };
  }, [items]);

  if (items === undefined) {
    return <div className="skeleton glance-widget" style={{ height: 280 }} />;
  }

  return (
    <div className="glance">
      <div className="glance-widget">
        <div className="glance-brand">
          <LogoMark size={36} />
          <div>
            <div className="glance-kicker">BackLogd</div>
            <div className="page-title">{t('navGlance')}</div>
          </div>
        </div>
        <div className="glance-counts">
          <span>
            {data.counts.tv} {t('navTv')}
          </span>
          <span>
            {data.counts.movie} {t('navMovies')}
          </span>
          <span>
            {data.counts.game} {t('navGames')}
          </span>
        </div>
        {data.next ? (
          <Link className="glance-next" to={libraryItemPath(data.next)}>
            <span
              className="glance-poster"
              style={
                displayPosterUrl(data.next.metadata)
                  ? { backgroundImage: `url(${displayPosterUrl(data.next.metadata)})` }
                  : undefined
              }
            />
            <span>
              <span className="metric-label">{t('glanceContinue')}</span>
              <span className="glance-title">{data.next.metadata.title}</span>
              {data.next.mediaType === 'tv' ? (
                <span className="glance-meta">
                  S{data.next.progress?.seasonNumber ?? 1}·E{data.next.progress?.episodeNumber ?? 1}
                </span>
              ) : null}
            </span>
          </Link>
        ) : (
          <p className="search-idle">{t('glanceEmpty')}</p>
        )}
        <div className="glance-row">
          <div>
            <div className="metric-label">{t('glanceWaiting')}</div>
            <div className="glance-stat">{data.waiting.length}</div>
          </div>
          <div>
            <div className="metric-label">{t('glanceUpcoming')}</div>
            <div className="glance-stat">{data.upcoming.length}</div>
          </div>
        </div>
        {data.upcoming.length > 0 ? (
          <ul className="glance-list">
            {data.upcoming.map((entry) => (
              <li key={entry.key}>
                <span>{entry.item.metadata.title}</span>
                <span>{formatDate(entry.date)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <Link className="btn sm" to="/">
          {t('navHome')}
        </Link>
      </div>
    </div>
  );
}
