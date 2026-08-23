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

export function formatDate(iso: string | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function releaseYear(iso: string | undefined): string {
  if (!iso) return '';
  const match = /^(\d{4})/.exec(iso);
  return match ? match[1] : '';
}
