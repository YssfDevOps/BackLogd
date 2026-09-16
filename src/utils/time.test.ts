import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  formatDate,
  formatHours,
  formatPosition,
  formatReleaseLabel,
  formatShortDate,
  isFutureDate,
  isStale,
  parsePosition,
  releaseYear,
  todayIsoDate,
} from './time';

describe('time utils', () => {
  it('formats seconds as MM:SS and HH:MM:SS', () => {
    expect(formatPosition(0)).toBe('0:00');
    expect(formatPosition(65)).toBe('1:05');
    expect(formatPosition(1902)).toBe('31:42');
    expect(formatPosition(3661)).toBe('1:01:01');
    expect(formatPosition(undefined)).toBe('--:--');
  });

  it('parses position strings back into seconds', () => {
    expect(parsePosition('31:42')).toBe(1902);
    expect(parsePosition('1:01:01')).toBe(3661);
    expect(parsePosition('90')).toBe(90);
    expect(parsePosition('')).toBeUndefined();
    expect(parsePosition('abc')).toBeUndefined();
  });

  it('round-trips format and parse', () => {
    for (const s of [0, 59, 60, 1902, 3661, 7325]) {
      expect(parsePosition(formatPosition(s))).toBe(s);
    }
  });

  it('formats hours in a human-friendly way', () => {
    expect(formatHours(3600)).toBe('~1 h');
    expect(formatHours(97200)).toBe('~27 h');
    expect(formatHours(0)).toBeUndefined();
    expect(formatHours(undefined)).toBeUndefined();
  });

  it('detects stale timestamps against a TTL', () => {
    const now = new Date().toISOString();
    const old = new Date(Date.now() - 48 * 3600 * 1000).toISOString();
    expect(isStale(now, 24)).toBe(false);
    expect(isStale(old, 24)).toBe(true);
    expect(isStale(undefined, 24)).toBe(true);
  });

  it('extracts a release year', () => {
    expect(releaseYear('2023-05-01')).toBe('2023');
    expect(releaseYear(undefined)).toBe('');
  });

  it('formats calendar dates without a timezone shift', () => {
    expect(formatDate('2026-09-03')).toMatch(/Sep/);
    expect(formatDate('2026-09-03')).toMatch(/3/);
    expect(formatDate('2026-09-03')).toMatch(/2026/);
  });

  it('shows a full release day for movies and year-only when asked', () => {
    expect(formatReleaseLabel('2026-09-03', 'full')).toBe(formatDate('2026-09-03'));
    expect(formatReleaseLabel('2026-09-03', 'year')).toBe('2026');
    expect(formatReleaseLabel('2024', 'full')).toBe('2024');
    expect(formatReleaseLabel(undefined)).toBe('');
  });

  it('formats a local today stamp and short month-day labels', () => {
    expect(todayIsoDate(new Date(2026, 8, 16))).toBe('2026-09-16');
    expect(formatShortDate('2026-09-03')).toMatch(/Sep/);
    expect(formatShortDate('2026-09-03')).toMatch(/3/);
    expect(formatShortDate(undefined)).toBe('');
  });

  it('treats only dates after today as unreleased', () => {
    expect(isFutureDate('2026-09-17', '2026-09-16')).toBe(true);
    expect(isFutureDate('2026-09-16', '2026-09-16')).toBe(false);
    expect(isFutureDate('2026-09-15', '2026-09-16')).toBe(false);
    expect(isFutureDate(undefined, '2026-09-16')).toBe(false);
    expect(isFutureDate('2026', '2026-09-16')).toBe(false);
  });

  it('adds calendar days without a UTC shift', () => {
    expect(addDaysIso(7, '2026-09-16')).toBe('2026-09-23');
    expect(addDaysIso(1, '2026-12-31')).toBe('2027-01-01');
  });
});
