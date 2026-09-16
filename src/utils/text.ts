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

/**
 * One-line Progress headline. Truncates the episode title so the combined
 * season · E# · title string stays on one row beside Next / Catch up.
 */
export function formatNowEpisodeLine(
  seasonLabel: string,
  episode: number,
  title?: string,
  max = 42,
): string {
  const head = `${seasonLabel} · E${episode}`;
  const name = title?.trim();
  if (!name) return truncateAtWord(head, max);
  const full = `${head} · ${name}`;
  if (full.length <= max) return full;
  const titleBudget = Math.max(8, max - head.length - 3);
  return `${head} · ${truncateAtWord(name, titleBudget)}`;
}
