import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAllItems } from '../hooks/useLibrary';
import { commandsForLibraryItems, filterCommands, type PaletteCommand } from '../utils/commands';

const COMMANDS: PaletteCommand[] = [
  { id: 'home', label: 'Go to Home', hint: 'dashboard', to: '/' },
  { id: 'tv', label: 'Go to TV Shows', to: '/tv' },
  { id: 'movies', label: 'Go to Movies', to: '/movies' },
  { id: 'games', label: 'Go to Games', to: '/games' },
  { id: 'want', label: 'Go to Want to buy', hint: 'games shopping list', to: '/games?shelf=want' },
  { id: 'upcoming', label: 'Go to Upcoming', hint: 'release dates', to: '/upcoming' },
  {
    id: 'waiting',
    label: 'Go to Waiting',
    hint: 'TV shows waiting on a season',
    to: '/tv?shelf=waiting',
  },
  { id: 'glance', label: 'Go to Glance', hint: 'PWA widget', to: '/glance' },
  { id: 'collections', label: 'Go to Shelves', hint: 'tags and streaming', to: '/collections' },
  { id: 'add', label: 'Add / Search a title', hint: 'new', to: '/add' },
  { id: 'stats', label: 'Go to Statistics', hint: 'insights', to: '/stats' },
  { id: 'settings', label: 'Go to Settings', hint: 'keys, backup', to: '/settings' },
];

/** Global command palette opened with Cmd/Ctrl+K for quick navigation. */
export function CommandPalette() {
  const navigate = useNavigate();
  const items = useAllItems();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => {
    const nav = filterCommands(COMMANDS, query);
    // Only mix in library titles once the user starts typing, so the empty
    // palette stays a short jump list instead of the whole library.
    if (!query.trim()) return nav;
    const library = filterCommands(commandsForLibraryItems(items ?? []), query);
    return [...nav, ...library].slice(0, 20);
  }, [query, items]);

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
      const id = window.setTimeout(() => inputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [query]);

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

  return (
    <div
      className="palette-overlay"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
    >
      <div className="palette" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="palette-input"
          placeholder="Jump to…  (type to filter)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Command search"
        />
        <div className="palette-list">
          {results.length === 0 ? (
            <div className="palette-empty">No matches</div>
          ) : (
            results.map((c, i) => (
              <button
                key={c.id}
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
        <div className="palette-footer">↑↓ navigate · ↵ open · Esc close · ⌘/Ctrl K</div>
      </div>
    </div>
  );
}
