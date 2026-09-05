interface Props {
  size?: number;
  className?: string;
}

/** BackLogd mark — a stacked “B” on a cool slate tile. */
export function LogoMark({ size = 36, className }: Props) {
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
        <linearGradient id="bl-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#38bdf8" />
          <stop offset="1" stop-color="#2563eb" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="120" fill="#0b1220" />
      <path
        fill="url(#bl-mark)"
        d="M148 112h112c78 0 128 42 128 108 0 44-26 76-70 90l86 90H278l-72-78h-18v78H148V112zm48 48v92h70c36 0 58-18 58-46s-22-46-58-46H196z"
      />
    </svg>
  );
}
