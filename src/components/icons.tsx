/** Inline nav and UI icons. Stroke inherits `currentColor`. */

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path {...stroke} d="M4.5 11.2 12 4.8l7.5 6.4" />
      <path {...stroke} d="M6.4 10.2V19a1.2 1.2 0 0 0 1.2 1.2h8.8A1.2 1.2 0 0 0 17.6 19v-8.8" />
      <path fill="currentColor" stroke="none" d="M10.2 14.1v4.2l4.2-2.1-4.2-2.1Z" />
    </svg>
  );
}

export function TvIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <rect {...stroke} x="3.5" y="5.5" width="17" height="12" rx="2" />
      <path {...stroke} d="M8 20.5h8M12 17.5v3" />
    </svg>
  );
}

export function FilmIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <rect {...stroke} x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path {...stroke} d="M8 4.5v15M16 4.5v15M3.5 9.5H8M3.5 14.5H8M16 9.5h4.5M16 14.5h4.5" />
    </svg>
  );
}

export function GameIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path
        {...stroke}
        d="M7.2 8.5h9.6A3.7 3.7 0 0 1 20.5 12.8l-.8 3.2a2.6 2.6 0 0 1-3.3 1.8l-1.6-.5a3 3 0 0 0-1.6 0l-1.6.5a2.6 2.6 0 0 1-3.3-1.8l-.8-3.2A3.7 3.7 0 0 1 7.2 8.5Z"
      />
      <path {...stroke} d="M8.6 13.2h2.4M9.8 12v2.4" />
      <path fill="currentColor" stroke="none" d="M15.1 12.3a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z" />
      <path fill="currentColor" stroke="none" d="M16.8 13.7a.9.9 0 1 1 0 1.8.9.9 0 0 1 0-1.8Z" />
    </svg>
  );
}

export function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <rect {...stroke} x="3.5" y="5.5" width="17" height="15" rx="2" />
      <path {...stroke} d="M3.5 10h17M8 3.5v4M16 3.5v4" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <circle {...stroke} cx="12" cy="12" r="8.2" />
      <path {...stroke} d="M12 8.5v7M8.5 12h7" />
    </svg>
  );
}

export function ChartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path {...stroke} d="M4.5 19.5h15" />
      <path {...stroke} d="M7 19.5V11.5M12 19.5V7.5M17 19.5v-5" />
    </svg>
  );
}

export function DiceIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <rect {...stroke} x="4.2" y="4.2" width="15.6" height="15.6" rx="3" />
      <circle fill="currentColor" stroke="none" cx="9" cy="9" r="1.15" />
      <circle fill="currentColor" stroke="none" cx="15" cy="9" r="1.15" />
      <circle fill="currentColor" stroke="none" cx="12" cy="12" r="1.15" />
      <circle fill="currentColor" stroke="none" cx="9" cy="15" r="1.15" />
      <circle fill="currentColor" stroke="none" cx="15" cy="15" r="1.15" />
    </svg>
  );
}

export function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <circle {...stroke} cx="12" cy="12" r="3" />
      <path
        {...stroke}
        d="M19.4 13.5a7.6 7.6 0 0 0 .06-1.5 7.6 7.6 0 0 0-.06-1.5l1.7-1.3-1.6-2.8-2 .8a7.4 7.4 0 0 0-2.6-1.5l-.3-2.2h-3.2l-.3 2.2a7.4 7.4 0 0 0-2.6 1.5l-2-.8-1.6 2.8 1.7 1.3a7.6 7.6 0 0 0-.06 1.5 7.6 7.6 0 0 0 .06 1.5L3.3 16l1.6 2.8 2-.8a7.4 7.4 0 0 0 2.6 1.5l.3 2.2h3.2l.3-2.2a7.4 7.4 0 0 0 2.6-1.5l2 .8 1.6-2.8-1.7-1.3Z"
      />
    </svg>
  );
}

export function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path {...stroke} d="M4.5 7h15M4.5 12h15M4.5 17h15" />
    </svg>
  );
}

export function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path {...stroke} d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
    </svg>
  );
}

export function QueueIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path {...stroke} d="M5 7h14M5 12h14M5 17h9" />
      <path fill="currentColor" stroke="none" d="M16.2 15.1v5.2l4.4-2.6-4.4-2.6Z" />
    </svg>
  );
}

export function GridIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <rect {...stroke} x="4" y="4" width="7" height="7" rx="1.2" />
      <rect {...stroke} x="13" y="4" width="7" height="7" rx="1.2" />
      <rect {...stroke} x="4" y="13" width="7" height="7" rx="1.2" />
      <rect {...stroke} x="13" y="13" width="7" height="7" rx="1.2" />
    </svg>
  );
}

export function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path {...stroke} d="M9 7h11M9 12h11M9 17h11" />
      <circle {...stroke} cx="5" cy="7" r="1.2" />
      <circle {...stroke} cx="5" cy="12" r="1.2" />
      <circle {...stroke} cx="5" cy="17" r="1.2" />
    </svg>
  );
}

export function JournalIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <rect {...stroke} x="5" y="3.5" width="14" height="17" rx="2" />
      <path {...stroke} d="M9 3.5v17M12.5 8h4M12.5 12h4" />
    </svg>
  );
}

export function TagIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path
        {...stroke}
        d="M4.5 12.5 12.2 4.8A2 2 0 0 1 13.6 4.2H19a1 1 0 0 1 1 1v5.4a2 2 0 0 1-.6 1.4L11.5 19.5a1.5 1.5 0 0 1-2.1 0L4.5 14.6a1.5 1.5 0 0 1 0-2.1Z"
      />
      <circle fill="currentColor" stroke="none" cx="16" cy="8" r="1.15" />
    </svg>
  );
}
