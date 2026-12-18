import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_LIBRARY_PREFS,
  libraryTabOf,
  loadLibraryPrefs,
  saveLibraryPrefs,
} from './libraryPrefs';
import { buildLibraryItem } from './media';
import type { MediaType, ProviderMetadata } from './types';

const movie = (metadata: Partial<ProviderMetadata>, mediaType: MediaType = 'movie') => ({
  ...buildLibraryItem({
    mediaType,
    metadata: { title: 'T', genres: [], releaseState: 'released', ...metadata },
  }),
  trackingState: 'planned' as const,
});

describe('libraryPrefs', () => {
  beforeEach(() => localStorage.clear());

  it('keeps shows and movies apart', () => {
    saveLibraryPrefs('tv', { sort: 'title', status: 'up-to-date' });
    expect(loadLibraryPrefs('tv')).toEqual({ sort: 'title', status: 'up-to-date' });
    expect(loadLibraryPrefs('movie')).toEqual(DEFAULT_LIBRARY_PREFS);
  });

  it('ignores values written by older versions', () => {
    localStorage.setItem('backlogd-library-prefs-tv', '{"sort":"hours","layout":"list"}');
    expect(loadLibraryPrefs('tv')).toEqual(DEFAULT_LIBRARY_PREFS);
    localStorage.setItem('backlogd-library-prefs-tv', 'nope');
    expect(loadLibraryPrefs('tv')).toEqual(DEFAULT_LIBRARY_PREFS);
  });

  it('lists what is announced and not out yet apart from the watchlist', () => {
    expect(libraryTabOf(movie({ releaseState: 'upcoming' }))).toBe('coming');
    expect(libraryTabOf(movie({ releaseDate: '2099-05-01', releaseState: 'upcoming' }))).toBe(
      'coming',
    );
    expect(libraryTabOf(movie({ releaseDate: '2001-05-01', releaseState: 'released' }))).toBe(
      'planned',
    );
  });

  it('remembers the coming soon tab', () => {
    saveLibraryPrefs('movie', { sort: 'added', status: 'coming' });
    expect(loadLibraryPrefs('movie').status).toBe('coming');
  });
});
