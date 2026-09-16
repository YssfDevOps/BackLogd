import { useEffect, useMemo, useState } from 'react';
import { artUrlCandidates, isPortraitGameArtUrl } from '../domain/covers';
import type { MediaType, ProviderMetadata } from '../domain/types';

interface Props {
  metadata: Pick<ProviderMetadata, 'coverUrl' | 'posterUrl' | 'backdropUrl' | 'storeLinks'>;
  mediaType?: MediaType;
  className?: string;
}

/** Poster/cover that walks Steam capsules, then falls back to a cropped screenshot. */
export function CoverArt({ metadata, mediaType, className }: Props) {
  const urls = useMemo(() => artUrlCandidates(metadata), [metadata]);
  const signature = urls.join('\0');
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [signature]);

  const src = urls[index];
  const shot = mediaType === 'game' && Boolean(src) && !isPortraitGameArtUrl(src);

  if (!src) return null;

  return (
    <img
      className={['cover-art', shot ? 'cover-art-shot' : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
      src={src}
      alt=""
      draggable={false}
      decoding="async"
      onError={() => setIndex((n) => n + 1)}
    />
  );
}
