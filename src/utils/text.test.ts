import { describe, expect, it } from 'vitest';
import { formatNowEpisodeLine, normalizeWhitespace, truncateAtWord } from './text';

describe('truncateAtWord', () => {
  it('returns short text unchanged', () => {
    expect(truncateAtWord('A short overview.', 280)).toBe('A short overview.');
  });

  it('truncates at a word boundary and appends an ellipsis', () => {
    const text = 'The quick brown fox jumps over the lazy dog again and again and again';
    const out = truncateAtWord(text, 20);
    expect(out.endsWith('…')).toBe(true);
    // The kept text is a whitespace-delimited prefix (i.e. not cut mid-word).
    const body = out.slice(0, -1);
    expect(text.startsWith(body)).toBe(true);
    expect(text.charAt(body.length)).toBe(' ');
  });

  it('falls back to a hard cut when there is no good word boundary', () => {
    const out = truncateAtWord('Supercalifragilisticexpialidocious', 10);
    expect(out).toBe('Supercalif…');
  });
});

describe('normalizeWhitespace', () => {
  it('collapses newlines and repeated spaces', () => {
    expect(normalizeWhitespace('a\n\n  b   c\t d')).toBe('a b c d');
  });
});

describe('formatNowEpisodeLine', () => {
  it('omits the title when it is empty', () => {
    expect(formatNowEpisodeLine('Season 1', 2)).toBe('Season 1 · E2');
  });

  it('keeps a short title in full', () => {
    expect(formatNowEpisodeLine('Season 1', 1, 'Pilot', 42)).toBe('Season 1 · E1 · Pilot');
  });

  it('truncates long TMDB filenames so the now-strip stays one line', () => {
    const line = formatNowEpisodeLine('season_1.0', 2, 'eps1.1_ones-and-zer0es.mpeg', 42);
    expect(line.startsWith('season_1.0 · E2 · ')).toBe(true);
    expect(line.endsWith('…')).toBe(true);
    expect(line.length).toBeLessThanOrEqual(43);
    expect(line.includes('eps1.1_ones-and-zer0es.mpeg')).toBe(false);
  });
});
