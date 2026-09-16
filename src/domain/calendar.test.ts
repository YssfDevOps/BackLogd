import { describe, expect, it } from 'vitest';
import { monthGrid, weekGrid } from './calendar';
import { buildLibraryItem } from './media';
import type { UpcomingEntry } from './calendar';

function entry(date: string): UpcomingEntry {
  return {
    key: date,
    date,
    label: 'Release',
    item: buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Film', genres: [], releaseState: 'upcoming', releaseDate: date },
    }),
  };
}

describe('calendar grids', () => {
  it('builds a Monday-first month that includes the 1st', () => {
    const cells = monthGrid(2026, 8, [entry('2026-09-16')]);
    expect(cells.length % 7).toBe(0);
    const mid = cells.find((c) => c.iso === '2026-09-16');
    expect(mid?.inMonth).toBe(true);
    expect(mid?.entries).toHaveLength(1);
  });

  it('builds a 7-day week starting Monday', () => {
    const week = weekGrid('2026-09-16', [entry('2026-09-16')]);
    expect(week).toHaveLength(7);
    expect(week[0].iso).toBe('2026-09-14');
    expect(week[2].entries).toHaveLength(1);
  });
});
