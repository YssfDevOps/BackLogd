import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CheckIcon } from './icons';

export interface MenuOption {
  key: string;
  label: string;
  hint?: string;
  selected?: boolean;
  danger?: boolean;
  /** Draws a separator above. */
  separated?: boolean;
  onSelect: () => void;
}

interface Props {
  label: string;
  className?: string;
  children: ReactNode;
  options: MenuOption[];
  align?: 'start' | 'end';
}

/** A button that opens a short list of actions. */
export function Menu({ label, className = '', children, options, align = 'start' }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selectable = options.some((o) => o.selected !== undefined);

  useEffect(() => {
    if (!open) return undefined;
    const items = listRef.current?.querySelectorAll<HTMLElement>('button');
    const selected = listRef.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    (selected ?? items?.[0])?.focus({ preventScroll: true });
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.stopPropagation();
      close();
      return;
    }
    if (e.key === 'Tab') {
      setOpen(false);
      return;
    }
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const target =
      e.key === 'ArrowDown'
        ? (index + 1) % items.length
        : e.key === 'ArrowUp'
          ? (index - 1 + items.length) % items.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? items.length - 1
              : -1;
    if (target < 0) return;
    e.preventDefault();
    items[target]?.focus();
  };

  return (
    <div className="menu" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        className={className}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {children}
      </button>
      {open ? (
        <div className={`menu-list menu-${align}`} role="menu" aria-label={label} ref={listRef}>
          {options.map((option) => (
            <button
              key={option.key}
              type="button"
              tabIndex={-1}
              role={selectable ? 'menuitemradio' : 'menuitem'}
              aria-checked={selectable ? Boolean(option.selected) : undefined}
              className={`menu-item ${option.danger ? 'danger' : ''} ${option.separated ? 'separated' : ''}`}
              onClick={() => {
                close();
                option.onSelect();
              }}
            >
              <span>
                <span className="menu-label">{option.label}</span>
                {option.hint ? <span className="menu-hint">{option.hint}</span> : null}
              </span>
              {option.selected ? <CheckIcon /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
