import { useEffect, useMemo, useState } from 'react';
import { artUrlCandidates, isPortraitGameArtUrl, previewArtUrls } from '../domain/covers';
import type { MediaType, ProviderMetadata } from '../domain/types';

interface Props {
  metadata: Pick<ProviderMetadata, 'coverUrl' | 'posterUrl' | 'backdropUrl' | 'storeLinks'>;
  mediaType?: MediaType;
  className?: string;
  /** Search rows: show the screenshot immediately (16:9 still), skip portrait probes. */
  preview?: boolean;
}

/** Poster/cover that walks Steam capsules, then a cropped cinematic still. */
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

  if (!src) return null;

  const classes = ['cover-art', shot ? 'cover-art-shot' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <img
      className={classes}
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setIndex((n) => n + 1)}
    />
  );
}
