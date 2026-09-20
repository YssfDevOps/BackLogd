const KEY = 'backlogd-sidebar-collapsed';

/** Desktop/tablet icon-rail preference. Mobile off-canvas always shows labels. */
export function loadSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSidebarCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(KEY, collapsed ? '1' : '0');
  } catch {
    /* ignore quota / private mode */
  }
}
