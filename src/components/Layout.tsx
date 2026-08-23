import { NavLink, Outlet } from 'react-router-dom';
import { useAutoRefresh, useUnseenUpdateCount } from '../hooks/useRefresh';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { CommandPalette } from './CommandPalette';

interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
  badge?: number;
}

const PRIMARY: NavItem[] = [
  { to: '/', label: 'Home', icon: '⌂', end: true },
  { to: '/tv', label: 'TV Shows', icon: '📺' },
  { to: '/movies', label: 'Movies', icon: '🎬' },
  { to: '/games', label: 'Games', icon: '🎮' },
  { to: '/upcoming', label: 'Upcoming', icon: '📅' },
];

const SECONDARY: NavItem[] = [
  { to: '/add', label: 'Search / Add', icon: '＋' },
  { to: '/stats', label: 'Statistics', icon: '📊' },
  { to: '/surprise', label: 'Surprise me', icon: '🎲' },
  { to: '/settings', label: 'Settings', icon: '⚙' },
];

function Links({ items }: { items: NavItem[] }) {
  return (
    <>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        >
          <span className="icon" aria-hidden>
            {item.icon}
          </span>
          {item.label}
          {item.badge ? (
            <span className="nav-badge" aria-label={`${item.badge} new updates`}>
              {item.badge}
            </span>
          ) : null}
        </NavLink>
      ))}
    </>
  );
}

export function Layout() {
  useAutoRefresh();
  const unseen = useUnseenUpdateCount();
  const online = useOnlineStatus();
  const primary = PRIMARY.map((item) => (item.to === '/' ? { ...item, badge: unseen } : item));
  return (
    <div className="app-shell">
      <nav className="sidebar" aria-label="Primary">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          <div>
            <div className="name">BackLogd</div>
            <div className="tag">Watch · Play · Track</div>
          </div>
        </div>
        <Links items={primary} />
        <div className="nav-section">Library</div>
        <Links items={SECONDARY} />
        <div className="sidebar-footer">
          Press <kbd>⌘/Ctrl</kbd> + <kbd>K</kbd> to jump anywhere.
          <br />
          Local-first · Your data stays on this device.
        </div>
      </nav>
      <CommandPalette />
      <main className="content">
        {!online && (
          <div className="offline-banner" role="status">
            ⚠ You're offline — your library still works. Search and metadata refresh need a
            connection.
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
