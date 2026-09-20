import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAllItems } from '../hooks/useLibrary';
import { commandsForLibraryItems, filterCommands, type PaletteCommand } from '../utils/commands';
import { useI18n } from '../i18n/useI18n';
import type { MessageKey } from '../i18n/messages';

function paletteCommands(
  t: (key: MessageKey, vars?: Record<string, string | number>) => string,
): PaletteCommand[] {
  return [
    { id: 'home', label: t('goTo', { page: t('navHome') }), hint: t('cmdHintDashboard'), to: '/' },
    { id: 'tv', label: t('goTo', { page: t('navTv') }), to: '/tv' },
    { id: 'movies', label: t('goTo', { page: t('navMovies') }), to: '/movies' },
    { id: 'games', label: t('goTo', { page: t('navGames') }), to: '/games' },
    {
      id: 'want',
      label: t('goTo', { page: t('wantToBuy') }),
      hint: t('cmdHintShopping'),
      to: '/games?shelf=want',
    },
    {
      id: 'upcoming',
      label: t('goTo', { page: t('navUpcoming') }),
      hint: t('cmdHintDates'),
      to: '/upcoming',
    },
    {
      id: 'waiting',
      label: t('goTo', { page: t('waiting') }),
      hint: t('cmdHintWaiting'),
      to: '/tv?shelf=waiting',
    },
    {
      id: 'collections',
      label: t('goTo', { page: t('navShelves') }),
      hint: t('cmdHintTags'),
      to: '/collections',
    },
    { id: 'add', label: t('cmdAdd'), hint: t('cmdHintNew'), to: '/add' },
    {
      id: 'stats',
      label: t('goTo', { page: t('navStats') }),
      hint: t('cmdHintInsights'),
      to: '/stats',
    },
    {
      id: 'settings',
      label: t('goTo', { page: t('navSettings') }),
      hint: t('cmdHintKeys'),
      to: '/settings',
    },
  ];
}

/** Global command palette opened with Cmd/Ctrl+K for quick navigation. */
export function CommandPalette() {
  const navigate = useNavigate();
  const items = useAllItems();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const navCommands = useMemo(() => paletteCommands(t), [t]);

  const results = useMemo(() => {
    const nav = filterCommands(navCommands, query);
    // Only mix in library titles once the user starts typing, so the empty
    // palette stays a short jump list instead of the whole library.
    if (!query.trim()) return nav;
    const library = filterCommands(
      commandsForLibraryItems(items ?? [], {
        tv: t('navTv'),
        movie: t('navMovies'),
        game: t('navGames'),
      }),
      query,
    );
    return [...nav, ...library].slice(0, 20);
  }, [query, items, navCommands, t]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
      document.body.classList.add('modal-open');
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => {
        window.clearTimeout(id);
        document.body.classList.remove('modal-open');
      };
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const root = overlayRef.current;
      if (!root) return;
      const focusable = [
        ...root.querySelectorAll<HTMLElement>('input, button:not([disabled])'),
      ].filter((el) => !el.hasAttribute('disabled'));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results.length]);

  useEffect(() => {
    if (!open) return;
    document.getElementById(`palette-item-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open]);

  if (!open) return null;

  const run = (cmd?: PaletteCommand) => {
    if (!cmd) return;
    setOpen(false);
    navigate(cmd.to);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(results.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      run(results[active]);
    }
  };

  const activeId = results[active] ? `palette-item-${active}` : undefined;

  return (
    <div
      ref={overlayRef}
      className="palette-overlay"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label={t('paletteLabel')}
    >
      <div className="palette" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette-input"
          placeholder={t('paletteSearch')}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label={t('paletteSearch')}
          aria-activedescendant={activeId}
          aria-controls="palette-results"
        />
        <div id="palette-results" className="palette-list" role="listbox">
          {results.length === 0 ? (
            <div className="palette-empty">{t('paletteEmpty')}</div>
          ) : (
            results.map((c, i) => (
              <button
                key={c.id}
                id={`palette-item-${i}`}
                type="button"
                role="option"
                aria-selected={i === active}
                className={`palette-item ${i === active ? 'active' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => run(c)}
              >
                <span>{c.label}</span>
                {c.hint && <span className="palette-hint">{c.hint}</span>}
              </button>
            ))
          )}
        </div>
        <div className="palette-footer">{t('paletteFooter')}</div>
      </div>
    </div>
  );
}
