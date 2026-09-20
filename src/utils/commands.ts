import { MEDIA_LABELS } from '../domain/media';
import type { LibraryItem, MediaType } from '../domain/types';

export interface PaletteCommand {
  id: string;
  label: string;
  hint?: string;
  to: string;
}

/** Filters commands by a case-insensitive substring match on label or hint. */
export function filterCommands(commands: PaletteCommand[], query: string): PaletteCommand[] {
  const q = query.trim().toLowerCase();
  if (!q) return commands;
  return commands.filter(
    (c) => c.label.toLowerCase().includes(q) || (c.hint?.toLowerCase().includes(q) ?? false),
  );
}

const TYPE_PATH: Record<MediaType, string> = {
  tv: '/tv',
  movie: '/movies',
  game: '/games',
};

/** Library page URL that opens the given item's detail panel. */
export function libraryItemPath(item: Pick<LibraryItem, 'mediaType' | 'localId'>): string {
  return `${TYPE_PATH[item.mediaType]}?open=${encodeURIComponent(item.localId)}`;
}

/** Jump-to-title commands for items already in the local library. */
export function commandsForLibraryItems(
  items: LibraryItem[],
  typeLabels: Record<MediaType, string> = MEDIA_LABELS,
): PaletteCommand[] {
  return items.map((item) => {
    const original =
      item.metadata.originalTitle && item.metadata.originalTitle !== item.metadata.title
        ? item.metadata.originalTitle
        : undefined;
    const typeLabel = typeLabels[item.mediaType] ?? MEDIA_LABELS[item.mediaType];
    return {
      id: `item-${item.localId}`,
      label: item.metadata.title,
      hint: original ? `${typeLabel} · ${original}` : typeLabel,
      to: libraryItemPath(item),
    };
  });
}
