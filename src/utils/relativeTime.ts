const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Compact relative label such as "just now", "3h ago", "tomorrow", or "12 Jan". */
export function formatRelative(iso: string | undefined, now: Date = new Date()): string {
  if (!iso) return '';
  const then = new Date(iso);
  if (Number.isNaN(then.getTime())) return '';
  const delta = now.getTime() - then.getTime();
  if (delta < 0) {
    const ahead = -delta;
    if (ahead < DAY) return 'today';
    if (ahead < 2 * DAY) return 'tomorrow';
    if (ahead < 7 * DAY) return `in ${Math.floor(ahead / DAY)}d`;
    return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  if (delta < MINUTE) return 'just now';
  if (delta < HOUR) return `${Math.floor(delta / MINUTE)}m ago`;
  if (delta < DAY) return `${Math.floor(delta / HOUR)}h ago`;
  if (delta < 7 * DAY) return `${Math.floor(delta / DAY)}d ago`;
  return then.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
