import { describe, expect, it } from 'vitest';
import {
  EPISODE_PAGE_SIZE,
  episodePageCount,
  episodePageForNumber,
  episodePageRange,
  placeEpisodePop,
  pointNearRect,
  sliceEpisodePage,
} from './episodes';

describe('episode paging', () => {
  it('keeps a Lost-sized season on one page', () => {
    expect(episodePageCount(24)).toBe(1);
    expect(sliceEpisodePage([1, 2, 3], 0)).toEqual([1, 2, 3]);
  });

  it('splits a 132-episode dump into pages of 24', () => {
    expect(episodePageCount(132)).toBe(6);
    expect(episodePageForNumber(1)).toBe(0);
    expect(episodePageForNumber(24)).toBe(0);
    expect(episodePageForNumber(25)).toBe(1);
    expect(episodePageForNumber(132)).toBe(5);
    expect(episodePageRange(5, 132)).toEqual({ start: 121, end: 132 });
  });

  it('uses the default page size', () => {
    expect(EPISODE_PAGE_SIZE).toBe(24);
  });
});

describe('episode peek placement', () => {
  const chip = { top: 400, left: 200, width: 62, height: 56 };

  it('sits above a mid-screen chip and never covers it when the still is tall', () => {
    const box = placeEpisodePop(chip, 240, 248, 1280, 800);
    expect(box.top + 248).toBeLessThanOrEqual(chip.top);
    expect(box.top).toBe(400 - 248 - 12);
  });

  it('flips below when there is no room above', () => {
    const tight = { top: 40, left: 200, width: 62, height: 56 };
    const box = placeEpisodePop(tight, 240, 248, 1280, 800);
    expect(box.top).toBe(40 + 56 + 12);
    expect(box.top).toBeGreaterThanOrEqual(tight.top + tight.height);
  });

  it('treats the gap between chip and pop as still hovered', () => {
    expect(pointNearRect(231, 390, chip, 12)).toBe(true);
    expect(pointNearRect(10, 10, chip, 12)).toBe(false);
  });
});
