import { describe, expect, it } from 'vitest';
import { addDaysIso, isFutureDate, isStale, releaseYear } from './time';

describe('time utils', () => {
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
