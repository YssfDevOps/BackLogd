import { useRef } from 'react';
import { useSlidingPill } from '../hooks/useMotion';

interface Props<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** A few mutually exclusive choices, all visible. */
export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  const ref = useRef<HTMLDivElement>(null);
  useSlidingPill(ref, value);
  return (
    <div ref={ref} className="segmented pills" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
