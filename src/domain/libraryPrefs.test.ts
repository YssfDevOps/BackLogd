import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_LIBRARY_PREFS, loadLibraryPrefs, saveLibraryPrefs } from './libraryPrefs';

describe('libraryPrefs', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('keeps TV and movie sort/layout separate', () => {
    saveLibraryPrefs('tv', { ...DEFAULT_LIBRARY_PREFS, layout: 'list', sort: 'title' });
    saveLibraryPrefs('movie', { ...DEFAULT_LIBRARY_PREFS, layout: 'grid', sort: 'release' });
    expect(loadLibraryPrefs('tv')).toMatchObject({ layout: 'list', sort: 'title' });
    expect(loadLibraryPrefs('movie')).toMatchObject({ layout: 'grid', sort: 'release' });
  });

  it('falls back to the old global layout key only before any per-type prefs exist', () => {
    localStorage.setItem('backlogd-library-layout', 'list');
    expect(loadLibraryPrefs('game').layout).toBe('list');
    saveLibraryPrefs('tv', { ...DEFAULT_LIBRARY_PREFS, layout: 'list' });
    expect(loadLibraryPrefs('movie').layout).toBe('grid');
  });
});
