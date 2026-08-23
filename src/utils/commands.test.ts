import { describe, expect, it } from 'vitest';
import { filterCommands, type PaletteCommand } from './commands';

const commands: PaletteCommand[] = [
  { id: 'home', label: 'Go to Home', hint: 'dashboard', to: '/' },
  { id: 'movies', label: 'Go to Movies', to: '/movies' },
  { id: 'surprise', label: 'Surprise me', hint: 'random backlog pick', to: '/surprise' },
];

describe('filterCommands', () => {
  it('returns all commands for an empty query', () => {
    expect(filterCommands(commands, '   ')).toHaveLength(3);
  });

  it('matches on label (case-insensitive)', () => {
    const out = filterCommands(commands, 'movies');
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe('movies');
  });

  it('matches on hint text', () => {
    const out = filterCommands(commands, 'random');
    expect(out.map((c) => c.id)).toEqual(['surprise']);
  });

  it('returns nothing when there is no match', () => {
    expect(filterCommands(commands, 'zzz')).toHaveLength(0);
  });
});
