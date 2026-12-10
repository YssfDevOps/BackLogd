import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AgendaRow } from '../components/AgendaRow';
import { ContinueCard } from '../components/ContinueCard';
import { Hero } from '../components/Hero';
import { Shelf } from '../components/Shelf';
import { TitleCard } from '../components/TitleCard';
import { CheckIcon } from '../components/icons';
import { entryWatched, remainingLine, sizeLine } from '../components/summary';
import { libraryRepository } from '../db/repository';
import { buildCalendar, type CalendarEntry } from '../domain/calendar';
import { nextToWatch } from '../domain/episodes';
import { isUpcoming } from '../domain/media';
import { deriveStatus } from '../domain/status';
import { useAllItems } from '../hooks/useLibrary';
import { useNews } from '../hooks/useRefresh';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import { addDaysIso, todayIsoDate } from '../utils/time';

const SOON_DAYS = 14;
const SOON_LIMIT = 6;
const START_LIMIT = 18;

export function HomePage() {
  const items = useAllItems();
  const news = useNews() ?? [];
  const f = useI18n();
  const { t } = f;
  const { advance } = useTitleActions();

  const data = useMemo(() => {
    const all = items ?? [];
    const today = todayIsoDate();
    const watching = all
      .filter((i) => deriveStatus(i) === 'watching' && (i.mediaType === 'movie' || nextToWatch(i)))
      .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
    const soonByDay = new Map<string, CalendarEntry[]>();
    buildCalendar(all)
      .filter((e) => e.date >= today && e.date <= addDaysIso(SOON_DAYS, today) && !entryWatched(e))
      .slice(0, SOON_LIMIT)
      .forEach((e) => soonByDay.set(e.date, [...(soonByDay.get(e.date) ?? []), e]));
    return {
      watching,
      soon: [...soonByDay],
      start: all
        .filter((i) => i.trackingState === 'planned' && !isUpcoming(i.metadata))
        .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
        .slice(0, START_LIMIT),
    };
  }, [items]);

  if (items === undefined) return <div className="page" aria-busy />;

  if (items.length === 0) {
    return (
      <div className="page">
        <div className="empty">
          <h1>{t('emptyTitle')}</h1>
          <p>{t('emptyBody')}</p>
          <div className="button-row">
            <Link to="/search" className="button primary">
              {t('emptyAction')}
            </Link>
            <Link to="/settings" className="button">
              {t('emptyImport')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [lead, ...rest] = data.watching;
  const next = lead?.mediaType === 'tv' ? nextToWatch(lead) : undefined;

  return (
    <>
      {lead ? (
        <Hero metadata={lead.metadata} href={`/title/${lead.localId}`}>
          <p className="hero-line">
            {next ? remainingLine(lead, f) : f.status('watching', 'movie')}
          </p>
          <div className="button-row">
            <button type="button" className="button primary" onClick={() => void advance(lead)}>
              <CheckIcon />
              {next ? t('markEpisode', { code: f.code(lead, next) }) : t('markWatched')}
            </button>
          </div>
        </Hero>
      ) : null}
      <div className={`page ${lead ? 'after-hero' : ''}`}>
        {lead ? null : <h1>{t('navHome')}</h1>}

        {news.length > 0 ? (
          <aside className="news">
            <ul>
              {news.map((event) => (
                <li key={event.id}>
                  <Link to={`/title/${event.localId}`}>
                    {t(event.kind === 'released' ? 'newsReleased' : 'newsSeason', {
                      title: event.title,
                    })}
                  </Link>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="text-link"
              onClick={() => void libraryRepository.clearUpdates()}
            >
              {t('homeNewsClear')}
            </button>
          </aside>
        ) : null}

        {rest.length > 0 ? (
          <Shelf title={t('homeContinue')} size="wide">
            {rest.map((item) => (
              <ContinueCard key={item.localId} item={item} />
            ))}
          </Shelf>
        ) : null}

        {data.soon.length > 0 ? (
          <section>
            <header className="section-head">
              <h2>{t('homeSoon')}</h2>
              <Link to="/calendar" className="text-link">
                {t('seeAll')}
              </Link>
            </header>
            <div className="soon">
              {data.soon.map(([date, entries]) => (
                <div key={date} className="soon-day">
                  <h3>{f.dayHeading(date)}</h3>
                  <ul>
                    {entries.map((entry) => (
                      <AgendaRow key={entry.key} entry={entry} />
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {data.start.length > 0 ? (
          <Shelf title={t('homeStart')}>
            {data.start.map((item) => (
              <TitleCard key={item.localId} item={item} line={sizeLine(item, f)} />
            ))}
          </Shelf>
        ) : null}
      </div>
    </>
  );
}
