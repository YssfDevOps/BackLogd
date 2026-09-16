import { useEffect, useMemo, useState } from 'react';
import { artUrlCandidates, isPortraitGameArtUrl, previewArtUrls } from '../domain/covers';
import type { MediaType, ProviderMetadata } from '../domain/types';

interface Props {
  metadata: Pick<ProviderMetadata, 'coverUrl' | 'posterUrl' | 'backdropUrl' | 'storeLinks'>;
  mediaType?: MediaType;
  className?: string;
  /** Search rows: show the screenshot immediately, upgrade to a Steam poster if it loads. */
  preview?: boolean;
}

/** Poster/cover that walks Steam capsules, then falls back to a letterboxed screenshot. */
export function CoverArt({ metadata, mediaType, className, preview }: Props) {
  const urls = useMemo(
    () => (preview ? previewArtUrls(metadata) : artUrlCandidates(metadata)),
    [metadata, preview],
  );
  const signature = urls.join('\0');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [signature]);

  const src = urls[index];
  const shot = mediaType === 'game' && Boolean(src) && !isPortraitGameArtUrl(src);

  useEffect(() => {
    if (!preview || !src || !shot) return undefined;
    const portrait = urls.find((url) => isPortraitGameArtUrl(url));
    if (!portrait) return undefined;
    let cancelled = false;
    const probe = new Image();
    probe.referrerPolicy = 'no-referrer';
    probe.onload = () => {
      if (cancelled) return;
      const next = urls.indexOf(portrait);
      if (next >= 0) setIndex(next);
    };
    probe.src = portrait;
    return () => {
      cancelled = true;
    };
  }, [preview, src, shot, urls]);

  if (!src) return null;

  const classes = ['cover-art', shot ? 'cover-art-shot' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {shot ? (
        <img
          className="cover-art cover-art-blur"
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          referrerPolicy="no-referrer"
        />
      ) : null}
      <img
        className={classes}
        src={src}
        alt=""
        draggable={false}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setIndex((n) => n + 1)}
      />
    </>
  );
}
