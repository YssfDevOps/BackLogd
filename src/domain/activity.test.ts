import { describe, expect, it } from 'vitest';
import { activityHeatmap, appendActivity, buildDiary, groupDiaryByMonth } from './activity';
import { buildLibraryItem } from './media';

describe('diary helpers', () => {
  it('appends a log entry without mutating the original array', () => {
    const item = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Dune', genres: [], releaseState: 'released' },
    });
    const next = appendActivity(item, 'completed', '2026-08-01T00:00:00Z');
    expect(next[next.length - 1]).toEqual({ at: '2026-08-01T00:00:00Z', kind: 'completed' });
    expect(item.activityLog).toHaveLength(1);
    expect(item.activityLog?.[0].kind).toBe('added');
  });

  it('uses activityLog when present and synthesizes from timestamps otherwise', () => {
    const logged = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'A', genres: [], releaseState: 'released' },
    });
    logged.activityLog = [
      { at: '2026-08-01T00:00:00Z', kind: 'added' },
      { at: '2026-08-02T00:00:00Z', kind: 'completed' },
    ];
    const legacy = buildLibraryItem({
      mediaType: 'tv',
      metadata: { title: 'B', genres: [], releaseState: 'released' },
    });
    legacy.activityLog = undefined;
    legacy.addedAt = '2026-07-01T00:00:00Z';
    legacy.completedAt = '2026-07-10T00:00:00Z';
    const diary = buildDiary([logged, legacy]);
    expect(diary.map((e) => e.kind)).toEqual(['completed', 'added', 'completed', 'added']);
    const months = groupDiaryByMonth(diary);
    expect(months[0].month).toBe('2026-08');
  });

  it('backfills a completion date that never made it into activityLog', () => {
    const game = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'Hades', genres: [], releaseState: 'released' },
    });
    game.completedAt = '2026-08-20T00:00:00Z';
    const diary = buildDiary([game]);
    expect(diary.some((e) => e.kind === 'completed' && e.at === '2026-08-20T00:00:00Z')).toBe(true);
  });

  it('does not invent a Started entry when start and finish share a timestamp', () => {
    const game = buildLibraryItem({
      mediaType: 'game',
      metadata: { title: 'Celeste', genres: [], releaseState: 'released' },
    });
    const done = '2026-08-31T19:00:00Z';
    game.startedAt = done;
    game.completedAt = done;
    game.activityLog = [
      { at: game.addedAt, kind: 'added' },
      { at: done, kind: 'completed' },
    ];
    expect(buildDiary([game]).map((e) => e.kind)).toEqual(
      expect.arrayContaining(['added', 'completed']),
    );
    expect(buildDiary([game]).some((e) => e.kind === 'started')).toBe(false);
  });

  it('counts completed and rewatch days on the heatmap', () => {
    const item = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'A', genres: [], releaseState: 'released' },
    });
    item.activityLog = [{ at: '2026-08-31T12:00:00Z', kind: 'completed' }];
    const heat = activityHeatmap([item], new Date('2026-08-31T12:00:00Z'), 2);
    expect(heat.some((d) => d.date === '2026-08-31' && d.count === 1)).toBe(true);
  });
});
