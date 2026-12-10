import { useId } from 'react';

interface Props {
  size?: number;
  className?: string;
}

/**
 * BackLogd mark: a sky-to-blue tile with a light “B”.
 * Unique gradient ids so several copies do not collide and render black.
 */
export function LogoMark({ size = 36, className }: Props) {
  const raw = useId().replace(/:/g, '');
  const tile = `${raw}-tile`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      role="img"
      aria-label="BackLogd"
      className={className ?? 'logo-mark'}
    >
      <defs>
        <linearGradient id={tile} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="120" fill={`url(#${tile})`} />
      <path
        fill="#f8fafc"
        fillRule="evenodd"
        d="M160 112H280C340 112 376 140 376 186C376 217 360 239 332 249C368 258 390 284 390 320C390 370 350 400 286 400H160ZM216 158V231H272C302 231 318 218 318 194C318 170 302 158 272 158ZM216 276V354H280C312 354 330 341 330 315C330 290 312 276 280 276Z"
      />
    </svg>
  );
}
