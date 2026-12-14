import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useKeptState } from '../hooks/useKeptState';
import { useI18n } from '../i18n/useI18n';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';

interface Props {
  title: string;
  hint?: string;
  children: ReactNode;
  /** Width of the cards: posters or 16:9 stills. */
  size?: 'poster' | 'wide';
  /** Scrolls the child with `data-current` into view on first render. */
  startAtCurrent?: boolean;
}

/** A row that scrolls sideways, so any number of titles fits without wrapping. */
export function Shelf({ title, hint, children, size = 'poster', startAtCurrent }: Props) {
  const { t } = useI18n();
  const ref = useRef<HTMLUListElement>(null);
  const [offset, setOffset] = useKeptState<number | undefined>(`shelf-${title}`, undefined);
  const firstOffset = useRef(offset);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const start = el.scrollLeft <= 4;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    setEdges((old) => (old.start === start && old.end === end ? old : { start, end }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (firstOffset.current !== undefined) {
      el.scrollLeft = firstOffset.current;
    } else if (startAtCurrent) {
      const current = el.querySelector<HTMLElement>('[data-current]');
      if (current) el.scrollLeft = Math.max(0, current.offsetLeft - el.clientWidth / 3);
    }
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // Titles arrive, leave and change size (a new episode, an image) without the row
    // itself changing size: watch the cards too, so the arrows always know.
    const resized = new ResizeObserver(measure);
    const watch = () => {
      resized.disconnect();
      resized.observe(el);
      for (const child of el.children) resized.observe(child);
      measure();
    };
    watch();
    const changed = new MutationObserver(watch);
    changed.observe(el, { childList: true });
    return () => {
      resized.disconnect();
      changed.disconnect();
    };
  }, [measure, startAtCurrent]);

  useEffect(measure);

  /** One screen of whole cards at a time, so none is left half seen. */
  const page = (direction: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const first = el.firstElementChild as HTMLElement | null;
    const step = first ? first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || '0') : 0;
    const inner = el.clientWidth - parseFloat(getComputedStyle(el).paddingLeft) * 2;
    const cards = step ? Math.max(1, Math.floor((inner + 1) / step)) : 0;
    const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollBy({
      left: direction * (cards ? cards * step : el.clientWidth * 0.85),
      behavior: smooth ? 'smooth' : 'auto',
    });
  };
  const scrolls = !(edges.start && edges.end);

  return (
    <section className="shelf">
      <header className="section-head">
        <div>
          <h2>{title}</h2>
          {hint ? <p>{hint}</p> : null}
        </div>
        {/* Always there, so the row does not move when it learns it can scroll. */}
        <div className={`shelf-arrows ${scrolls ? '' : 'idle'}`} aria-hidden={!scrolls}>
          <button
            type="button"
            className="shelf-arrow"
            aria-label={t('scrollBack')}
            disabled={edges.start}
            onClick={() => page(-1)}
          >
            <ChevronLeftIcon />
          </button>
          <button
            type="button"
            className="shelf-arrow"
            aria-label={t('scrollForward')}
            disabled={edges.end}
            onClick={() => page(1)}
          >
            <ChevronRightIcon />
          </button>
        </div>
      </header>
      <div className="shelf-frame">
        <ul
          className={`shelf-track shelf-${size}`}
          ref={ref}
          onScroll={measure}
          onScrollEnd={(e) => setOffset(e.currentTarget.scrollLeft)}
        >
          {children}
        </ul>
      </div>
    </section>
  );
}
