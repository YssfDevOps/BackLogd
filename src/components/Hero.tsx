import type { ReactNode } from 'react';
import type { ProviderMetadata } from '../domain/types';
import { useParallax } from '../hooks/useMotion';
import { Ambient } from './Ambient';
import { largeImage } from './summary';

interface Props {
  metadata: Pick<ProviderMetadata, 'title' | 'backdropUrl' | 'posterUrl'>;
  /** Above the title: what is new about it. */
  badge?: ReactNode;
  /** Bottom right on a computer, below everything on a phone. */
  aside?: ReactNode;
  children: ReactNode;
}

/** Full-bleed artwork with the title over it. Always dark, so it reads in both themes. */
export function Hero({ metadata, badge, aside, children }: Props) {
  const image = metadata.backdropUrl ?? metadata.posterUrl;
  const ref = useParallax();
  return (
    <>
      <Ambient src={image} />
      <section ref={ref} className={`hero ${image ? '' : 'hero-plain'}`}>
        {image ? (
          <div className="hero-art morph-target">
            <img
              className="on"
              src={largeImage(image)}
              alt=""
              draggable={false}
              fetchPriority="high"
            />
          </div>
        ) : null}
        <div className="hero-copy entering">
          {badge}
          <h1>{metadata.title}</h1>
          {children}
        </div>
        {aside ? <div className="hero-aside">{aside}</div> : null}
      </section>
    </>
  );
}
