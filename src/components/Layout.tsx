import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAutoRefresh, useUnseenUpdateCount } from '../hooks/useRefresh';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useSettings } from '../context/SettingsContext';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey, MessageVars } from '../i18n/messages';
import { loadSidebarCollapsed, saveSidebarCollapsed } from '../domain/sidebarPrefs';
import { InstallBanner } from './InstallBanner';
import { CommandPalette } from './CommandPalette';
import { LogoMark } from './LogoMark';
import {
  CalendarIcon,
  ChartIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  FilmIcon,
  GameIcon,
  GearIcon,
  HomeIcon,
  MenuIcon,
  MoonIcon,
  PlusIcon,
  SunIcon,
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
  { to: '/add', labelKey: 'navAdd', Icon: PlusIcon },
  { to: '/collections', labelKey: 'navShelves', Icon: TagIcon },
  { to: '/stats', labelKey: 'navStats', Icon: ChartIcon },
  { to: '/settings', labelKey: 'navSettings', Icon: GearIcon },
];

function useNarrowNav() {
  const [narrow, setNarrow] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 860px)').matches
      : false,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(max-width: 860px)');
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return narrow;
}

function Links({
  items,
  onNavigate,
  t,
  collapsed,
}: {
  items: NavItem[];
  onNavigate?: () => void;
  t: (key: MessageKey, vars?: MessageVars) => string;
  collapsed: boolean;
}) {
  return (
    <>
      {items.map((item) => {
        const label = t(item.labelKey);
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            aria-label={collapsed ? label : undefined}
            onClick={onNavigate}
          >
            <span className="icon" aria-hidden>
              <item.Icon />
            </span>
            <span className="nav-label" aria-hidden={collapsed || undefined}>
              {label}
            </span>
            {item.badge ? (
              <span className="nav-badge" aria-label={t('updatesCount', { n: item.badge })}>
                {item.badge}
              </span>
            ) : null}
          </NavLink>
        );
      })}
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
  const [desktopCollapsed, setDesktopCollapsed] = useState(loadSidebarCollapsed);
  const narrowNav = useNarrowNav();
  const primary = PRIMARY.map((item) => (item.to === '/' ? { ...item, badge: unseen } : item));
  const theme = settings.theme === 'light' ? 'light' : 'dark';
  const collapsed = desktopCollapsed && !narrowNav;
  const navInert = narrowNav && !navOpen;
  const collapseLabel = collapsed ? t('expandSidebar') : t('collapseSidebar');

  const toggleCollapsed = () => {
    setDesktopCollapsed((current) => {
      const next = !current;
      saveSidebarCollapsed(next);
      return next;
    });
  };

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

  useEffect(() => {
    if (!navOpen || !narrowNav) return undefined;
    document.getElementById('primary-nav')?.querySelector<HTMLElement>('.nav-link')?.focus();
    return undefined;
  }, [navOpen, narrowNav]);

  return (
    <div className={`app-shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
      >
        {t('skipToContent')}
      </a>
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
      <nav
        id="primary-nav"
        className={`sidebar ${navOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}
        aria-label={t('navPrimary')}
        inert={navInert ? true : undefined}
      >
        <div className="brand-head">
          <div className="brand">
            <LogoMark size={collapsed ? 32 : 36} />
            <div className="brand-copy">
              <div className="name">BackLogd</div>
              <div className="tag">Watch · Play · Track</div>
            </div>
          </div>
          {narrowNav ? null : (
            <button
              type="button"
              className="sidebar-toggle icon-tip"
              aria-label={collapseLabel}
              aria-expanded={!collapsed}
              aria-controls="primary-nav"
              data-tip={collapseLabel}
              onClick={toggleCollapsed}
            >
              {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
            </button>
          )}
        </div>
        <Links items={primary} t={t} collapsed={collapsed} onNavigate={() => setNavOpen(false)} />
        <div className="nav-section" aria-hidden={collapsed || undefined}>
          {t('navMore')}
        </div>
        <Links items={SECONDARY} t={t} collapsed={collapsed} onNavigate={() => setNavOpen(false)} />
        <div className="sidebar-footer">
          <div className="theme-toggle" role="group" aria-label={t('themeGroup')}>
            <button
              type="button"
              className={`${theme === 'dark' ? 'active' : ''} ${collapsed ? 'icon-tip' : ''}`}
              aria-label={collapsed ? t('themeDark') : undefined}
              aria-pressed={theme === 'dark'}
              data-tip={collapsed ? t('themeDark') : undefined}
              onClick={() => void updateSettings({ theme: 'dark' })}
            >
              {collapsed ? <MoonIcon /> : t('themeDark')}
            </button>
            <button
              type="button"
              className={`${theme === 'light' ? 'active' : ''} ${collapsed ? 'icon-tip' : ''}`}
              aria-label={collapsed ? t('themeLight') : undefined}
              aria-pressed={theme === 'light'}
              data-tip={collapsed ? t('themeLight') : undefined}
              onClick={() => void updateSettings({ theme: 'light' })}
            >
              {collapsed ? <SunIcon /> : t('themeLight')}
            </button>
          </div>
          <p className="jump-hint">{t('jumpHint')}</p>
        </div>
      </nav>
      <CommandPalette />
      <main id="main-content" className="content" tabIndex={-1}>
        {!online && (
          <div className="offline-banner" role="status">
            {t('offline')}
          </div>
        )}
        <InstallBanner />
        <Outlet />
      </main>
    </div>
  );
}
