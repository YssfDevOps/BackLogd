import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Ambient } from '../components/Ambient';
import { Poster } from '../components/Poster';
import { computeStats, type GenreRow, type WeekRow } from '../domain/stats';
import { useKeptState } from '../hooks/useKeptState';
import { useAllItems } from '../hooks/useLibrary';
import { useCountUp } from '../hooks/useMotion';
import { useI18n } from '../i18n/useI18n';

const TOP_LIMIT = 8;
const GENRE_LIMIT = 8;

/** One question answered well: where did the time go? */
export function StatsPage() {
  const items = useAllItems();
  const { t, duration, count, lang } = useI18n();
  // A half-width tile on a phone has room for “10 h”, not for “10 h 24 min”.
  const tile = (minutes: number) =>
    duration(minutes >= 600 ? Math.round(minutes / 60) * 60 : minutes);
  const [expanded, setExpanded] = useKeptState('expanded', false);
  const stats = useMemo(() => computeStats(items ?? [], new Date()), [items]);
  const total = stats.tvMinutes + stats.movieMinutes;
  const counted = useCountUp(total);
  if (items === undefined) return <div className="page" aria-busy />;

  if (total === 0 && stats.episodes === 0 && stats.movies === 0) {
    return (
      <div className="page">
        <div className="empty">
          <h1>{t('navStats')}</h1>
          <p>{t('statsEmpty')}</p>
        </div>
      </div>
    );
  }

  const days = total / 1440;
  const longest = stats.topTitles[0]?.minutes ?? 1;
  const top = expanded ? stats.topTitles : stats.topTitles.slice(0, TOP_LIMIT);

  return (
    <div className="page">
      <Ambient src={stats.topTitles[0]?.item.metadata.backdropUrl} />
      <h1>{t('navStats')}</h1>
      <dl className="stats-split">
        <div className="panel stats-lead">
          <dt>{t('statsTime')}</dt>
          <dd className="stats-total" aria-label={duration(total)}>
            {duration(counted)}
          </dd>
          {days >= 2 ? (
            <dd className="muted">
              {t('statsDays', { n: days.toLocaleString(lang, { maximumFractionDigits: 0 }) })}
            </dd>
          ) : null}
        </div>
        <div className="panel">
          <dt className="tone-watching">{t('navTv')}</dt>
          <dd>{tile(stats.tvMinutes)}</dd>
          <dd className="muted">{count(stats.episodes, 'episodesOne', 'episodesMany')}</dd>
        </div>
        <div className="panel">
          <dt className="tone-premiere">{t('navMovies')}</dt>
          <dd>{tile(stats.movieMinutes)}</dd>
          <dd className="muted">{count(stats.movies, 'moviesOne', 'moviesMany')}</dd>
        </div>
        {stats.backlogMinutes > 0 ? (
          <div className="panel">
            <dt className="tone-soon">{t('statsBacklog')}</dt>
            <dd>{duration(stats.backlogMinutes)}</dd>
            <dd className="muted">{t('statsBacklogBody', { n: stats.backlogTitles })}</dd>
          </div>
        ) : null}
      </dl>

      <section className="panel">
        <header className="section-head">
          <div>
            <h2>{t('statsTop')}</h2>
            <p>{t('statsTopHint')}</p>
          </div>
          {stats.topTitles.length > TOP_LIMIT ? (
            <button
              type="button"
              className="text-link"
              aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}
            >
              {t(expanded ? 'showLess' : 'showAll')}
            </button>
          ) : null}
        </header>
        <ol className="time-list">
          {top.map(({ item, minutes }) => (
            <li key={item.localId}>
              <Link to={`/title/${item.localId}`} viewTransition>
                <Poster
                  src={item.metadata.posterUrl}
                  title={item.metadata.title}
                  className="poster"
                  width={44}
                />
                <span className="card-title">{item.metadata.title}</span>
                <span className="time-value">{duration(minutes)}</span>
                <span className="rank-bar" aria-hidden>
                  <span style={{ width: `${(minutes / longest) * 100}%` }} />
                </span>
              </Link>
            </li>
          ))}
        </ol>
        {stats.missingRuntime.length > 0 ? (
          <p className="muted small">
            {count(stats.missingRuntime.length, 'statsMissingOne', 'statsMissingMany')}
          </p>
        ) : null}
      </section>

      <div className="stats-pair">
        <section className="panel">
          <header className="section-head">
            <div>
              <h2>{t('statsWeeks')}</h2>
              <p>{t(stats.hasActivity ? 'statsWeeksHint' : 'statsWeeksEmpty')}</p>
            </div>
          </header>
          {stats.hasActivity ? <Weeks weeks={stats.weeks} /> : null}
        </section>
        <section className="panel">
          <header className="section-head">
            <div>
              <h2>{t('statsGenres')}</h2>
              <p>{t('statsGenresHint')}</p>
            </div>
          </header>
          <Genres rows={stats.genres.slice(0, GENRE_LIMIT)} />
        </section>
      </div>
    </div>
  );
}

function Genres({ rows }: { rows: GenreRow[] }) {
  const { genre, duration } = useI18n();
  const longest = rows[0]?.minutes ?? 1;
  return (
    <ul className="genre-list">
      {rows.map((row) => (
        <li key={row.genre}>
          <span>{genre(row.genre)}</span>
          <span className="time-value">{duration(row.minutes)}</span>
          <span className="rank-bar" aria-hidden>
            <span style={{ width: `${(row.minutes / longest) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Rounds the top of the axis up to hours that split in two cleanly. */
function niceHours(hours: number): number {
  return [2, 4, 6, 10, 20, 30, 40, 60, 80, 100].find((n) => n >= hours) ?? Math.ceil(hours);
}

function Weeks({ weeks }: { weeks: WeekRow[] }) {
  const { t, date, duration, count } = useI18n();
  const top = niceHours(Math.max(...weeks.map((w) => w.minutes)) / 60);
  const short = (iso: string) => date(iso, { day: 'numeric', month: 'short' });

  return (
    <div className="weeks">
      <div className="weeks-axis" aria-hidden>
        {[top, top / 2, 0].map((h) => (
          <span key={h}>{t('hoursOnly', { h })}</span>
        ))}
      </div>
      <ol className="weeks-plot">
        {weeks.map((week, index) => {
          const detail = [
            week.episodes > 0 && count(week.episodes, 'episodesOne', 'episodesMany'),
            week.movies > 0 && count(week.movies, 'moviesOne', 'moviesMany'),
          ]
            .filter(Boolean)
            .join(', ');
          return (
            <li
              key={week.start}
              tabIndex={0}
              aria-label={[
                t('statsWeekOf', { date: short(week.start) }),
                duration(week.minutes),
                detail,
              ]
                .filter(Boolean)
                .join(', ')}
            >
              <span
                className="week-bar"
                style={{ height: `${(week.minutes / 60 / top) * 100}%` }}
              />
              {index % 4 === 0 || index === weeks.length - 1 ? (
                <span className="week-label" aria-hidden>
                  {short(week.start)}
                </span>
              ) : null}
              <span className="chart-tip" aria-hidden>
                <strong>{duration(week.minutes)}</strong>
                <span>{t('statsWeekOf', { date: short(week.start) })}</span>
                {detail ? <span>{detail}</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
