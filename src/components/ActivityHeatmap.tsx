import type { HeatDay } from '../domain/activity';
import { formatDate } from '../utils/time';
import { useI18n } from '../i18n/useI18n';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** Finishes heatmap for the Statistics page. */
export function ActivityHeatmap({ days }: { days: HeatDay[] }) {
  const { t } = useI18n();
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
    return <div className="notice">{t('heatEmpty', { n: weeks.length })}</div>;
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
        <div className="heat-grid" role="img" aria-label={t('finishHeatmap')}>
          {days.map((day) => {
            const when = formatDate(day.date);
            const title =
              day.count === 0
                ? t('heatNone', { when })
                : day.count === 1
                  ? t('heatCount', { when, n: day.count })
                  : t('heatCountPlural', { when, n: day.count });
            return (
              <span
                key={day.date}
                className={`heat-cell heat-${Math.min(4, day.count)}`}
                title={title}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
