import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

/**
 * Slides one highlight between choices instead of switching it on and off. The
 * container draws it with ::before, from the measurements left in its style.
 */
export function useSlidingPill(ref: RefObject<HTMLElement | null>, selected: string) {
  useLayoutEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    const place = () => {
      const on = box.querySelector<HTMLElement>('.active, [aria-pressed="true"]');
      box.style.setProperty('--pill-opacity', on ? '1' : '0');
      if (!on) return;
      box.style.setProperty('--pill-x', `${on.offsetLeft}px`);
      box.style.setProperty('--pill-y', `${on.offsetTop}px`);
      box.style.setProperty('--pill-w', `${on.offsetWidth}px`);
      box.style.setProperty('--pill-h', `${on.offsetHeight}px`);
    };
    place();
    // The first placement must not fly in from the corner.
    const frame = requestAnimationFrame(() => box.classList.add('pill-ready'));
    if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(frame);
    const observer = new ResizeObserver(place);
    observer.observe(box);
    for (const child of box.children) observer.observe(child);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [ref, selected]);
}

const TILT_DEGREES = 14;

/** Posters lean towards the pointer and catch the light, like on Apple TV. */
export function useTilt() {
  useEffect(() => {
    if (!window.matchMedia?.('(hover: hover)').matches || prefersReducedMotion()) return undefined;
    let art: HTMLElement | null = null;
    const release = () => {
      art?.classList.remove('tilting');
      art = null;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const card = (e.target as Element).closest?.('.tilt-area');
      const next = card?.querySelector<HTMLElement>('.tilt') ?? null;
      if (next !== art) release();
      if (!next || !card) return;
      art = next;
      // Measured on the card, which stays still while the artwork moves.
      const box = card.getBoundingClientRect();
      const x = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width));
      const y = Math.min(1, Math.max(0, (e.clientY - box.top) / next.offsetHeight));
      next.style.setProperty('--tilt-x', `${(0.5 - y) * TILT_DEGREES}deg`);
      next.style.setProperty('--tilt-y', `${(x - 0.5) * TILT_DEGREES}deg`);
      next.style.setProperty('--light-x', `${x * 100}%`);
      next.style.setProperty('--light-y', `${y * 100}%`);
      next.classList.add('tilting');
    };
    const root = document.documentElement;
    document.addEventListener('pointermove', onMove, { passive: true });
    root.addEventListener('pointerleave', release);
    return () => {
      document.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', release);
      release();
    };
  }, []);
}

const COUNT_MS = 900;

/** Counts up to a number the first time it is shown, and on to its new value after. */
export function useCountUp(target: number): number {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0));
  const from = useRef(value);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setValue(target);
      return undefined;
    }
    const start = performance.now();
    const origin = from.current;
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, (now - start) / COUNT_MS));
      from.current = origin + (target - origin) * (1 - (1 - t) ** 4);
      setValue(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}

/** Leaves how far the page has scrolled in --scroll, for artwork that moves slower. */
export function useParallax() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const el = ref.current;
        if (el && window.scrollY <= el.offsetHeight) {
          el.style.setProperty('--scroll', `${Math.max(0, window.scrollY)}px`);
        }
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  return ref;
}

/** The poster that was opened grows into the artwork of its page. */
export function morphFrom(card: HTMLElement) {
  const art = card.querySelector<HTMLElement>('.title-card-art');
  if (!art || !('startViewTransition' in document)) return;
  art.style.setProperty('view-transition-name', 'artwork');
  // If the page does not change after all (new tab), leave no trace.
  window.setTimeout(() => art.style.removeProperty('view-transition-name'), 600);
}
