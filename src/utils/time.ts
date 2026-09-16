/** Formats a number of seconds as HH:MM:SS (or MM:SS when under an hour). */
export function formatPosition(totalSeconds: number | undefined): string {
  if (totalSeconds === undefined || Number.isNaN(totalSeconds) || totalSeconds < 0) {
    return '--:--';
  }
  const s = Math.floor(totalSeconds % 60);
  const m = Math.floor((totalSeconds / 60) % 60);
  const h = Math.floor(totalSeconds / 3600);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** Parses an HH:MM:SS / MM:SS / SS string into seconds. Returns undefined if invalid. */
export function parsePosition(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return undefined;
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

/** Human-friendly hours label, e.g. "~27 h". */
export function formatHours(seconds: number | undefined): string | undefined {
  if (seconds === undefined || seconds <= 0) return undefined;
  const hours = Math.round(seconds / 3600);
  return `~${hours} h`;
}

/** Returns true when a timestamp is older than the given TTL in hours. */
export function isStale(isoTimestamp: string | undefined, ttlHours: number): boolean {
  if (!isoTimestamp) return true;
  const then = new Date(isoTimestamp).getTime();
  if (Number.isNaN(then)) return true;
  return Date.now() - then > ttlHours * 3600 * 1000;
}

/** Parse YYYY-MM-DD as a local calendar day so the shown date does not shift by timezone. */
function parseDisplayDate(iso: string): Date | undefined {
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (dateOnly) {
    return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
  }
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return '—';
  const d = parseDisplayDate(iso);
  if (!d) return iso;
  const locale =
    typeof document !== 'undefined' && document.documentElement.lang
      ? document.documentElement.lang
      : undefined;
  return d.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function releaseYear(iso: string | undefined): string {
  if (!iso) return '';
  const match = /^(\d{4})/.exec(iso);
  return match ? match[1] : '';
}

/** Movies and upcoming titles show month + day; year-only strings stay as the year. */
export function formatReleaseLabel(
  iso: string | undefined,
  mode: 'year' | 'full' = 'full',
): string {
  if (!iso) return '';
  if (/^\d{4}$/.test(iso.trim())) return iso.trim();
  if (mode === 'year') return releaseYear(iso);
  return formatDate(iso) === '—' ? releaseYear(iso) : formatDate(iso);
}

/** Local calendar day as YYYY-MM-DD (not UTC, so evening in the US does not skip ahead). */
export function todayIsoDate(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Compact month + day for episode chips, e.g. "Sep 3". */
export function formatShortDate(iso: string | undefined): string {
  if (!iso) return '';
  const d = parseDisplayDate(iso);
  if (!d) return iso;
  const locale =
    typeof document !== 'undefined' && document.documentElement.lang
      ? document.documentElement.lang
      : undefined;
  return d.toLocaleDateString(locale, { month: 'short', day: 'numeric' });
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
