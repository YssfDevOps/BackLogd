import type { ReactNode } from 'react';

interface Props {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}

export function SettingRow({ label, hint, children }: Props) {
  return (
    <li className="setting">
      <div>
        <span className="setting-label">{label}</span>
        {hint ? <span className="setting-hint">{hint}</span> : null}
      </div>
      <div className="setting-control">{children}</div>
    </li>
  );
}
