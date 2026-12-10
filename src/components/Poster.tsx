import { useState } from 'react';

interface Props {
  src?: string;
  title: string;
  className?: string;
  eager?: boolean;
}

/** An image that falls back to the title, so a missing poster is still a title. */
export function Poster({ src, title, className = '', eager }: Props) {
  const [failed, setFailed] = useState<string>();
  const usable = src && failed !== src;
  return (
    <span className={`art ${className}`}>
      {usable ? (
        <img
          src={src}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable={false}
          // Fades in when it arrives; one that was already here shows at once.
          ref={(img) => {
            if (img?.complete) img.dataset.loaded = '';
          }}
          onLoad={(e) => {
            e.currentTarget.dataset.loaded = '';
          }}
          onError={() => setFailed(src)}
        />
      ) : (
        <span className="art-fallback" aria-hidden>
          {title}
        </span>
      )}
    </span>
  );
}
