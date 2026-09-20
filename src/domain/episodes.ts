/** How many episode chips fit on one title-card page without scrolling. */
export const EPISODE_PAGE_SIZE = 24;

export function episodePageCount(total: number, size = EPISODE_PAGE_SIZE): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / size));
}

export function sliceEpisodePage<T>(items: T[], page: number, size = EPISODE_PAGE_SIZE): T[] {
  const start = Math.max(0, page) * size;
  return items.slice(start, start + size);
}

/** 0-based page that contains a 1-based display episode number. */
export function episodePageForNumber(displayNumber: number, size = EPISODE_PAGE_SIZE): number {
  return Math.max(0, Math.floor((Math.max(1, displayNumber) - 1) / size));
}

export function episodePageRange(
  page: number,
  total: number,
  size = EPISODE_PAGE_SIZE,
): { start: number; end: number } {
  const start = page * size + 1;
  const end = Math.min(total, (page + 1) * size);
  return { start, end };
}

/** Place an episode peek so it never covers the originating chip (still or compact). */
export function placeEpisodePop(
  chip: { top: number; left: number; width: number; height: number },
  popW: number,
  popH: number,
  viewW: number,
  viewH: number,
  pad = 12,
  gap = 12,
): { top: number; left: number } {
  const chipRight = chip.left + chip.width;
  const chipBottom = chip.top + chip.height;
  let left = chip.left + chip.width / 2 - popW / 2;
  left = Math.min(Math.max(pad, left), Math.max(pad, viewW - popW - pad));

  const above = chip.top - popH - gap;
  const below = chipBottom + gap;
  let top: number;
  if (above >= pad) top = above;
  else if (below + popH <= viewH - pad) top = below;
  else if (chip.top >= viewH - chipBottom) top = Math.max(pad, above);
  else top = below;

  const intersects =
    left < chipRight && left + popW > chip.left && top < chipBottom && top + popH > chip.top;
  if (intersects) {
    top = above >= 0 ? above : below;
  }
  return { top, left };
}

export function pointNearRect(
  x: number,
  y: number,
  rect: { top: number; left: number; width: number; height: number } | undefined,
  slop = 10,
): boolean {
  if (!rect) return false;
  return (
    x >= rect.left - slop &&
    x <= rect.left + rect.width + slop &&
    y >= rect.top - slop &&
    y <= rect.top + rect.height + slop
  );
}
