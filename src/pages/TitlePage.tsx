import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Dialog } from '../components/Dialog';
import { EpisodeBrowser, ManualProgress } from '../components/EpisodeBrowser';
import { Hero } from '../components/Hero';
import { Menu, type MenuOption } from '../components/Menu';
import { Poster } from '../components/Poster';
import { StarRating } from '../components/StarRating';
import { WatchOrder } from '../components/WatchOrder';
import { CheckIcon, ChevronDownIcon, EllipsisIcon } from '../components/icons';
import { remainingLine, returnLine } from '../components/summary';
import { useToast } from '../context/ToastContext';
import { isAnime } from '../domain/anime';
import { tvDisplaySeasons } from '../domain/animeSeasons';
import { nextToWatch, progressPercent, realSeasons, typicalRuntime } from '../domain/episodes';
import { isUpcoming } from '../domain/media';
import { setTrackingState, startRewatch } from '../domain/progress';
import { deriveStatus, hasEnded } from '../domain/status';
import type { LibraryItem, TrackingState } from '../domain/types';
import { providersOf } from '../domain/watchProviders';
import { useItem } from '../hooks/useLibrary';
import { useTitleActions } from '../hooks/useTitleActions';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { downloadShareCard } from '../utils/shareCard';
import { releaseYear } from '../utils/time';

export function TitlePage() {
  const { id } = useParams();
  const item = useItem(id);
  const { t } = useI18n();

  if (item === undefined) return <div className="page" aria-busy />;
  if (item === null) {
    return (
      <div className="page">
        <div className="empty">
          <h1>{t('notFoundTitle')}</h1>
          <p>{t('notFoundBody')}</p>
          <Link to="/" className="button primary">
            {t('backHome')}
          </Link>
        </div>
      </div>
    );
  }
  return <Title key={item.localId} item={item} />;
}

const TV_HINTS: Record<TrackingState, MessageKey> = {
  planned: 'hintPlanned',
  active: 'hintWatching',
  completed: 'hintFinished',
  paused: 'hintPaused',
  dropped: 'hintDropped',
};

function StatusMenu({ item }: { item: LibraryItem }) {
  const f = useI18n();
  const { change } = useTitleActions();
  const status = deriveStatus(item);
  const states: TrackingState[] =
    item.mediaType === 'movie'
      ? ['planned', 'active', 'completed', 'dropped']
      : ['planned', 'active', 'completed', 'paused', 'dropped'];

  const options = states.flatMap((state): MenuOption[] => {
    const result = deriveStatus({ ...item, trackingState: state });
    // A show that is over and fully watched cannot be "being watched".
    if (state === 'active' && result === 'finished') return [];
    const label = f.status(result, item.mediaType);
    const hint =
      item.mediaType === 'movie' && state === 'active'
        ? 'hintMovieWatching'
        : item.mediaType === 'movie' && state === 'completed'
          ? 'hintMovieFinished'
          : TV_HINTS[state];
    return [
      {
        key: state,
        label: state === 'completed' ? f.status('finished', item.mediaType) : label,
        hint: f.t(hint),
        selected: result === status && (state !== 'completed' || status === 'finished'),
        onSelect: () => {
          if (state === item.trackingState) return;
          void change(
            item,
            setTrackingState(item, state),
            f.t('statusChanged', { title: item.metadata.title, status: label }),
          );
        },
      },
    ];
  });

  const name = f.status(status, item.mediaType);
  return (
    <Menu label={f.t('statusChange', { status: name })} className="button glass" options={options}>
      {name}
      <ChevronDownIcon />
    </Menu>
  );
}

function Title({ item }: { item: LibraryItem }) {
  const f = useI18n();
  const { t } = f;
  const navigate = useNavigate();
  const toast = useToast();
  const { advance, change, refresh, remove } = useTitleActions();
  const [confirming, setConfirming] = useState(false);
  const [seasonId, setSeasonId] = useState<string>();
  const episodesRef = useRef<HTMLDivElement>(null);

  const { metadata } = item;
  const isTv = item.mediaType === 'tv';
  const status = deriveStatus(item);
  const next = isTv ? nextToWatch(item) : undefined;
  const upcoming = isUpcoming(metadata);
  const percent =
    isTv && (status === 'watching' || status === 'paused') ? progressPercent(item) : undefined;
  const services = providersOf(metadata.watchProviders);
  const hasEpisodes = realSeasons(metadata).length > 0;

  useEffect(() => {
    const previous = document.title;
    document.title = `${metadata.title} – BackLogd`;
    return () => {
      document.title = previous;
    };
  }, [metadata.title]);

  const situation = (): string | undefined => {
    if (upcoming) {
      return metadata.releaseDate
        ? t('releasesOn', { date: f.inlineDate(metadata.releaseDate) })
        : t('noDate');
    }
    if (status === 'finished' && item.completedAt) {
      return t(isTv ? 'finishedOn' : 'watchedOn', { date: f.inlineDate(item.completedAt) });
    }
    if (!isTv || !hasEpisodes) return undefined;
    if (next) return remainingLine(item, f);
    if (status === 'finished') return undefined;
    const back = returnLine(item, f) ?? (hasEnded(metadata) ? undefined : t('returnsUnknown'));
    return [t('allCaughtUp'), back && `${back}.`].filter(Boolean).join(' ');
  };

  const canAdvance = isTv ? Boolean(next) : status !== 'finished' && !upcoming;
  const seasonCount = tvDisplaySeasons(item).length;
  const facts = [
    isTv ? releaseYear(metadata.releaseDate) : f.longDate(metadata.releaseDate),
    isTv
      ? hasEpisodes && f.count(seasonCount, 'seasonsOne', 'seasonsMany')
      : metadata.runtimeMinutes && f.duration(metadata.runtimeMinutes),
    ...metadata.genres.slice(0, 2).map(f.genre),
  ].filter((fact): fact is string => Boolean(fact));

  const options: MenuOption[] = [
    ...(status === 'finished'
      ? [
          {
            key: 'rewatch',
            label: t(isTv ? 'rewatch' : 'rewatchMovie'),
            onSelect: () =>
              void change(
                item,
                startRewatch(item),
                t(isTv ? 'rewatchStarted' : 'rewatchLogged', { title: metadata.title }),
              ),
          },
        ]
      : []),
    ...(item.provider === 'tmdb'
      ? [
          { key: 'refresh', label: t('updateInfo'), onSelect: () => void refresh(item) },
          {
            key: 'tmdb',
            label: t('openTmdb'),
            onSelect: () =>
              void window.open(
                `https://www.themoviedb.org/${item.mediaType}/${item.providerId}`,
                '_blank',
                'noopener',
              ),
          },
        ]
      : []),
    {
      key: 'share',
      label: t('shareImage'),
      onSelect: () => void downloadShareCard(item).catch(() => toast(t('shareFailed'))),
    },
    {
      key: 'remove',
      label: t('remove'),
      danger: true,
      separated: true,
      onSelect: () => setConfirming(true),
    },
  ];

  const confirmRemove = () => {
    setConfirming(false);
    // Go back to where the title was opened from; a direct visit has no "back".
    if (window.history.state?.idx > 0) void navigate(-1);
    else void navigate(isTv ? '/tv' : '/movies', { replace: true });
    void remove(item);
  };

  return (
    <>
      <Hero metadata={metadata}>
        <p className="facts">
          {facts.map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </p>
        <div className="button-row">
          {canAdvance ? (
            <button type="button" className="button primary" onClick={() => void advance(item)}>
              <CheckIcon />
              {next ? t('markEpisode', { code: f.code(item, next) }) : t('markWatched')}
            </button>
          ) : null}
          <StatusMenu item={item} />
          <Menu label={t('more')} className="button glass icon-only" options={options}>
            <EllipsisIcon />
          </Menu>
        </div>
        <div className="hero-progress">
          {percent !== undefined ? (
            <span
              className="bar"
              role="progressbar"
              aria-label={t('episodes')}
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <span style={{ width: `${percent}%` }} />
            </span>
          ) : null}
          <p className="hero-line">{situation()}</p>
        </div>
      </Hero>

      <div className="page after-hero">
        {isTv ? (
          <div ref={episodesRef}>
            {hasEpisodes ? (
              <EpisodeBrowser item={item} seasonId={seasonId} onSeasonChange={setSeasonId} />
            ) : upcoming ? null : (
              <ManualProgress item={item} />
            )}
          </div>
        ) : null}

        {isTv && isAnime(item) ? (
          <WatchOrder
            item={item}
            onPickSeason={(id) => {
              setSeasonId(id);
              episodesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />
        ) : null}

        <section className="about">
          <div className="about-main">
            {metadata.overview || facts.length > 0 ? <h2>{t('about')}</h2> : null}
            {metadata.overview ? <p className="overview">{metadata.overview}</p> : null}
            <dl>
              {metadata.originalTitle && metadata.originalTitle !== metadata.title ? (
                <div>
                  <dt>{t('originalTitle')}</dt>
                  <dd>{metadata.originalTitle}</dd>
                </div>
              ) : null}
              {metadata.genres.length > 0 ? (
                <div>
                  <dt>{t('genres')}</dt>
                  <dd>{metadata.genres.map(f.genre).join(', ')}</dd>
                </div>
              ) : null}
              {isTv && typicalRuntime(item) ? (
                <div>
                  <dt>{t('episode')}</dt>
                  <dd>{f.duration(typicalRuntime(item) ?? 0)}</dd>
                </div>
              ) : null}
              {metadata.releaseDate ? (
                <div>
                  <dt>{t('released')}</dt>
                  <dd>{f.longDate(metadata.releaseDate)}</dd>
                </div>
              ) : null}
              {metadata.collectionId && metadata.collectionName ? (
                <div>
                  <dt>{t('saga')}</dt>
                  <dd>
                    <Link
                      className="text-link"
                      to={`/collections/saga/${encodeURIComponent(metadata.collectionId)}`}
                    >
                      {metadata.collectionName}
                    </Link>
                  </dd>
                </div>
              ) : null}
            </dl>
            {services.length > 0 ? (
              <div className="services">
                <h3>{t('whereToWatch')}</h3>
                <ul>
                  {services.map((name) => (
                    <li key={name}>
                      <Link
                        className="service"
                        to={`/collections/platform/${encodeURIComponent(name)}`}
                      >
                        {metadata.watchProviderLogos?.[name] ? (
                          <img src={metadata.watchProviderLogos[name]} alt="" />
                        ) : null}
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <div className="about-mine">
            <h2>{t('yourRating')}</h2>
            <StarRating
              value={item.personalRating}
              onChange={(personalRating) => void change(item, { personalRating })}
            />
            <Notes item={item} />
          </div>
        </section>
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t('removeTitle', { title: metadata.title })}
        className="dialog-remove"
        actions={
          <>
            <button type="button" className="button" onClick={() => setConfirming(false)}>
              {t('cancel')}
            </button>
            <button type="button" className="button danger" onClick={confirmRemove}>
              {t('removeConfirm')}
            </button>
          </>
        }
      >
        <Poster src={metadata.posterUrl} title={metadata.title} className="poster" />
        <p>{t('removeBody')}</p>
      </Dialog>
    </>
  );
}

const SAVE_DELAY_MS = 600;

function Notes({ item }: { item: LibraryItem }) {
  const { t } = useI18n();
  const { change } = useTitleActions();
  const [text, setText] = useState(item.notes ?? '');
  const pending = useRef<() => void>(undefined);

  // Save shortly after typing stops, and on the way out if it has not yet.
  useEffect(() => {
    if (text === (item.notes ?? '')) {
      pending.current = undefined;
      return undefined;
    }
    const save = () => {
      pending.current = undefined;
      void change(item, { notes: text || undefined });
    };
    pending.current = save;
    const timer = window.setTimeout(save, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [text, item, change]);
  useEffect(() => () => pending.current?.(), []);

  return (
    <label className="notes">
      <span>{t('notes')}</span>
      <textarea
        rows={4}
        value={text}
        placeholder={t('notesPlaceholder')}
        onChange={(e) => setText(e.target.value)}
      />
    </label>
  );
}
