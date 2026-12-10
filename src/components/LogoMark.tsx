/**
 * Two screens stacked into a B. The app draws the bare mark, in the colour of
 * the text around it; `public/favicon.svg` is the same mark on its black tile.
 */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="104 92 328 328" aria-hidden>
      <defs>
        <linearGradient id="logo-dusk" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff9f0a" />
          <stop offset="0.5" stopColor="#ff375f" />
          <stop offset="1" stopColor="#bf5af2" />
        </linearGradient>
      </defs>
      <path
        fill="currentColor"
        d="M140 104H302A70 70 0 0 1 302 244H140A20 20 0 0 1 120 224V124A20 20 0 0 1 140 104Z"
      />
      <path
        fill="url(#logo-dusk)"
        d="M140 266H332A71 71 0 0 1 332 408H140A20 20 0 0 1 120 388V286A20 20 0 0 1 140 266Z"
      />
    </svg>
  );
}
