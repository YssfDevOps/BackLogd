import type { ReactNode } from 'react';

interface Props {
  label: string;
  children: ReactNode;
  hint?: string;
}

/** Shared labeled tile used for playback, runtime, hours, and similar facts. */
export function Metric({ label, children, hint }: Props) {
  return (
    <div className="metric">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{children}</div>
      {hint ? <div className="metric-hint">{hint}</div> : null}
    </div>
  );
}
