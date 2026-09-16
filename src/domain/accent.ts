import type { AccentId } from './types';

export const ACCENT_OPTIONS: { id: AccentId; label: string }[] = [
  { id: 'sky', label: 'Sky' },
  { id: 'teal', label: 'Teal' },
  { id: 'indigo', label: 'Indigo' },
  { id: 'violet', label: 'Violet' },
  { id: 'cyan', label: 'Cyan' },
];

export function resolveAccent(id: AccentId | undefined): AccentId {
  return ACCENT_OPTIONS.some((o) => o.id === id) ? (id as AccentId) : 'sky';
}
