import { useMemo, useState } from 'react';
import { FilmIcon, GameIcon, TvIcon } from '../components/icons';
import { Select } from '../components/Select';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { DetailPanel } from '../components/DetailPanel';
import type { MediaType } from '../domain/types';
import { addDaysIso, formatDate, todayIsoDate } from '../utils/time';
import { formatRelative } from '../utils/relativeTime';
import {
  buildUpcomingEntries,
  monthGrid,
  monthLabel,
  weekGrid,
  weekdayLabels,
  type UpcomingEntry,
} from '../domain/calendar';
import { CoverArt } from '../components/CoverArt';
import { useI18n } from '../i18n/useI18n';

function TypeMark({ type }: { type: MediaType }) {
  const Icon = type === 'tv' ? TvIcon : type === 'movie' ? FilmIcon : GameIcon;
  return (
    <span className="upcoming-type" aria-hidden>
      <Icon />
    </span>
  );
}

type CalView = 'month' | 'week' | 'list';

export function UpcomingPage() {
  const items = useAllItems();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const { t, lang } = useI18n();
  const [typeFilter, setTypeFilter] = useState<MediaType | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<CalView>('month');
  const [cursor, setCursor] = useState(() => new Date());

  const entries = useMemo(() => {
    const built = buildUpcomingEntries(items ?? []);
    return typeFilter === 'all' ? built : built.filter((e) => e.item.mediaType === typeFilter);
  }, [items, typeFilter]);

  const today = todayIsoDate();
  const year = cursor.getFullYear();
  const monthIndex = cursor.getMonth();
  const now = new Date();
  const weekFrom = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
  const cells = useMemo(
    () => (view === 'week' ? weekGrid(weekFrom, entries) : monthGrid(year, monthIndex, entries)),
    [view, weekFrom, year, monthIndex, entries],
  );
  const todayDim =
    view === 'week'
      ? !cells.some((c) => c.iso === today)
      : year !== now.getFullYear() || monthIndex !== now.getMonth();
  const weekdays = useMemo(() => weekdayLabels(lang), [lang]);

  const groups = useMemo(() => {
    const weekIso = addDaysIso(7);
    const thisWeek: UpcomingEntry[] = [];
    const later: UpcomingEntry[] = [];
    for (const entry of entries) {
      if (entry.date <= weekIso) thisWeek.push(entry);
      else later.push(entry);
    }
    return { thisWeek, later };
  }, [entries]);

  const selected = selectedId
    ? ((items ?? []).find((i) => i.localId === selectedId) ?? null)
    : null;

  const shift = (delta: number) => {
    if (view === 'week') {
      const next = addDaysIso(delta * 7, weekFrom);
      const [y, m, d] = next.split('-').map(Number);
      setCursor(new Date(y, m - 1, d));
      return;
    }
    setCursor(new Date(year, monthIndex + delta, 1));
  };

  const renderEntry = (entry: UpcomingEntry) => (
    <button
      type="button"
      className="result"
      key={entry.key}
      onClick={() => setSelectedId(entry.item.localId)}
    >
      <div className="thumb">
        <CoverArt metadata={entry.item.metadata} mediaType={entry.item.mediaType} />
      </div>
      <div className="info">
        <h4>
          <TypeMark type={entry.item.mediaType} />
          {entry.item.metadata.title}
        </h4>
        <p>{entry.label}</p>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontWeight: 700 }}>{formatDate(entry.date)}</div>
        <div className="upcoming-when">{formatRelative(entry.date)}</div>
      </div>
    </button>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">{t('navUpcoming')}</div>
          <div className="page-subtitle">{t('upcomingSubtitle')}</div>
        </div>
        <Select
          className="select-compact"
          ariaLabel={t('filterByType')}
          value={typeFilter}
          onChange={(value) => setTypeFilter(value as MediaType | 'all')}
          options={[
            { value: 'all', label: t('allTypes') },
            { value: 'tv', label: t('navTv') },
            { value: 'movie', label: t('navMovies') },
            { value: 'game', label: t('navGames') },
          ]}
        />
      </div>

      <div
        className="segmented"
        role="tablist"
        aria-label={t('calendarView')}
        style={{ marginBottom: 16 }}
      >
        {(['month', 'week', 'list'] as const).map((key) => (
          <button
            key={key}
            type="button"
            className={view === key ? 'active' : ''}
            aria-pressed={view === key}
            onClick={() => setView(key)}
          >
            {key === 'month'
              ? t('calendarMonth')
              : key === 'week'
                ? t('calendarWeek')
                : t('calendarList')}
          </button>
        ))}
      </div>

      {items === undefined ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : view === 'list' ? (
        entries.length === 0 ? (
          <div className="empty">
            <div className="emoji">📅</div>
            <h3>{t('emptyUpcoming')}</h3>
            <p>{t('emptyUpcomingHint')}</p>
          </div>
        ) : (
          <div>
            {groups.thisWeek.length > 0 ? (
              <div className="section">
                <div className="section-head">
                  <h2>{t('thisWeek')}</h2>
                </div>
                {groups.thisWeek.map(renderEntry)}
              </div>
            ) : null}
            {groups.later.length > 0 ? (
              <div className="section">
                <div className="section-head">
                  <h2>{t('later')}</h2>
                </div>
                {groups.later.map(renderEntry)}
              </div>
            ) : null}
          </div>
        )
      ) : (
        <div className="section cal-wrap">
          <div className="section-head">
            <h2>
              {view === 'week'
                ? `${formatDate(cells[0]?.iso)} – ${formatDate(cells[6]?.iso)}`
                : monthLabel(year, monthIndex, lang)}
            </h2>
            <div className="now-actions cal-nav">
              <button
                type="button"
                className="cal-nav-btn"
                aria-label={t('calendarPrev')}
                onClick={() => shift(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                className={`cal-today${todayDim ? ' dim' : ''}`}
                onClick={() => setCursor(new Date())}
              >
                {t('calendarToday')}
              </button>
              <button
                type="button"
                className="cal-nav-btn"
                aria-label={t('calendarNext')}
                onClick={() => shift(1)}
              >
                ›
              </button>
            </div>
          </div>
          <div className={`cal ${view === 'week' ? 'cal-week' : ''}`}>
            <div className="cal-weekdays">
              {weekdays.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="cal-grid">
              {cells.map((cell, i) => {
                const dayNum = Number(cell.iso.slice(-2));
                const weekend = i % 7 >= 5;
                const hasEvents = cell.entries.length > 0;
                return (
                  <div
                    key={cell.iso}
                    className={`cal-cell ${cell.inMonth ? '' : 'muted'} ${cell.iso === today ? 'today' : ''} ${weekend ? 'weekend' : ''} ${hasEvents ? 'has-events' : ''}`}
                  >
                    <div className="cal-day">
                      <span>{dayNum}</span>
                    </div>
                    {cell.entries.map((entry) => (
                      <button
                        key={entry.key}
                        type="button"
                        className={`cal-chip cal-${entry.item.mediaType}`}
                        onClick={() => setSelectedId(entry.item.localId)}
                      >
                        {entry.item.metadata.title}
                      </button>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {selected && (
        <DetailPanel
          item={selected}
          onClose={() => setSelectedId(null)}
          onChange={(changes) => update(selected.localId, changes)}
          onRemove={() => {
            remove(selected.localId);
            setSelectedId(null);
          }}
          onRefresh={() => refresh(selected)}
          refreshing={refreshingId === selected.localId}
          refreshError={refreshError}
        />
      )}
    </div>
  );
}
