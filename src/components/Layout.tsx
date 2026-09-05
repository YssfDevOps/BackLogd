import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAutoRefresh, useUnseenUpdateCount } from '../hooks/useRefresh';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useSettings } from '../context/SettingsContext';
import { CommandPalette } from './CommandPalette';
import { LogoMark } from './LogoMark';
import {
  CalendarIcon,
  ChartIcon,
  CloseIcon,
  DiceIcon,
  FilmIcon,
  GameIcon,
  GearIcon,
  HomeIcon,
  JournalIcon,
  MenuIcon,
  PlusIcon,
  TagIcon,
  TvIcon,
} from './icons';

interface NavItem {
  to: string;
  label: string;
  Icon: ComponentType;
  end?: boolean;
  badge?: number;
}

const PRIMARY: NavItem[] = [
  { to: '/', label: 'Home', Icon: HomeIcon, end: true },
  { to: '/tv', label: 'TV Shows', Icon: TvIcon },
  { to: '/movies', label: 'Movies', Icon: FilmIcon },
  { to: '/games', label: 'Games', Icon: GameIcon },
  { to: '/upcoming', label: 'Upcoming', Icon: CalendarIcon },
  { to: '/activity', label: 'Diary', Icon: JournalIcon },
];

const SECONDARY: NavItem[] = [
  { to: '/add', label: 'Search / Add', Icon: PlusIcon },
  { to: '/collections', label: 'Shelves', Icon: TagIcon },
  { to: '/stats', label: 'Statistics', Icon: ChartIcon },
  { to: '/surprise', label: 'Surprise me', Icon: DiceIcon },
  { to: '/settings', label: 'Settings', Icon: GearIcon },
];

function Links({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <>
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          onClick={onNavigate}
        >
          <span className="icon" aria-hidden>
            <item.Icon />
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
  const location = useLocation();
  const { settings, updateSettings } = useSettings();
  const [navOpen, setNavOpen] = useState(false);
  const primary = PRIMARY.map((item) => (item.to === '/' ? { ...item, badge: unseen } : item));
  const theme = settings.theme === 'light' ? 'light' : 'dark';

  useEffect(() => {
    setNavOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!navOpen) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navOpen]);

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <button
          type="button"
          className="menu-toggle"
          aria-label={navOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={navOpen}
          aria-controls="primary-nav"
          onClick={() => setNavOpen((open) => !open)}
        >
          {navOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
        <div className="brand compact">
          <LogoMark size={28} />
          <div className="name">BackLogd</div>
        </div>
      </header>
      {navOpen ? (
        <button
          type="button"
          className="nav-backdrop"
          aria-label="Close menu"
          onClick={() => setNavOpen(false)}
        />
      ) : null}
      <nav id="primary-nav" className={`sidebar ${navOpen ? 'open' : ''}`} aria-label="Primary">
        <div className="brand">
          <LogoMark size={36} />
          <div>
            <div className="name">BackLogd</div>
            <div className="tag">Watch · Play · Track</div>
          </div>
        </div>
        <Links items={primary} onNavigate={() => setNavOpen(false)} />
        <div className="nav-section">Library</div>
        <Links items={SECONDARY} onNavigate={() => setNavOpen(false)} />
        <div className="sidebar-footer">
          <div className="theme-toggle" role="group" aria-label="Color theme">
            <button
              type="button"
              className={theme === 'dark' ? 'active' : ''}
              aria-pressed={theme === 'dark'}
              onClick={() => void updateSettings({ theme: 'dark' })}
            >
              Dark
            </button>
            <button
              type="button"
              className={theme === 'light' ? 'active' : ''}
              aria-pressed={theme === 'light'}
              onClick={() => void updateSettings({ theme: 'light' })}
            >
              Light
            </button>
          </div>
          <p>
            Press <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>K</kbd> to jump anywhere.
          </p>
        </div>
      </nav>
      <CommandPalette />
      <main className="content">
        {!online && (
          <div className="offline-banner" role="status">
            You're offline — your library still works. Search and metadata refresh need a
            connection.
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
