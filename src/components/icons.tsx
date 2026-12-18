/** Stroke-only icons. Every glyph uses the same viewBox and stroke so they render evenly. */

import type { ReactNode } from 'react';

const stroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const STAR_PATH =
  'M12 2.6l2.9 5.9 6.5.95-4.7 4.58 1.1 6.47L12 17.44 6.2 20.5l1.1-6.47L2.6 9.45l6.5-.95z';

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

export function CalendarIcon() {
  return (
    <Icon>
      <rect {...stroke} x="3.5" y="5.5" width="17" height="15" rx="2" />
      <path {...stroke} d="M3.5 10h17M8 3.5v4M16 3.5v4" />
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

export function CheckIcon() {
  return (
    <Icon>
      <path {...stroke} strokeWidth={2.2} d="M5.5 12.5 10 17l8.5-9.5" />
    </Icon>
  );
}

export function ChevronDownIcon() {
  return (
    <Icon>
      <path {...stroke} strokeWidth={2} d="M7 10l5 5 5-5" />
    </Icon>
  );
}

export function EllipsisIcon() {
  return (
    <Icon>
      <path {...stroke} strokeWidth={3.4} d="M5 12h.01M12 12h.01M19 12h.01" />
    </Icon>
  );
}

export function AddIcon() {
  return (
    <Icon>
      <path {...stroke} strokeWidth={2} d="M12 6v12M6 12h12" />
    </Icon>
  );
}

export function PlayIcon() {
  return (
    <Icon>
      <path {...stroke} strokeWidth={2} d="M8 5.5v13l10.5-6.5z" />
    </Icon>
  );
}

/** Solid, unlike the rest: an outline is not a rating. */
export function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="nav-icon">
      <path fill="currentColor" d={STAR_PATH} />
    </svg>
  );
}
