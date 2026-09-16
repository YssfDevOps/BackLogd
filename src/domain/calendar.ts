import type { LibraryItem, MediaType } from './types';
import { addDaysIso, todayIsoDate } from '../utils/time';

export interface UpcomingEntry {
  key: string;
  item: LibraryItem;
  date: string;
  label: string;
}

/** Builds every dated future entry: releases plus TV episode/season air dates. */
export function buildUpcomingEntries(items: LibraryItem[]): UpcomingEntry[] {
  const today = todayIsoDate();
  const entries: UpcomingEntry[] = [];

  for (const item of items) {
    const md = item.metadata;

    const releaseFuture =
      (md.releaseDate && md.releaseDate > today) || md.releaseState === 'upcoming';
    if (releaseFuture && md.releaseDate) {
      entries.push({
        key: `${item.localId}-release`,
        item,
        date: md.releaseDate,
        label: 'Release',
      });
    }

    if (md.nextEpisodeAirDate && md.nextEpisodeAirDate >= today) {
      const label =
        md.nextEpisodeSeason && md.nextEpisodeNumber
          ? `S${md.nextEpisodeSeason}·E${md.nextEpisodeNumber}`
          : 'Next episode';
      entries.push({ key: `${item.localId}-ep`, item, date: md.nextEpisodeAirDate, label });
    }

    if (
      md.nextSeasonAirDate &&
      md.nextSeasonAirDate >= today &&
      md.nextSeasonAirDate !== md.nextEpisodeAirDate
    ) {
      entries.push({
        key: `${item.localId}-season`,
        item,
        date: md.nextSeasonAirDate,
        label: md.nextSeasonNumber ? `Season ${md.nextSeasonNumber}` : 'New season',
      });
    }
  }

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export interface CalendarCell {
  iso: string;
  inMonth: boolean;
  entries: UpcomingEntry[];
}

function padIso(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** Monday-first month grid including leading/trailing days from adjacent months. */
export function monthGrid(
  year: number,
  monthIndex: number,
  entries: UpcomingEntry[],
): CalendarCell[] {
  const first = new Date(year, monthIndex, 1);
  const startWeekday = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const byDate = new Map<string, UpcomingEntry[]>();
  for (const entry of entries) {
    const list = byDate.get(entry.date) ?? [];
    list.push(entry);
    byDate.set(entry.date, list);
  }

  const cells: CalendarCell[] = [];
  for (let i = 0; i < startWeekday; i++) {
    const d = new Date(year, monthIndex, 1 - (startWeekday - i));
    const iso = padIso(d.getFullYear(), d.getMonth() + 1, d.getDate());
    cells.push({ iso, inMonth: false, entries: byDate.get(iso) ?? [] });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const iso = padIso(year, monthIndex + 1, day);
    cells.push({ iso, inMonth: true, entries: byDate.get(iso) ?? [] });
  }
  while (cells.length % 7 !== 0) {
    const last = cells[cells.length - 1];
    const next = addDaysIso(1, last.iso);
    cells.push({ iso: next, inMonth: false, entries: byDate.get(next) ?? [] });
  }
  return cells;
}

/** Seven days starting Monday of the week that contains `from` (YYYY-MM-DD). */
export function weekGrid(from: string, entries: UpcomingEntry[]): CalendarCell[] {
  const [y, m, d] = from.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const mondayOffset = (date.getDay() + 6) % 7;
  const monday = addDaysIso(-mondayOffset, from);
  const byDate = new Map<string, UpcomingEntry[]>();
  for (const entry of entries) {
    const list = byDate.get(entry.date) ?? [];
    list.push(entry);
    byDate.set(entry.date, list);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const iso = addDaysIso(i, monday);
    return { iso, inMonth: true, entries: byDate.get(iso) ?? [] };
  });
}

export function monthLabel(year: number, monthIndex: number, locale?: string): string {
  return new Date(year, monthIndex, 1).toLocaleDateString(locale || undefined, {
    month: 'long',
    year: 'numeric',
  });
}

export function weekdayLabels(locale?: string): string[] {
  const monday = new Date(2026, 0, 5); // a Monday
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toLocaleDateString(locale || undefined, { weekday: 'short' });
  });
}

export function typeGlyph(type: MediaType): string {
  if (type === 'tv') return 'TV';
  if (type === 'movie') return 'Film';
  return 'Game';
}

export { todayIsoDate };
