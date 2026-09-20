import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { EpisodeInfo } from '../providers/types';
import { placeEpisodePop, pointNearRect } from '../domain/episodes';

const POP_W = 240;
const POP_H = 248;
const POP_H_COMPACT = 96;
const PEEK_EVENT = 'backlogd-episode-peek';

interface Props {
  ep: EpisodeInfo;
  current: boolean;
  watched: boolean;
  displayNumber?: number;
  unreleased: boolean;
  shortDate?: string;
  airLabel: string;
  watchLabel: string;
  onSelect: () => void;
  onWatchUpTo: () => void;
}

/** Episode chip whose still/title popover is portaled so it never clips or ducks under the cinema still. */
export function EpisodePeek({
  ep,
  current,
  watched,
  displayNumber,
  unreleased,
  shortDate,
  airLabel,
  watchLabel,
  onSelect,
  onWatchUpTo,
}: Props) {
  const peekId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState({ top: 0, left: 0 });
  const [stillReady, setStillReady] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const pointer = useRef({ x: 0, y: 0 });
  const compact = unreleased || !ep.stillUrl;
  const popH = compact ? POP_H_COMPACT : POP_H;
  const popW = compact ? 200 : POP_W;
  const showStill = Boolean(ep.stillUrl) && !unreleased;

  const placeFrom = (el: HTMLElement, width: number, height: number) => {
    const r = el.getBoundingClientRect();
    setBox(placeEpisodePop(r, width, height, window.innerWidth, window.innerHeight));
  };

  const hideNow = () => {
    window.clearTimeout(closeTimer.current);
    setOpen(false);
  };

  const show = () => {
    window.clearTimeout(closeTimer.current);
    const el = wrapRef.current;
    if (!el) return;
    window.dispatchEvent(new CustomEvent(PEEK_EVENT, { detail: peekId }));
    const measured = popRef.current;
    placeFrom(el, measured?.offsetWidth || popW, measured?.offsetHeight || popH);
    setOpen(true);
  };

  const pointerOverPeek = () => {
    const wrap = wrapRef.current?.getBoundingClientRect();
    const pop = popRef.current?.getBoundingClientRect();
    const { x, y } = pointer.current;
    return pointNearRect(x, y, wrap, 12) || pointNearRect(x, y, pop, 12);
  };

  const hide = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => {
      if (pointerOverPeek()) return;
      hideNow();
    }, 140);
  };

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    const onPeek = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (id !== peekId) hideNow();
    };
    window.addEventListener(PEEK_EVENT, onPeek);
    return () => window.removeEventListener(PEEK_EVENT, onPeek);
  }, [peekId]);

  useEffect(() => {
    if (!open) return undefined;
    const onMove = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const wrap = wrapRef.current;
    const pop = popRef.current;
    if (!wrap) return;
    placeFrom(wrap, pop?.offsetWidth || popW, pop?.offsetHeight || popH);
  }, [open, compact, stillReady, popH, popW]);

  useEffect(() => {
    if (!showStill || !ep.stillUrl) {
      setStillReady(false);
      return undefined;
    }
    const img = new Image();
    img.src = ep.stillUrl;
    if (img.complete) {
      setStillReady(true);
      return undefined;
    }
    const onLoad = () => setStillReady(true);
    img.addEventListener('load', onLoad);
    return () => img.removeEventListener('load', onLoad);
  }, [showStill, ep.stillUrl]);

  const pop: ReactNode = open
    ? createPortal(
        <div
          ref={popRef}
          className={`episode-pop episode-pop-fixed ${compact ? 'compact' : ''}`}
          role="tooltip"
          style={{ top: box.top, left: box.left, width: popW }}
          onMouseEnter={show}
          onMouseLeave={hide}
        >
          {showStill ? (
            <div
              className={`episode-still ${stillReady ? 'ready' : ''}`}
              style={stillReady ? { backgroundImage: `url(${ep.stillUrl})` } : undefined}
            />
          ) : null}
          <div className="episode-pop-copy">
            <strong>{ep.name || `Episode ${ep.episodeNumber}`}</strong>
            <span>{airLabel}</span>
            {!unreleased ? (
              <button
                type="button"
                className="btn sm"
                onClick={(e) => {
                  e.stopPropagation();
                  onWatchUpTo();
                }}
              >
                {watchLabel}
              </button>
            ) : null}
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <div
      ref={wrapRef}
      className="episode-wrap"
      onMouseEnter={(e) => {
        pointer.current = { x: e.clientX, y: e.clientY };
        show();
      }}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) hide();
      }}
    >
      <button
        type="button"
        role="option"
        aria-selected={current}
        className={`episode-cell ${current ? 'current' : ''} ${watched ? 'watched' : ''} ${unreleased ? 'unreleased' : ''}`}
        onClick={onSelect}
        aria-label={`Episode ${displayNumber ?? ep.episodeNumber}${ep.name ? `, ${ep.name}` : ''}, ${airLabel}`}
      >
        <span className="episode-num">{displayNumber ?? ep.episodeNumber}</span>
        {shortDate ? <span className="episode-date">{shortDate}</span> : null}
      </button>
      {pop}
    </div>
  );
}
