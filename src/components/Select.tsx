import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  label?: string;
  id?: string;
  className?: string;
  ariaLabel?: string;
}

/** Custom listbox. The menu is portaled so Add-page rows never clip or overlap it. */
export function Select<T extends string>({
  value,
  options,
  onChange,
  label,
  id,
  className,
  ariaLabel,
}: Props<T>) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState({ top: 0, left: 0, width: 0, maxHeight: 240 });
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.value === value)?.label ?? value;

  const place = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pad = 8;
    const estimated = Math.min(280, options.length * 38 + 16);
    const spaceBelow = window.innerHeight - r.bottom - pad;
    const spaceAbove = r.top - pad;
    const inResult = Boolean(el.closest('.result'));
    const openUp =
      (inResult && spaceAbove >= Math.min(estimated, 160)) ||
      (spaceBelow < estimated && spaceAbove > spaceBelow);
    const maxHeight = Math.max(120, openUp ? spaceAbove - 6 : spaceBelow - 6);
    const top = openUp ? r.top - Math.min(estimated, maxHeight) - 6 : r.bottom + 6;
    setBox({
      top,
      left: r.left,
      width: Math.max(r.width, 160),
      maxHeight,
    });
  };

  useEffect(() => {
    if (!open) return undefined;
    place();
    const onDoc = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        const menu = document.getElementById(`${selectId}-menu`);
        if (menu?.contains(e.target as Node)) return;
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onMove = () => place();
    document.addEventListener('pointerdown', onDoc);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
    // place is stable enough for this open session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectId, options.length]);

  return (
    <div className={`select ${className ?? ''} ${open ? 'open' : ''}`} ref={rootRef}>
      {label ? (
        <label className="select-label" htmlFor={selectId}>
          {label}
        </label>
      ) : null}
      <button
        id={selectId}
        ref={triggerRef}
        type="button"
        className={`select-trigger ${open ? 'open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${selectId}-menu` : undefined}
        aria-label={ariaLabel ?? label}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{current}</span>
        <span className="select-caret" aria-hidden>
          ▾
        </span>
      </button>
      {open
        ? createPortal(
            <ul
              id={`${selectId}-menu`}
              className="select-menu select-menu-fixed"
              role="listbox"
              aria-labelledby={selectId}
              style={{
                top: box.top,
                left: box.left,
                width: box.width,
                maxHeight: box.maxHeight,
              }}
            >
              {options.map((option) => (
                <li key={option.value} role="none">
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.value === value}
                    className={`select-option ${option.value === value ? 'selected' : ''}`}
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  >
                    {option.label}
                  </button>
                </li>
              ))}
            </ul>,
            document.body,
          )
        : null}
    </div>
  );
}
