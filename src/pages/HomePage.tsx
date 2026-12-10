import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AgendaRow } from '../components/AgendaRow';
import { ContinueCard } from '../components/ContinueCard';
import { DiscoverCard } from '../components/DiscoverCard';
import { LogoMark } from '../components/LogoMark';
import { Shelf } from '../components/Shelf';
import { Spotlight } from '../components/Spotlight';
import { TitleCard } from '../components/TitleCard';
import { entryWatched, sizeLine } from '../components/summary';
import { libraryRepository } from '../db/repository';
import { buildCalendar } from '../domain/calendar';
import { nextToWatch } from '../domain/episodes';
import { isUpcoming } from '../domain/media';
import { signalOf } from '../domain/signal';
import { deriveStatus } from '../domain/status';
import type { LibraryItem } from '../domain/types';
import { useDiscover } from '../hooks/useDiscover';
import { useAllItems } from '../hooks/useLibrary';
import { useNews } from '../hooks/useRefresh';
import { useI18n } from '../i18n/useI18n';
import { todayIsoDate } from '../utils/time';

const SPOTLIGHT_LIMIT = 6;
const SOON_LIMIT = 4;
const START_LIMIT = 18;

export function HomePage() {
  const items = useAllItems();
  const ideas = useDiscover('movie', 'picks').rows?.[0]?.results ?? [];
  const news = useNews() ?? [];
  const f = useI18n();
  const { t } = f;

  const data = useMemo(() => {
    const all = items ?? [];
    const today = todayIsoDate();
    const signals = new Map(all.map((i) => [i, signalOf(i, today)]));
    const isNew = (i: LibraryItem) => (signals.get(i)?.kind === 'new' ? 0 : 1);
    const watching = all
      .filter((i) => deriveStatus(i) === 'watching' && (i.mediaType === 'movie' || nextToWatch(i)))
      .sort((a, b) => isNew(a) - isNew(b) || b.lastActivityAt.localeCompare(a.lastActivityAt));
    // What can be watched now, then what is about to arrive.
    const arriving = all
      .filter((i) => signals.get(i) && !watching.includes(i))
      .sort(
        (a, b) =>
          isNew(a) - isNew(b) ||
          (signals.get(a)?.date ?? '').localeCompare(signals.get(b)?.date ?? ''),
      );
    return {
      watching,
      spotlight: [...watching.slice(0, 3), ...arriving]
        .filter((i) => i.metadata.backdropUrl ?? i.metadata.posterUrl)
        .slice(0, SPOTLIGHT_LIMIT),
      soon: buildCalendar(all)
        .filter((e) => e.date >= today && !entryWatched(e))
        .slice(0, SOON_LIMIT),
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
          <LogoMark size={72} />
          <h1>{t('emptyTitle')}</h1>
          <p>{t('emptyBody')}</p>
          <div className="button-row">
            <Link to="/search" viewTransition className="button primary">
              {t('emptyAction')}
            </Link>
            <Link to="/settings" viewTransition className="button">
              {t('emptyImport')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const hasHero = data.spotlight.length > 0;
  return (
    <>
      {hasHero ? <Spotlight items={data.spotlight} /> : null}
      <div className={`page ${hasHero ? 'after-hero' : ''}`}>
        {hasHero ? null : <h1>{t('navHome')}</h1>}

        {news.length > 0 ? (
          <aside className="news">
            <ul>
              {news.map((event) => (
                <li key={event.id}>
                  <Link to={`/title/${event.localId}`} viewTransition>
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

        {data.watching.length > 0 || data.soon.length > 0 ? (
          <div
            className={`home-now ${data.watching.length > 0 && data.soon.length > 0 ? 'split' : ''}`}
          >
            {data.watching.length > 0 ? (
              <Shelf title={t('homeContinue')} size="wide">
                {data.watching.map((item) => (
                  <ContinueCard key={item.localId} item={item} />
                ))}
              </Shelf>
            ) : null}
            {data.soon.length > 0 ? (
              <section className="home-soon">
                <header className="section-head">
                  <h2>{t('homeSoon')}</h2>
                  <Link to="/calendar" viewTransition className="text-link">
                    {t('navCalendar')}
                  </Link>
                </header>
                <ul className="panel soon">
                  {data.soon.map((entry) => (
                    <AgendaRow key={entry.key} entry={entry} dated />
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        ) : null}

        {data.start.length > 0 ? (
          <Shelf title={t('homeStart')}>
            {data.start.map((item, index) => (
              <TitleCard key={item.localId} item={item} line={sizeLine(item, f)} index={index} />
            ))}
          </Shelf>
        ) : null}

        {ideas.length > 0 ? (
          <Shelf title={t('homeDiscover')} href="/search">
            {ideas.map((result) => (
              <DiscoverCard key={result.providerId} result={result} />
            ))}
          </Shelf>
        ) : null}
      </div>
    </>
  );
}
