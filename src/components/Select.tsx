import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { CheckIcon, ChevronDownIcon } from './icons';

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

/** Custom listbox. The menu is portaled so nothing can clip it. */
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
  const [box, setBox] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.value === value)?.label ?? value;

  const place = () => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 6;
    const below = window.innerHeight - r.bottom - gap * 2;
    const above = r.top - gap * 2;
    const openUp = below < Math.min(320, options.length * 40 + 12) && above > below;
    const width = Math.min(Math.max(r.width, 232), window.innerWidth - 16);
    setBox({
      ...(openUp ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
      left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
      minWidth: width,
      maxHeight: Math.min(360, openUp ? above : below),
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
        <ChevronDownIcon />
      </button>
      {open
        ? createPortal(
            <ul
              id={`${selectId}-menu`}
              className="select-menu"
              role="listbox"
              aria-labelledby={selectId}
              style={box}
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
                    {option.value === value ? <CheckIcon /> : null}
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
