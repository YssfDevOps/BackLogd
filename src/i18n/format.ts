import type { LibraryItem, LocaleId, MediaType } from '../domain/types';
import type { Signal } from '../domain/signal';
import type { Status } from '../domain/status';
import type { EpisodeRef } from '../domain/episodes';
import type { CalendarEntry } from '../domain/calendar';
import { displayEpisode, type DisplaySeason } from '../domain/animeSeasons';
import { addDaysIso, parseDisplayDate, todayIsoDate } from '../utils/time';
import { resolveLocale, t as translate, type MessageKey, type Translate } from './messages';

const STATUS_KEY: Record<Status, MessageKey> = {
  planned: 'statusPlanned',
  watching: 'statusWatching',
  'up-to-date': 'statusUpToDate',
  finished: 'statusFinished',
  paused: 'statusPaused',
  dropped: 'statusDropped',
};

/** TMDB answers in English; these are the genres it uses. */
const GENRES_ES: Record<string, string> = {
  Action: 'Acción',
  'Action & Adventure': 'Acción y aventura',
  Adventure: 'Aventura',
  Animation: 'Animación',
  Comedy: 'Comedia',
  Crime: 'Crimen',
  Documentary: 'Documental',
  Family: 'Familiar',
  Fantasy: 'Fantasía',
  History: 'Historia',
  Horror: 'Terror',
  Kids: 'Infantil',
  Music: 'Música',
  Mystery: 'Misterio',
  News: 'Noticias',
  Reality: 'Telerrealidad',
  'Science Fiction': 'Ciencia ficción',
  'Sci-Fi & Fantasy': 'Ciencia ficción y fantasía',
  Soap: 'Telenovela',
  Talk: 'Entrevistas',
  Thriller: 'Suspense',
  War: 'Bélica',
  'War & Politics': 'Guerra y política',
};

export function createFormat(localeId: LocaleId | undefined) {
  const lang = resolveLocale(localeId);
  const t: Translate = (key, vars) => translate(lang, key, vars);

  const date = (iso: string | undefined, options: Intl.DateTimeFormatOptions): string => {
    const parsed = iso ? parseDisplayDate(iso) : undefined;
    return parsed ? parsed.toLocaleDateString(lang, options) : '';
  };

  /** “12 de marzo”, with the year only when it is not the current one. */
  const longDate = (iso: string | undefined, month: 'long' | 'short' = 'long'): string =>
    date(iso, {
      day: 'numeric',
      month,
      ...(iso?.slice(0, 4) === todayIsoDate().slice(0, 4) ? {} : { year: 'numeric' }),
    });

  const relativeDay = (iso: string): string | undefined => {
    const today = todayIsoDate();
    if (iso === today) return t('today');
    if (iso === addDaysIso(1, today)) return t('tomorrow');
    if (iso === addDaysIso(-1, today)) return t('yesterday');
    return undefined;
  };

  /** A date inside a sentence: “hoy”, “el domingo”, “el 20 de diciembre”. */
  const inlineDate = (value: string, month: 'long' | 'short' = 'long'): string => {
    const iso = value.length > 10 ? todayIsoDate(new Date(value)) : value;
    const near = relativeDay(iso);
    if (near) return near.toLowerCase();
    const thisWeek = iso > todayIsoDate() && iso < addDaysIso(7);
    const text = thisWeek ? date(iso, { weekday: 'long' }) : longDate(iso, month);
    return lang === 'es' ? `el ${text}` : `on ${text}`;
  };

  /** A date as a heading: “Hoy”, “Domingo, 20 de diciembre”. */
  const dayHeading = (iso: string): string => {
    const text = relativeDay(iso) ?? date(iso, { weekday: 'long', day: 'numeric', month: 'long' });
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  /** Someone else’s rating, 0–10 with one decimal. */
  const score = (value: number): string =>
    value.toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const duration = (minutes: number): string => {
    const total = Math.round(minutes);
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (h === 0) return t('minutesOnly', { m });
    // Past a day of viewing the minutes are noise.
    if (m === 0 || h >= 24) {
      return t('hoursOnly', { h: Math.round(total / 60).toLocaleString(lang) });
    }
    return t('hoursMinutes', { h, m });
  };

  const count = (n: number, one: MessageKey, many: MessageKey): string =>
    t(n === 1 ? one : many, { n: n.toLocaleString(lang) });

  const status = (value: Status, mediaType: MediaType): string => {
    if (mediaType === 'movie') {
      if (value === 'finished') return t('statusMovieFinished');
      if (value === 'watching') return t('statusMovieWatching');
    }
    return t(STATUS_KEY[value]);
  };

  /** Episode code in the seasons people know: T3 E12. */
  const code = (item: Pick<LibraryItem, 'metadata' | 'progress'>, ref: EpisodeRef): string => {
    const shown = displayEpisode(item, ref);
    return t('episodeCode', { s: shown.season, e: shown.episode });
  };

  const entry = (value: CalendarEntry): string => {
    if (value.kind === 'release') return t('release');
    const first = value.episodes[0];
    const last = value.episodes[value.episodes.length - 1];
    if (value.episodes.length === 1) return code(value.item, first);
    const a = displayEpisode(value.item, first);
    const b = displayEpisode(value.item, last);
    if (a.season !== b.season) return count(value.episodes.length, 'episodesOne', 'episodesMany');
    return t('episodeRange', { s: a.season, a: a.episode, b: b.episode });
  };

  /** Always by number: TMDB’s own names (“FINAL SEASON”) do not say which one it is. */
  const season = (value: Pick<DisplaySeason, 'label' | 'tmdbSeason' | 'startEpisode'>): string => {
    const match = /^season\s+(\d+)$/i.exec(value.label.trim());
    if (match) return t('seasonN', { n: match[1] });
    return value.startEpisode ? value.label : t('seasonN', { n: value.tmdbSeason });
  };

  /** One word on a poster: “Nuevo”, “Mañana”, “Domingo”, “19 dic”. */
  const signalWord = (signal: Signal): string => {
    if (signal.kind === 'new') return t('badgeNew');
    const text =
      relativeDay(signal.date) ??
      (signal.date < addDaysIso(7)
        ? date(signal.date, { weekday: 'long' })
        : date(signal.date, { day: 'numeric', month: 'short' }));
    return text.charAt(0).toUpperCase() + text.slice(1);
  };

  const signalLabel = (signal: Signal, mediaType: MediaType): string => {
    if (signal.kind === 'new') return t(mediaType === 'tv' ? 'badgeNewEpisode' : 'badgeOut');
    const when = { date: inlineDate(signal.date) };
    if (signal.kind === 'soon') return t('badgeSoon', when);
    return t((signal.ref?.season ?? 1) > 1 ? 'badgeSeason' : 'releasesOn', when);
  };

  /** The shortest useful date: “7 ene”, or “en 2028” when it is a long way off. */
  const cardDate = (iso: string): string =>
    iso < addDaysIso(330)
      ? date(iso, { day: 'numeric', month: 'short' })
      : t('inYear', { year: iso.slice(0, 4) });

  /** A day in two short lines: “dom” over “13”. */
  const dateTile = (iso: string) => ({
    top: iso === todayIsoDate() ? t('today') : date(iso, { weekday: 'short' }),
    bottom: String(Number(iso.slice(-2))),
  });

  const genre = (value: string): string => (lang === 'es' ? (GENRES_ES[value] ?? value) : value);

  return {
    t,
    lang,
    date,
    longDate,
    inlineDate,
    dayHeading,
    duration,
    score,
    count,
    status,
    code,
    entry,
    season,
    cardDate,
    signalWord,
    signalLabel,
    dateTile,
    genre,
  };
}
