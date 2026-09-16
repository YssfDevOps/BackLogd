import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { EpisodeInfo } from '../providers/types';

const POP_W = 240;
const POP_H = 210;
const POP_H_COMPACT = 88;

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
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState({ top: 0, left: 0 });
  const closeTimer = useRef<number | undefined>(undefined);
  const compact = unreleased || !ep.stillUrl;
  const popH = compact ? POP_H_COMPACT : POP_H;
  const popW = compact ? 200 : POP_W;

  const show = () => {
    window.clearTimeout(closeTimer.current);
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const pad = 12;
    let left = r.left + r.width / 2 - popW / 2;
    left = Math.min(Math.max(pad, left), window.innerWidth - popW - pad);
    const above = r.top >= popH + 16;
    const unclamped = above ? r.top - popH - 8 : r.bottom + 8;
    const top = Math.min(Math.max(pad, unclamped), window.innerHeight - popH - pad);
    setBox({ top, left });
    setOpen(true);
  };

  const hide = () => {
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 80);
  };

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const pop: ReactNode = open
    ? createPortal(
        <div
          className={`episode-pop episode-pop-fixed ${compact ? 'compact' : ''}`}
          role="tooltip"
          style={{ top: box.top, left: box.left, width: popW }}
          onMouseEnter={show}
          onMouseLeave={hide}
        >
          {ep.stillUrl && !unreleased ? (
            <div className="episode-still" style={{ backgroundImage: `url(${ep.stillUrl})` }} />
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
      onMouseEnter={show}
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
