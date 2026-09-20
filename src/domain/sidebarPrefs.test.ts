import { afterEach, describe, expect, it } from 'vitest';
import { loadSidebarCollapsed, saveSidebarCollapsed } from './sidebarPrefs';

describe('sidebarPrefs', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('defaults to expanded', () => {
    expect(loadSidebarCollapsed()).toBe(false);
  });

  it('remembers the collapsed icon rail', () => {
    saveSidebarCollapsed(true);
    expect(loadSidebarCollapsed()).toBe(true);
    saveSidebarCollapsed(false);
    expect(loadSidebarCollapsed()).toBe(false);
  });
});
