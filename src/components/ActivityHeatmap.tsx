import type { HeatDay } from '../domain/activity';
import { formatDate } from '../utils/time';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function heatTitle(day: HeatDay): string {
  const when = formatDate(day.date);
  if (day.count === 0) return `${when}: no finishes`;
  return `${when}: ${day.count} finish${day.count === 1 ? '' : 'es'} or rewatch${day.count === 1 ? '' : 'es'}`;
}

export function ActivityHeatmap({ days }: { days: HeatDay[] }) {
  const weeks: HeatDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));

  const monthLabels = weeks.map((week, index) => {
    const first = week[0]?.date;
    if (!first) return '';
    const dayNum = Number(first.slice(8, 10));
    if (index !== 0 && dayNum > 7) return '';
    const [y, m] = first.split('-');
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString(undefined, { month: 'short' });
  });

  const max = days.reduce((n, d) => Math.max(n, d.count), 0);

  if (max === 0) {
    return (
      <div className="notice">
        No finishes or rewatches in the last {weeks.length} weeks — mark a title complete to light
        this up.
      </div>
    );
  }

  return (
    <div className="heat-wrap">
      <div
        className="heat-months"
        style={{ gridTemplateColumns: `18px repeat(${weeks.length}, 15px)` }}
      >
        <span />
        {monthLabels.map((label, i) => (
          <span key={`${label}-${i}`} className="heat-month">
            {label}
          </span>
        ))}
      </div>
      <div className="heat-body">
        <div className="heat-dows" aria-hidden>
          {WEEKDAYS.map((d, i) => (
            <span key={`${d}-${i}`} className={i % 2 === 0 ? 'heat-dow muted' : 'heat-dow'}>
              {d}
            </span>
          ))}
        </div>
        <div className="heat-grid" role="img" aria-label="Finishes and rewatches over recent weeks">
          {days.map((day) => (
            <span
              key={day.date}
              className={`heat-cell heat-${Math.min(4, day.count)}`}
              title={heatTitle(day)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
