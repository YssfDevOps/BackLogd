import type { LibraryItem } from './types';
import { localAirDate, realSeasons, scheduleOf } from './episodes';
import { addDaysIso, todayIsoDate } from '../utils/time';

export interface CalendarEpisode {
  season: number;
  episode: number;
  name?: string;
}

/** One title on one day. A whole season dropped at once is a single entry. */
export interface CalendarEntry {
  key: string;
  item: LibraryItem;
  date: string;
  kind: 'release' | 'episodes';
  episodes: CalendarEpisode[];
  /** True when the entry opens a season. */
  premiere: boolean;
  /** True when the last listed episode of the season is in this entry. */
  finale: boolean;
}

/** Every dated release and episode, past and future, for titles still followed. */
export function buildCalendar(items: LibraryItem[]): CalendarEntry[] {
  const entries: CalendarEntry[] = [];

  for (const item of items) {
    if (item.trackingState === 'dropped') continue;
    const md = item.metadata;

    if (item.mediaType === 'movie') {
      if (md.releaseDate) {
        entries.push({
          key: `${item.localId}-release`,
          item,
          date: md.releaseDate,
          kind: 'release',
          episodes: [],
          premiere: false,
          finale: false,
        });
      }
      continue;
    }

    const byDate = new Map<string, CalendarEpisode[]>();
    const seen = new Set<string>();
    const add = (date: string, episode: CalendarEpisode) => {
      const id = `${episode.season}:${episode.episode}`;
      if (episode.season < 1 || seen.has(id)) return;
      seen.add(id);
      byDate.set(date, [...(byDate.get(date) ?? []), episode]);
    };

    for (const row of scheduleOf(item)) add(row.airDate, row);
    // Titles that have not been refreshed yet only know about the next episode.
    if (md.nextEpisodeAirDate && md.nextEpisodeSeason && md.nextEpisodeNumber) {
      add(localAirDate(item, md.nextEpisodeAirDate), {
        season: md.nextEpisodeSeason,
        episode: md.nextEpisodeNumber,
        name: md.nextEpisodeName,
      });
    }
    if (md.nextSeasonAirDate && md.nextSeasonNumber) {
      add(localAirDate(item, md.nextSeasonAirDate), { season: md.nextSeasonNumber, episode: 1 });
    }
    if (byDate.size === 0 && md.releaseDate && md.releaseDate >= todayIsoDate()) {
      add(md.releaseDate, { season: 1, episode: 1 });
    }

    const seasons = realSeasons(md);
    for (const [date, list] of byDate) {
      const episodes = list.sort((a, b) => a.season - b.season || a.episode - b.episode);
      entries.push({
        key: `${item.localId}-${date}`,
        item,
        date,
        kind: 'episodes',
        episodes,
        premiere: episodes.some((e) => e.episode === 1),
        finale: episodes.some(
          (e) =>
            e.episode > 1 && seasons.some((s) => s.season === e.season && s.episodes === e.episode),
        ),
      });
    }
  }

  return entries.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.item.metadata.title.localeCompare(b.item.metadata.title),
  );
}

export interface CalendarCell {
  iso: string;
  inMonth: boolean;
  entries: CalendarEntry[];
}

function isoOf(d: Date): string {
  return todayIsoDate(d);
}

/** Monday-first month grid including the edges of the adjacent months. */
export function monthGrid(
  year: number,
  monthIndex: number,
  entries: CalendarEntry[],
): CalendarCell[] {
  const byDate = new Map<string, CalendarEntry[]>();
  for (const entry of entries) {
    byDate.set(entry.date, [...(byDate.get(entry.date) ?? []), entry]);
  }
  const first = new Date(year, monthIndex, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const start = addDaysIso(-lead, isoOf(first));
  const length = Math.ceil((lead + days) / 7) * 7;
  return Array.from({ length }, (_, i) => {
    const iso = addDaysIso(i, start);
    return {
      iso,
      inMonth: i >= lead && i < lead + days,
      entries: byDate.get(iso) ?? [],
    };
  });
}

export function monthLabel(year: number, monthIndex: number, locale?: string): string {
  return new Date(year, monthIndex, 1).toLocaleDateString(locale || undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function weekdayLabels(locale?: string): string[] {
  return Array.from({ length: 7 }, (_, i) =>
    new Date(2026, 0, 5 + i).toLocaleDateString(locale || undefined, { weekday: 'short' }),
  );
}
