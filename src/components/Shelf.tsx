import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useKeptState } from '../hooks/useKeptState';
import { useI18n } from '../i18n/useI18n';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';

interface Props {
  title: string;
  hint?: string;
  href?: string;
  children: ReactNode;
  /** Width of the cards: posters or 16:9 stills. */
  size?: 'poster' | 'wide';
  /** Scrolls the child with `data-current` into view on first render. */
  startAtCurrent?: boolean;
}

/** A row that scrolls sideways, so any number of titles fits without wrapping. */
export function Shelf({ title, hint, href, children, size = 'poster', startAtCurrent }: Props) {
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
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, startAtCurrent]);

  useEffect(measure);

  const page = (direction: 1 | -1) => {
    const el = ref.current;
    el?.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' });
  };

  return (
    <section className="shelf">
      <header className="section-head">
        <div>
          <h2>{title}</h2>
          {hint ? <p>{hint}</p> : null}
        </div>
        {href ? (
          <Link to={href} viewTransition className="text-link">
            {t('seeAll')}
          </Link>
        ) : null}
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
        {edges.start && edges.end ? null : (
          <>
            <button
              type="button"
              className="shelf-arrow start"
              aria-label={t('scrollBack')}
              disabled={edges.start}
              onClick={() => page(-1)}
            >
              <ChevronLeftIcon />
            </button>
            <button
              type="button"
              className="shelf-arrow end"
              aria-label={t('scrollForward')}
              disabled={edges.end}
              onClick={() => page(1)}
            >
              <ChevronRightIcon />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
