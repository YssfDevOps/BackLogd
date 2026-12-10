import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AgendaRow } from '../components/AgendaRow';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/icons';
import { entryWatched } from '../components/summary';
import {
  buildCalendar,
  monthGrid,
  monthLabel,
  weekdayLabels,
  type CalendarEntry,
} from '../domain/calendar';
import { useAllItems } from '../hooks/useLibrary';
import { useI18n } from '../i18n/useI18n';
import { todayIsoDate } from '../utils/time';

/** Titles shown in a day before folding the rest into “3 más”. */
const MAX_CHIPS = 3;
const AGENDA_LIMIT = 24;

/** A month on one side, and on the other everything from the chosen day on. */
export function CalendarPage() {
  const items = useAllItems();
  const f = useI18n();
  const { t, lang } = f;
  const today = todayIsoDate();
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [selected, setSelected] = useState(today);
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

  const shift = (delta: number) => {
    const next = todayIsoDate(new Date(year, monthNumber - 1 + delta, 1));
    setMonth(next.slice(0, 7));
    setSelected(next.slice(0, 7) === today.slice(0, 7) ? today : next);
  };

  return (
    <div className="page">
      <header className="calendar-head">
        <h1>{monthLabel(year, monthNumber - 1, lang)}</h1>
        <div className="button-row">
          <button
            type="button"
            className="button"
            disabled={selected === today && month === today.slice(0, 7)}
            onClick={() => {
              setMonth(today.slice(0, 7));
              setSelected(today);
            }}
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
        <div className="month">
          <div className="weekdays" aria-hidden>
            {weekdayLabels(lang).map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div className="days">
            {cells.map((cell) => (
              <div
                key={cell.iso}
                className={`day ${cell.inMonth ? '' : 'outside'} ${cell.iso === today ? 'today' : ''} ${cell.iso === selected ? 'selected' : ''}`}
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
                  {cell.entries.length > 0 ? <span className="day-dot" aria-hidden /> : null}
                </button>
                {cell.entries.slice(0, MAX_CHIPS).map((entry) => (
                  <Link
                    key={entry.key}
                    to={`/title/${entry.item.localId}`}
                    className={`chip ${entryWatched(entry) ? 'seen' : ''}`}
                    title={`${entry.item.metadata.title}, ${f.entry(entry)}`}
                  >
                    <span className="chip-title">{entry.item.metadata.title}</span>
                    <span className="chip-code">{f.entry(entry)}</span>
                  </Link>
                ))}
                {cell.entries.length > MAX_CHIPS ? (
                  <button type="button" className="chip-more" onClick={() => setSelected(cell.iso)}>
                    {t('moreCount', { n: cell.entries.length - MAX_CHIPS })}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <aside className="agenda" aria-live="polite">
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
