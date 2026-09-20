import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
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

function indexOfValue<T extends string>(options: SelectOption<T>[], value: T): number {
  const idx = options.findIndex((option) => option.value === value);
  return idx < 0 ? 0 : idx;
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
  const [active, setActive] = useState(() => indexOfValue(options, value));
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

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const commit = (next: T) => {
    onChange(next);
    close();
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
    const onMove = () => place();
    document.addEventListener('pointerdown', onDoc);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
    // place is stable enough for this open session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, selectId, options.length]);

  useEffect(() => {
    if (!open) return;
    document
      .getElementById(`${selectId}-opt-${options[active]?.value}`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open, options, selectId]);

  const onTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const last = Math.max(0, options.length - 1);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (!open) {
        setActive(indexOfValue(options, value));
        setOpen(true);
        return;
      }
      if (e.key === 'Home') setActive(0);
      else if (e.key === 'End') setActive(last);
      else if (e.key === 'ArrowDown') setActive((a) => Math.min(last, a + 1));
      else setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) {
        setActive(indexOfValue(options, value));
        setOpen(true);
        return;
      }
      const option = options[active];
      if (option) commit(option.value);
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === 'Tab' && open) {
      setOpen(false);
    }
  };

  const activeId = open && options[active] ? `${selectId}-opt-${options[active].value}` : undefined;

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
        aria-activedescendant={activeId}
        aria-label={ariaLabel ?? label}
        onClick={() => {
          setOpen((v) => {
            if (!v) setActive(indexOfValue(options, value));
            return !v;
          });
        }}
        onKeyDown={onTriggerKeyDown}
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
              {options.map((option, index) => (
                <li key={option.value} role="none">
                  <button
                    id={`${selectId}-opt-${option.value}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={option.value === value}
                    className={`select-option ${option.value === value ? 'selected' : ''} ${index === active ? 'highlighted' : ''}`}
                    onMouseEnter={() => setActive(index)}
                    onClick={() => commit(option.value)}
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
