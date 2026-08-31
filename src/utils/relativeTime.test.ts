import { describe, expect, it } from 'vitest';
import { formatRelative } from './relativeTime';

describe('formatRelative', () => {
  const now = new Date('2026-08-31T12:00:00Z');

  it('describes recent past times', () => {
    expect(formatRelative(new Date(now.getTime() - 20_000).toISOString(), now)).toBe('just now');
    expect(formatRelative(new Date(now.getTime() - 5 * 60_000).toISOString(), now)).toBe('5m ago');
    expect(formatRelative(new Date(now.getTime() - 3 * 3600_000).toISOString(), now)).toBe(
      '3h ago',
    );
    expect(formatRelative(new Date(now.getTime() - 2 * 86400_000).toISOString(), now)).toBe(
      '2d ago',
    );
  });

  it('describes upcoming dates', () => {
    expect(formatRelative(new Date(now.getTime() + 2 * 3600_000).toISOString(), now)).toBe('today');
    expect(formatRelative(new Date(now.getTime() + 30 * 3600_000).toISOString(), now)).toBe(
      'tomorrow',
    );
    expect(formatRelative(new Date(now.getTime() + 3 * 86400_000).toISOString(), now)).toBe(
      'in 3d',
    );
  });

  it('returns empty for missing or invalid values', () => {
    expect(formatRelative(undefined, now)).toBe('');
    expect(formatRelative('not-a-date', now)).toBe('');
  });
});
