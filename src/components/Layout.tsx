import { useEffect, useRef, useState, type ComponentType } from 'react';
import {
  Link,
  NavLink,
  Outlet,
  ScrollRestoration,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { useAutoRefresh } from '../hooks/useRefresh';
import { useSlidingPill, useTilt } from '../hooks/useMotion';
import { useAutoSync, useSyncLink } from '../hooks/useSync';
import { useToday } from '../hooks/useToday';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';
import { ToastProvider } from '../context/ToastContext';
import { BackButton } from './BackButton';
import { LogoMark } from './LogoMark';
import {
  CalendarIcon,
  ChartIcon,
  FilmIcon,
  GearIcon,
  HomeIcon,
  LayersIcon,
  SearchIcon,
  TvIcon,
} from './icons';

interface NavItem {
  to: string;
  label: MessageKey;
  Icon: ComponentType;
}

/** The same five places at the top on a computer and at the bottom on a phone. */
const PLACES: NavItem[] = [
  { to: '/', label: 'navHome', Icon: HomeIcon },
  { to: '/tv', label: 'navTv', Icon: TvIcon },
  { to: '/movies', label: 'navMovies', Icon: FilmIcon },
  { to: '/calendar', label: 'navCalendar', Icon: CalendarIcon },
  { to: '/collections', label: 'navCollections', Icon: LayersIcon },
];

const TOOLS: NavItem[] = [
  { to: '/search', label: 'navSearch', Icon: SearchIcon },
  { to: '/stats', label: 'navStats', Icon: ChartIcon },
  { to: '/settings', label: 'navSettings', Icon: GearIcon },
];

export function Layout() {
  const today = useToday();
  useAutoRefresh(today);
  useAutoSync();
  const syncProblem = useSyncLink()?.problem;
  const online = useOnlineStatus();
  const { t } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const placesRef = useRef<HTMLElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [reading, setReading] = useState(false);

  useTilt();
  useSlidingPill(placesRef, pathname);
  useSlidingPill(toolsRef, pathname);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      // Going down a page means reading it; any way up brings the full bar back.
      if (Math.abs(y - last) > 6) setReading(y > last && y > 120);
      last = y;
    };
    setReading(false);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(input|textarea|select)$/i.test((e.target as HTMLElement)?.tagName ?? '');
      const shortcut = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      if (!shortcut && (typing || e.key !== '/')) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      void navigate('/search', { viewTransition: true });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  return (
    <ToastProvider>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(e) => {
          e.preventDefault();
          mainRef.current?.focus();
        }}
      >
        {t('skipToContent')}
      </a>
      <header className={`topbar ${scrolled ? 'scrolled' : ''} ${reading ? 'reading' : ''}`}>
        <div className="topbar-start">
          <BackButton />
          <Link to="/" viewTransition className="brand" aria-label="BackLogd">
            <LogoMark />
            <span>BackLogd</span>
          </Link>
        </div>
        <nav ref={placesRef} className="places pills" aria-label={t('navMain')}>
          {PLACES.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} viewTransition end={to === '/'}>
              <Icon />
              <span>{t(label)}</span>
            </NavLink>
          ))}
        </nav>
        <div ref={toolsRef} className="tools pills">
          {TOOLS.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} viewTransition aria-label={t(label)} title={t(label)}>
              <Icon />
              {to === '/settings' && syncProblem ? (
                <span className="tool-alert" role="img" aria-label={t('syncStopped')} />
              ) : null}
            </NavLink>
          ))}
        </div>
      </header>
      <main id="main-content" ref={mainRef} tabIndex={-1}>
        {online ? null : (
          <p className="offline" role="status">
            {t('offline')}
          </p>
        )}
        {/* A new day starts the page again: everything on it depends on the date. */}
        <Outlet key={today} />
      </main>
      <ScrollRestoration />
    </ToastProvider>
  );
}
