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
