/** Stroke-only icons. Every glyph uses the same viewBox and stroke so they render evenly. */

import type { ReactNode } from 'react';

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      {children}
    </svg>
  );
}

export function HomeIcon() {
  return (
    <Icon>
      <path {...stroke} d="M4.6 11.2 12 4.8l7.4 6.4" />
      <path {...stroke} d="M7 10.4V18.4A1.1 1.1 0 0 0 8.1 19.5h7.8A1.1 1.1 0 0 0 17 18.4v-8" />
    </Icon>
  );
}

export function TvIcon() {
  return (
    <Icon>
      <rect {...stroke} x="3.5" y="5.5" width="17" height="12" rx="2" />
      <path {...stroke} d="M8 20.5h8M12 17.5v3" />
    </Icon>
  );
}

export function FilmIcon() {
  return (
    <Icon>
      <rect {...stroke} x="4" y="5" width="16" height="14" rx="2" />
      <path {...stroke} d="M8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4" />
    </Icon>
  );
}

export function GameIcon() {
  return (
    <Icon>
      <rect {...stroke} x="3.4" y="8" width="17.2" height="8.4" rx="4.2" />
      <path {...stroke} d="M8 10.6v3.2M6.4 12.2h3.2" />
      <path {...stroke} d="M15.2 11.2h.01M17.1 13.3h.01" />
    </Icon>
  );
}

export function CalendarIcon() {
  return (
    <Icon>
      <rect {...stroke} x="3.5" y="5.5" width="17" height="15" rx="2" />
      <path {...stroke} d="M3.5 10h17M8 3.5v4M16 3.5v4" />
    </Icon>
  );
}

export function PlusIcon() {
  return (
    <Icon>
      <circle {...stroke} cx="12" cy="12" r="8" />
      <path {...stroke} d="M12 8.6v6.8M8.6 12h6.8" />
    </Icon>
  );
}

export function ChartIcon() {
  return (
    <Icon>
      <path {...stroke} d="M4.5 19.2h15" />
      <path {...stroke} d="M7.2 19.2V12M12 19.2V7.6M16.8 19.2v-4.4" />
    </Icon>
  );
}

export function GearIcon() {
  return (
    <Icon>
      <path {...stroke} d="M5 8.5h8M15 8.5h4" />
      <path {...stroke} d="M5 15.5h4M11 15.5h8" />
      <circle {...stroke} cx="14.2" cy="8.5" r="1.7" />
      <circle {...stroke} cx="9.8" cy="15.5" r="1.7" />
    </Icon>
  );
}

export function MenuIcon() {
  return (
    <Icon>
      <path {...stroke} d="M5 7h14M5 12h14M5 17h14" />
    </Icon>
  );
}

export function CloseIcon() {
  return (
    <Icon>
      <path {...stroke} d="M7 7l10 10M17 7 7 17" />
    </Icon>
  );
}

export function GridIcon() {
  return (
    <Icon>
      <rect {...stroke} x="4.2" y="4.2" width="6.4" height="6.4" rx="1.2" />
      <rect {...stroke} x="13.4" y="4.2" width="6.4" height="6.4" rx="1.2" />
      <rect {...stroke} x="4.2" y="13.4" width="6.4" height="6.4" rx="1.2" />
      <rect {...stroke} x="13.4" y="13.4" width="6.4" height="6.4" rx="1.2" />
    </Icon>
  );
}

export function ListIcon() {
  return (
    <Icon>
      <path {...stroke} d="M9 7h10.5M9 12h10.5M9 17h10.5" />
      <circle {...stroke} cx="5.2" cy="7" r="1" />
      <circle {...stroke} cx="5.2" cy="12" r="1" />
      <circle {...stroke} cx="5.2" cy="17" r="1" />
    </Icon>
  );
}

export function SearchIcon() {
  return (
    <Icon>
      <circle {...stroke} cx="11" cy="11" r="6.2" />
      <path {...stroke} d="M15.6 15.6 19.2 19.2" />
    </Icon>
  );
}

export function LayersIcon() {
  return (
    <Icon>
      <path {...stroke} d="M12 4.6 4.8 8.4 12 12.2l7.2-3.8Z" />
      <path {...stroke} d="M4.8 12.4 12 16.2l7.2-3.8" />
      <path {...stroke} d="M4.8 16.2 12 20l7.2-3.8" />
    </Icon>
  );
}

export function TagIcon() {
  return (
    <Icon>
      <path
        {...stroke}
        d="M4.8 12.4 12.2 5A1.8 1.8 0 0 1 13.5 4.5H18.4A1.1 1.1 0 0 1 19.5 5.6v4.9A1.8 1.8 0 0 1 19 11.8l-7.4 7.4a1.4 1.4 0 0 1-2 0L4.8 14.4a1.4 1.4 0 0 1 0-2Z"
      />
      <circle {...stroke} cx="16" cy="8.2" r="0.15" />
    </Icon>
  );
}

export function ChevronLeftIcon() {
  return (
    <Icon>
      <path {...stroke} d="M14.5 6.5 9 12l5.5 5.5" />
    </Icon>
  );
}

export function ChevronRightIcon() {
  return (
    <Icon>
      <path {...stroke} d="M9.5 6.5 15 12l-5.5 5.5" />
    </Icon>
  );
}

export function MoonIcon() {
  return (
    <Icon>
      <path
        {...stroke}
        d="M16.4 13.8A6.3 6.3 0 0 1 10.2 7.2 6.5 6.5 0 1 0 17.2 16a6.2 6.2 0 0 1-.8-2.2Z"
      />
    </Icon>
  );
}

export function SunIcon() {
  return (
    <Icon>
      <circle {...stroke} cx="12" cy="12" r="3.5" />
      <path
        {...stroke}
        d="M12 5V3.4M12 20.6V19M5 12H3.4M20.6 12H19M7.1 7.1 5.9 5.9M18.1 18.1l-1.2-1.2M7.1 16.9 5.9 18.1M18.1 5.9l-1.2 1.2"
      />
    </Icon>
  );
}
