import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { ProviderMetadata } from '../domain/types';

interface Props {
  metadata: Pick<ProviderMetadata, 'title' | 'backdropUrl' | 'posterUrl'>;
  /** Makes the title a link (Home). */
  href?: string;
  children: ReactNode;
}

/** Old libraries stored a smaller backdrop; TMDB serves every size from one path. */
function large(url: string): string {
  return url.replace(/(image\.tmdb\.org\/t\/p\/)w\d+/, '$1w1280');
}

/** Full-bleed artwork with the title over it. Always dark, so it reads in both themes. */
export function Hero({ metadata, href, children }: Props) {
  const image = metadata.backdropUrl ?? metadata.posterUrl;
  return (
    <section className={`hero ${image ? '' : 'hero-plain'}`}>
      {image ? <img className="hero-image" src={large(image)} alt="" draggable={false} /> : null}
      <div className="hero-copy">
        <h1>{href ? <Link to={href}>{metadata.title}</Link> : metadata.title}</h1>
        {children}
      </div>
    </section>
  );
}
