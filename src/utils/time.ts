/** Returns true when a timestamp is older than the given TTL in hours. */
export function isStale(isoTimestamp: string | undefined, ttlHours: number): boolean {
  if (!isoTimestamp) return true;
  const then = new Date(isoTimestamp).getTime();
  if (Number.isNaN(then)) return true;
  return Date.now() - then > ttlHours * 3600 * 1000;
}

/** Parse YYYY-MM-DD as a local calendar day so the shown date does not shift by timezone. */
export function parseDisplayDate(iso: string): Date | undefined {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function releaseYear(iso: string | undefined): string {
  if (!iso) return '';
  const match = /^(\d{4})/.exec(iso);
  return match ? match[1] : '';
}

/** Local calendar day as YYYY-MM-DD (not UTC, so evening in the US does not skip ahead). */
export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** True when YYYY-MM-DD is after the local calendar day. Missing/invalid dates are not future. */
export function isFutureDate(iso: string | undefined, today = todayIsoDate()): boolean {
  if (!iso) return false;
  const dateOnly = iso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) return false;
  return dateOnly > today;
}

/** Local calendar day plus an offset, as YYYY-MM-DD. */
export function addDaysIso(days: number, from = todayIsoDate()): string {
  const d = parseDisplayDate(from);
  if (!d) return from;
  d.setDate(d.getDate() + days);
  return todayIsoDate(d);
}
