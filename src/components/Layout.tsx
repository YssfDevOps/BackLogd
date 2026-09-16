import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAutoRefresh, useUnseenUpdateCount } from '../hooks/useRefresh';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useSettings } from '../context/SettingsContext';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { CommandPalette } from './CommandPalette';
import { LogoMark } from './LogoMark';
import {
  CalendarIcon,
  ChartIcon,
  CloseIcon,
  FilmIcon,
  GameIcon,
  GearIcon,
  GridIcon,
  HomeIcon,
  MenuIcon,
  PlusIcon,
  TagIcon,
  TvIcon,
} from './icons';

interface NavItem {
  to: string;
  labelKey: MessageKey;
  Icon: ComponentType;
  end?: boolean;
  badge?: number;
}

const PRIMARY: NavItem[] = [
  { to: '/', labelKey: 'navHome', Icon: HomeIcon, end: true },
  { to: '/tv', labelKey: 'navTv', Icon: TvIcon },
  { to: '/movies', labelKey: 'navMovies', Icon: FilmIcon },
  { to: '/games', labelKey: 'navGames', Icon: GameIcon },
  { to: '/upcoming', labelKey: 'navUpcoming', Icon: CalendarIcon },
];

const SECONDARY: NavItem[] = [
  { to: '/glance', labelKey: 'navGlance', Icon: GridIcon },
  { to: '/add', labelKey: 'navAdd', Icon: PlusIcon },
  { to: '/collections', labelKey: 'navShelves', Icon: TagIcon },
  { to: '/stats', labelKey: 'navStats', Icon: ChartIcon },
  { to: '/settings', labelKey: 'navSettings', Icon: GearIcon },
];

function Links({
  items,
  onNavigate,
  t,
}: {
  items: NavItem[];
  onNavigate?: () => void;
  t: (key: MessageKey) => string;
}) {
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
          {t(item.labelKey)}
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
  const { t } = useI18n();
  const [navOpen, setNavOpen] = useState(false);
  const primary = PRIMARY.map((item) => (item.to === '/' ? { ...item, badge: unseen } : item));
  const theme = settings.theme === 'light' ? 'light' : 'dark';
  const glance = location.pathname === '/glance';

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
    <div className={`app-shell ${glance ? 'glance-shell' : ''}`}>
      <header className="mobile-topbar">
        <button
          type="button"
          className="menu-toggle"
          aria-label={navOpen ? t('closeMenu') : t('openMenu')}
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
          aria-label={t('closeMenu')}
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
        <Links items={primary} t={t} onNavigate={() => setNavOpen(false)} />
        <div className="nav-section">{t('navMore')}</div>
        <Links items={SECONDARY} t={t} onNavigate={() => setNavOpen(false)} />
        <div className="sidebar-footer">
          <div className="theme-toggle" role="group" aria-label={t('themeGroup')}>
            <button
              type="button"
              className={theme === 'dark' ? 'active' : ''}
              aria-pressed={theme === 'dark'}
              onClick={() => void updateSettings({ theme: 'dark' })}
            >
              {t('themeDark')}
            </button>
            <button
              type="button"
              className={theme === 'light' ? 'active' : ''}
              aria-pressed={theme === 'light'}
              onClick={() => void updateSettings({ theme: 'light' })}
            >
              {t('themeLight')}
            </button>
          </div>
          <p>{t('jumpHint')}</p>
        </div>
      </nav>
      <CommandPalette />
      <main className="content">
        {!online && (
          <div className="offline-banner" role="status">
            {t('offline')}
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
