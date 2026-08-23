/**
 * Truncates text at a word boundary near `max` characters, appending an
 * ellipsis. Returns the original text when it is already short enough.
 */
export function truncateAtWord(text: string, max: number): string {
  const normalized = text.trim();
  if (normalized.length <= max) return normalized;
  const slice = normalized.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}…`;
}

/** Collapses runs of whitespace/newlines into single spaces for tidy display. */
export function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
