import { describe, expect, it } from 'vitest';
import {
  commandsForLibraryItems,
  filterCommands,
  libraryItemPath,
  type PaletteCommand,
} from './commands';
import { buildLibraryItem } from '../domain/media';

const commands: PaletteCommand[] = [
  { id: 'home', label: 'Go to Home', hint: 'dashboard', to: '/' },
  { id: 'movies', label: 'Go to Movies', to: '/movies' },
  {
    id: 'waiting',
    label: 'Go to Waiting',
    hint: 'TV shows waiting on a season',
    to: '/tv?shelf=waiting',
  },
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
    const out = filterCommands(commands, 'season');
    expect(out.map((c) => c.id)).toEqual(['waiting']);
  });

  it('returns nothing when there is no match', () => {
    expect(filterCommands(commands, 'zzz')).toHaveLength(0);
  });
});

describe('libraryItemPath', () => {
  it('opens the matching library route with an open query', () => {
    expect(libraryItemPath({ mediaType: 'tv', localId: 'abc 1' })).toBe('/tv?open=abc%201');
    expect(libraryItemPath({ mediaType: 'movie', localId: 'm1' })).toBe('/movies?open=m1');
    expect(libraryItemPath({ mediaType: 'game', localId: 'g1' })).toBe('/games?open=g1');
  });
});

describe('commandsForLibraryItems', () => {
  it('builds jump commands with original-title hints', () => {
    const item = buildLibraryItem({
      mediaType: 'tv',
      metadata: {
        title: 'Jujutsu Kaisen',
        originalTitle: '呪術廻戦',
        genres: ['Animation'],
        releaseState: 'released',
      },
    });
    const [cmd] = commandsForLibraryItems([item]);
    expect(cmd.label).toBe('Jujutsu Kaisen');
    expect(cmd.hint).toBe('TV Shows · 呪術廻戦');
    expect(cmd.to).toBe(`/tv?open=${item.localId}`);
    expect(filterCommands([cmd], '呪術').map((c) => c.id)).toEqual([cmd.id]);
  });

  it('accepts localized type labels', () => {
    const item = buildLibraryItem({
      mediaType: 'movie',
      metadata: { title: 'Dune', genres: [], releaseState: 'released' },
    });
    const [cmd] = commandsForLibraryItems([item], {
      tv: 'Series',
      movie: 'Películas',
      game: 'Juegos',
    });
    expect(cmd.hint).toBe('Películas');
  });
});
