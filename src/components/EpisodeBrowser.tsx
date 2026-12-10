import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { LibraryItem } from '../domain/types';
import type { EpisodeInfo } from '../providers/types';
import {
  displayEpisodeNumber,
  displaySeasonForProgress,
  tvDisplaySeasons,
  type DisplaySeason,
} from '../domain/animeSeasons';
import {
  compareEpisodes,
  episodeRuntime,
  isWatched,
  lastAired,
  lastWatched,
  localAirDate,
  nextDated,
  nextToWatch,
  type EpisodeRef,
} from '../domain/episodes';
import { signalOf } from '../domain/signal';
import { unwatchFrom, watchUpTo } from '../domain/progress';
import { useSettings } from '../context/SettingsContext';
import { useSlidingPill } from '../hooks/useMotion';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import { addDaysIso } from '../utils/time';
import { CheckIcon, ChevronDownIcon } from './icons';
import { Menu } from './Menu';
import { Poster } from './Poster';
import { Select } from './Select';

/** Beyond this many, season tabs turn into a menu. */
const MAX_TABS = 6;

/** How far from the official date a service can be, in days. */
const SHIFTS = [-3, -2, -1, 0, 1, 2, 3];

function episodesIn(item: LibraryItem, season: DisplaySeason, loaded?: EpisodeInfo[]): number[] {
  const listed =
    item.metadata.seasonEpisodeCounts?.find((s) => s.season === season.tmdbSeason)?.episodes ?? 0;
  const total = Math.max(listed, ...(loaded ?? []).map((e) => e.episodeNumber));
  const start = season.startEpisode ?? 1;
  const isLastSlice = !tvDisplaySeasons(item).some(
    (other) =>
      other.tmdbSeason === season.tmdbSeason &&
      (other.startEpisode ?? 0) > (season.startEpisode ?? 0),
  );
  const end = isLastSlice ? Math.max(total, season.endEpisode ?? 0) : (season.endEpisode ?? total);
  return Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
}

interface Props {
  item: LibraryItem;
  /** Display season picked from outside (watch order). */
  seasonId?: string;
  onSeasonChange: (id: string | undefined) => void;
}

/**
 * Seasons, a compact grid of episode numbers, and a fixed viewer. Pointing at a
 * number previews it in the viewer, which never moves and never covers the
 * grid; clicking keeps it there. The same layout holds 6 episodes or 300.
 */
export function EpisodeBrowser({ item, seasonId, onSeasonChange }: Props) {
  const { tmdb } = useSettings();
  const f = useI18n();
  const { t } = f;
  const { change } = useTitleActions();
  const [loaded, setLoaded] = useState<Record<number, EpisodeInfo[]>>({});
  const [pinned, setPinned] = useState<EpisodeRef>();
  const [preview, setPreview] = useState<EpisodeRef>();

  const seasons = useMemo(() => tvDisplaySeasons(item), [item]);
  const next = nextToWatch(item);
  const focus = next ?? lastWatched(item);
  const season =
    seasons.find((s) => s.id === seasonId) ??
    (focus ? displaySeasonForProgress(seasons, focus.season, focus.episode) : undefined) ??
    seasons[0];
  const tmdbSeason = season?.tmdbSeason ?? 1;
  const tabsRef = useRef<HTMLDivElement>(null);
  useSlidingPill(tabsRef, season?.id ?? '');

  useEffect(() => {
    if (item.provider !== 'tmdb' || !item.providerId || !tmdb.isConfigured()) return undefined;
    if (loaded[tmdbSeason]) return undefined;
    const controller = new AbortController();
    tmdb
      .getSeasonEpisodes(item.providerId, tmdbSeason, controller.signal)
      .then((list) => setLoaded((old) => ({ ...old, [tmdbSeason]: list })))
      .catch(() => {
        // Offline or no data: the grid still works from the stored counts.
      });
    return () => controller.abort();
  }, [item.provider, item.providerId, tmdb, tmdbSeason, loaded]);

  if (!season) return null;

  const numbers = episodesIn(item, season, loaded[tmdbSeason]);
  const aired = lastAired(item);
  const signal = signalOf(item);
  const dated = nextDated(item);
  const infoOf = (episode: number) =>
    loaded[tmdbSeason]?.find((e) => e.episodeNumber === episode) ??
    item.metadata.schedule?.find((e) => e.season === tmdbSeason && e.episode === episode);
  const inSeason = (ref: EpisodeRef | undefined) =>
    ref && ref.season === tmdbSeason && numbers.includes(ref.episode) ? ref : undefined;
  const isOut = (ref: EpisodeRef) => Boolean(aired && compareEpisodes(ref, aired) <= 0);

  const seenHere = numbers.filter((episode) =>
    isWatched(item, { season: tmdbSeason, episode }),
  ).length;
  const lastOut = numbers.filter((episode) => isOut({ season: tmdbSeason, episode })).at(-1);

  const shown: EpisodeRef = inSeason(preview) ??
    inSeason(pinned) ??
    inSeason(next) ??
    inSeason(lastWatched(item)) ?? { season: tmdbSeason, episode: numbers[0] ?? 1 };
  const shownInfo = infoOf(shown.episode);
  const officialDate = shownInfo?.airDate;
  const shownDate = officialDate && localAirDate(item, officialDate);
  const shownDetail = loaded[tmdbSeason]?.find((e) => e.episodeNumber === shown.episode);
  const shownNumber = displayEpisodeNumber(shown.episode, season);
  const shownOut = isOut(shown);
  const shownSeen = isWatched(item, shown);
  const runtime = episodeRuntime(item, shown);
  const title = item.metadata.title;

  const pickSeason = (id: string) => {
    setPinned(undefined);
    setPreview(undefined);
    onSeasonChange(id);
  };

  /** Any change of progress hands control back to "what comes next". */
  const follow = () => {
    setPinned(undefined);
    setPreview(undefined);
    onSeasonChange(undefined);
  };

  const markShown = () => {
    void change(
      item,
      watchUpTo(item, shown, shownInfo?.name),
      t('markedEpisode', { title, code: f.code(item, shown) }),
    );
    follow();
  };

  const unmarkShown = () => {
    void change(item, unwatchFrom(item, shown), t('unwatched', { title }));
    follow();
  };

  const markSeason = () => {
    if (!lastOut) return;
    void change(
      item,
      watchUpTo(item, { season: tmdbSeason, episode: lastOut }, infoOf(lastOut)?.name),
      t('markedSeason', { title, season: f.season(season) }),
    );
    follow();
  };

  return (
    <section className="episodes panel">
      <header className="section-head">
        <div>
          <h2>{t('episodes')}</h2>
          <p>{t('seasonProgress', { n: seenHere, total: numbers.length })}</p>
        </div>
        {lastOut && !isWatched(item, { season: tmdbSeason, episode: lastOut }) ? (
          <button type="button" className="text-link" onClick={markSeason}>
            {t('markSeason')}
          </button>
        ) : null}
      </header>

      {seasons.length > MAX_TABS ? (
        <Select
          className="season-select"
          ariaLabel={t('season')}
          value={season.id}
          onChange={pickSeason}
          options={seasons.map((s) => ({ value: s.id, label: f.season(s) }))}
        />
      ) : seasons.length > 1 ? (
        <div ref={tabsRef} className="tabs pills" role="group" aria-label={t('season')}>
          {seasons.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={s.id === season.id}
              onClick={() => pickSeason(s.id)}
            >
              {f.season(s)}
            </button>
          ))}
        </div>
      ) : null}

      <div className="episode-browser">
        <ol className="episode-grid" onMouseLeave={() => setPreview(undefined)}>
          {numbers.map((episode) => {
            const ref = { season: tmdbSeason, episode };
            const seen = isWatched(item, ref);
            const isNext = Boolean(next && compareEpisodes(next, ref) === 0);
            const out = isOut(ref);
            const fresh =
              signal?.kind === 'new' && signal.ref && compareEpisodes(signal.ref, ref) === 0;
            const coming = dated && compareEpisodes(dated, ref) === 0;
            const state = seen
              ? t('stateWatched')
              : isNext
                ? t('stateNext')
                : out
                  ? ''
                  : t('stateUpcoming');
            const number = displayEpisodeNumber(episode, season);
            const label = [t('episodeN', { n: number }), infoOf(episode)?.name, state]
              .filter(Boolean)
              .join(', ');
            return (
              <li
                key={episode}
                style={{ '--i': Math.min(episode - numbers[0], 40) } as CSSProperties}
              >
                <button
                  type="button"
                  className={`episode ${seen ? 'seen' : ''} ${isNext ? 'next' : ''} ${out ? '' : 'unaired'} ${fresh ? 'fresh' : ''} ${coming ? 'coming' : ''}`}
                  aria-label={label}
                  aria-pressed={compareEpisodes(shown, ref) === 0}
                  onMouseEnter={() => setPreview(ref)}
                  onFocus={() => setPreview(ref)}
                  onBlur={() => setPreview(undefined)}
                  onClick={() => setPinned(ref)}
                >
                  {number}
                </button>
              </li>
            );
          })}
        </ol>

        <article className="viewer">
          <Poster
            src={shownDetail?.stillUrl ?? item.metadata.backdropUrl}
            title={f.code(item, shown)}
            className={`still ${shownDetail?.stillUrl ? '' : 'borrowed'}`}
            eager
          />
          <div className="viewer-copy">
            <h3>
              {shownNumber}. {shownInfo?.name || t('episodeN', { n: shownNumber })}
            </h3>
            <p className={`facts ${shownOut ? '' : 'tone-soon'}`}>
              <span>
                {shownDate
                  ? shownOut
                    ? f.longDate(shownDate)
                    : t('airsOn', { date: f.inlineDate(shownDate) })
                  : shownOut
                    ? null
                    : t('noDate')}
              </span>
              {runtime ? <span>{f.duration(runtime)}</span> : null}
            </p>
            {/* Spoiler-free by default: the plot only shows for what is already out. */}
            <p className="viewer-plot-slot">{shownOut ? shownDetail?.overview : null}</p>
            <div className="viewer-action">
              {shownSeen ? (
                <button type="button" className="button" onClick={unmarkShown}>
                  {t('unwatchFromHere')}
                </button>
              ) : shownOut ? (
                <button type="button" className="button" onClick={markShown}>
                  <CheckIcon />
                  {t('watchedUpToHere')}
                </button>
              ) : officialDate ? (
                <Menu
                  label={t('changeDay')}
                  className="button"
                  options={SHIFTS.map((shift) => ({
                    key: String(shift),
                    label: f.dayHeading(addDaysIso(shift, officialDate)),
                    hint: shift === 0 ? t('officialDay') : undefined,
                    selected: shift === (item.airDateShift ?? 0),
                    onSelect: () =>
                      void change(
                        item,
                        { airDateShift: shift || undefined },
                        t('dayChanged', { title }),
                      ),
                  }))}
                >
                  {t('changeDay')}
                  <ChevronDownIcon />
                </Menu>
              ) : null}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

/** Custom shows have no episode list: just where you are. */
export function ManualProgress({ item }: { item: LibraryItem }) {
  const { t } = useI18n();
  const { change } = useTitleActions();
  const watched = lastWatched(item);
  const set = (ref: EpisodeRef) => void change(item, watchUpTo(item, ref));
  return (
    <section>
      <header className="section-head">
        <h2>{t('lastEpisodeSeen')}</h2>
      </header>
      <div className="field-row">
        <label>
          {t('season')}
          <input
            type="number"
            min={1}
            value={watched?.season ?? ''}
            onChange={(e) =>
              Number(e.target.value) > 0 &&
              set({ season: Number(e.target.value), episode: watched?.episode ?? 1 })
            }
          />
        </label>
        <label>
          {t('episode')}
          <input
            type="number"
            min={1}
            value={watched?.episode ?? ''}
            onChange={(e) =>
              Number(e.target.value) > 0 &&
              set({ season: watched?.season ?? 1, episode: Number(e.target.value) })
            }
          />
        </label>
      </div>
    </section>
  );
}
