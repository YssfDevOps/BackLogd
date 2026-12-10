import { useLocation, useNavigate } from 'react-router-dom';
import { useI18n } from '../i18n/useI18n';
import { ChevronLeftIcon } from './icons';

/** The main places are where you go back to, so they have no way back themselves. */
const PLACES = ['/', '/tv', '/movies', '/calendar', '/collections'];

/** Returns to the page you came from, as you left it. */
export function BackButton() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  if (PLACES.includes(pathname.replace(/(.)\/$/, '$1'))) return null;

  const back = () => {
    // Opened straight from a link there is nothing behind: go up instead of out.
    if (window.history.state?.idx > 0) void navigate(-1);
    else {
      const parent = pathname.startsWith('/collections/') ? '/collections' : '/';
      void navigate(parent, { replace: true, viewTransition: true });
    }
  };
  return (
    <button type="button" className="back" aria-label={t('back')} onClick={back}>
      <ChevronLeftIcon />
      <span>{t('back')}</span>
    </button>
  );
}
