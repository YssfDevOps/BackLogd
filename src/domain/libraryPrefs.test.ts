import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_LIBRARY_PREFS, loadLibraryPrefs, saveLibraryPrefs } from './libraryPrefs';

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
});
