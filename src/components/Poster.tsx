import { useState, useSyncExternalStore } from 'react';

interface Props {
  src?: string;
  title: string;
  className?: string;
  eager?: boolean;
  /** How wide it is shown, in CSS pixels, when the class alone does not tell. */
  width?: number;
}

const TMDB = /^(https:\/\/image\.tmdb\.org\/t\/p\/)w\d+(\/.+)$/;
/** The sizes TMDB serves for each kind of image. */
const POSTER_SIZES = [92, 154, 185, 342, 500];
const STILL_SIZES = [300, 780, 1280];

/**
 * Every TMDB size of the image, with how wide it is shown, so the browser downloads the
 * smallest one that is still sharp on this screen.
 */
function responsive(src: string, className: string, width?: number) {
  const match = TMDB.exec(src);
  if (!match) return {};
  const still = /\bstill\b/.test(className);
  const sizes = width
    ? `${width}px`
    : /\b(thumb|chip-art)\b/.test(className)
      ? '52px'
      : still
        ? '(max-width: 800px) 300px, 400px'
        : '(max-width: 800px) 112px, 170px';
  const srcSet = (still ? STILL_SIZES : POSTER_SIZES)
    .map((w) => `${match[1]}w${w}${match[2]} ${w}w`)
    .join(', ');
  return { srcSet, sizes };
}

/** Counts the times the connection came back, so images that failed offline try again. */
let returns = 0;
const onReturn = (notify: () => void) => {
  const back = () => {
    returns += 1;
    notify();
  };
  window.addEventListener('online', back);
  return () => window.removeEventListener('online', back);
};

/** An image that falls back to the title, so a missing poster is still a title. */
export function Poster({ src, title, className = '', eager, width }: Props) {
  const [failed, setFailed] = useState<string>();
  const online = useSyncExternalStore(
    onReturn,
    () => returns,
    () => 0,
  );
  const usable = src && failed !== `${online} ${src}`;
  return (
    <span className={`art ${className}`}>
      {usable ? (
        <img
          src={src}
          {...responsive(src, className, width)}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          // Fades in when it arrives; one that was already here shows at once.
          ref={(img) => {
            if (img?.complete && img.naturalWidth) img.dataset.loaded = '';
          }}
          onLoad={(e) => {
            e.currentTarget.dataset.loaded = '';
          }}
          onError={() => setFailed(`${online} ${src}`)}
        />
      ) : (
        <span className="art-fallback" aria-hidden>
          {title}
        </span>
      )}
    </span>
  );
}
