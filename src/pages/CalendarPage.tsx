import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AgendaRow } from '../components/AgendaRow';
import { Ambient } from '../components/Ambient';
import { Poster } from '../components/Poster';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from '../components/icons';
import { entryTone } from '../components/summary';
import {
  buildCalendar,
  monthGrid,
  monthLabel,
  weekdayLabels,
  type CalendarEntry,
} from '../domain/calendar';
import { useKeptState } from '../hooks/useKeptState';
import { useAllItems } from '../hooks/useLibrary';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { todayIsoDate } from '../utils/time';

const AGENDA_LIMIT = 24;
/** Heights in a day cell, as in global.css: the number, one title, and “3 more”. */
const NUMBER_PX = 38;
const CHIP_PX = 42;
const COMPACT_PX = 28;
const MORE_PX = 22;

const LEGEND: [string, MessageKey][] = [
  ['new', 'legendNew'],
  ['soon', 'legendSoon'],
  ['premiere', 'release'],
  ['seen', 'legendSeen'],
];

/** How many titles fit in a cell of this height, leaving room to say there are more. */
function fitting(total: number, height: number): { shown: number; compact: boolean } {
  const room = height - NUMBER_PX;
  if (total * CHIP_PX <= room) return { shown: total, compact: false };
  if (total * COMPACT_PX <= room) return { shown: total, compact: true };
  return { shown: Math.max(0, Math.floor((room - MORE_PX) / COMPACT_PX)), compact: true };
}

/** A month that fills the window and, next to it, everything from the chosen day on. */
export function CalendarPage() {
  const items = useAllItems();
  const f = useI18n();
  const { t, lang } = f;
  const today = todayIsoDate();
  const [month, setMonth] = useKeptState('month', today.slice(0, 7));
  const [direction, setDirection] = useState('');
  const [selected, setSelected] = useKeptState('day', today);
  const [cellHeight, setCellHeight] = useState(130);
  const daysRef = useRef<HTMLDivElement>(null);
  const [year, monthNumber] = month.split('-').map(Number);

  const entries = useMemo(() => buildCalendar(items ?? []), [items]);
  const cells = useMemo(
    () => monthGrid(year, monthNumber - 1, entries),
    [year, monthNumber, entries],
  );
  const agenda = useMemo(() => {
    const days = new Map<string, CalendarEntry[]>();
    entries
      .filter((e) => e.date >= selected)
      .slice(0, AGENDA_LIMIT)
      .forEach((e) => days.set(e.date, [...(days.get(e.date) ?? []), e]));
    return [...days];
  }, [entries, selected]);

  useLayoutEffect(() => {
    const grid = daysRef.current;
    if (!grid || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => setCellHeight(grid.clientHeight / (cells.length / 7));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [cells.length, month]);

  const go = (next: string, day: string) => {
    if (next !== month) setDirection(next > month ? 'forward' : 'back');
    setMonth(next);
    setSelected(day);
  };
  const shift = (delta: number) => {
    const first = todayIsoDate(new Date(year, monthNumber - 1 + delta, 1));
    const next = first.slice(0, 7);
    go(next, next === today.slice(0, 7) ? today : first);
  };
  const lead = agenda[0]?.[1][0]?.item.metadata;

  return (
    <div className="page calendar-page">
      <Ambient src={lead?.backdropUrl ?? lead?.posterUrl} />
      <header className="calendar-head">
        <h1 key={month} className={`month-name ${direction}`}>
          {monthLabel(year, monthNumber - 1, lang)}
        </h1>
        <ul className="legend">
          {LEGEND.map(([tone, label]) => (
            <li key={tone} className={`tone-${tone}`}>
              {t(label)}
            </li>
          ))}
        </ul>
        <div className="button-row">
          <button
            type="button"
            className="button"
            disabled={selected === today && month === today.slice(0, 7)}
            onClick={() => go(today.slice(0, 7), today)}
          >
            {t('today')}
          </button>
          <button
            type="button"
            className="button icon-only"
            aria-label={t('calendarPrev')}
            onClick={() => shift(-1)}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className="button icon-only"
            aria-label={t('calendarNext')}
            onClick={() => shift(1)}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </header>

      <div className="calendar">
        <div className="month panel">
          <div className="weekdays" aria-hidden>
            {weekdayLabels(lang).map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div key={month} ref={daysRef} className={`days ${direction}`}>
            {cells.map((cell) => {
              const { shown, compact } = fitting(cell.entries.length, cellHeight);
              return (
                <div
                  key={cell.iso}
                  className={`day ${compact ? 'compact' : ''} ${cell.inMonth ? '' : 'outside'} ${cell.iso === today ? 'today' : ''} ${cell.iso === selected ? 'selected' : ''}`}
                >
                  <button
                    type="button"
                    className="day-button"
                    aria-pressed={cell.iso === selected}
                    aria-label={[
                      f.dayHeading(cell.iso),
                      cell.entries.length > 0 &&
                        f.count(cell.entries.length, 'titlesOne', 'titlesMany'),
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    onClick={() => setSelected(cell.iso)}
                  >
                    <span className="day-number">{Number(cell.iso.slice(-2))}</span>
                    <span className="day-dots" aria-hidden>
                      {cell.entries.slice(0, 3).map((entry) => (
                        <span key={entry.key} className={`tone-${entryTone(entry, today)}`} />
                      ))}
                    </span>
                  </button>
                  {cell.entries.slice(0, shown).map((entry) => {
                    const tone = entryTone(entry, today);
                    return (
                      <Link
                        key={entry.key}
                        to={`/title/${entry.item.localId}`}
                        viewTransition
                        className={`chip tone-${tone}`}
                        title={`${entry.item.metadata.title}, ${f.entry(entry)}`}
                      >
                        <Poster
                          src={entry.item.metadata.posterUrl}
                          title={entry.item.metadata.title}
                          className="chip-art"
                        />
                        <span className="chip-copy">
                          <span className="chip-title">{entry.item.metadata.title}</span>
                          <span className="chip-code">
                            {f.entry(entry)}
                            {tone === 'seen' ? <CheckIcon /> : null}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                  {cell.entries.length > shown ? (
                    <button
                      type="button"
                      className="chip-more"
                      onClick={() => setSelected(cell.iso)}
                    >
                      {t('moreCount', { n: cell.entries.length - shown })}
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <aside className="agenda panel" aria-live="polite">
          {agenda.length > 0 ? (
            agenda.map(([date, list]) => (
              <section key={date}>
                <h2>{f.dayHeading(date)}</h2>
                <ul>
                  {list.map((entry) => (
                    <AgendaRow key={entry.key} entry={entry} />
                  ))}
                </ul>
              </section>
            ))
          ) : items ? (
            <div className="agenda-empty">
              <h2>{t('calendarEmpty')}</h2>
              <p>{t('calendarEmptyHint')}</p>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
