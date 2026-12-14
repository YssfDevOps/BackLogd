import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Poster } from './Poster';

const tmdb = 'https://image.tmdb.org/t/p/w342/abc.jpg';

describe('Poster', () => {
  it('offers every TMDB size, so the screen picks the smallest sharp one', () => {
    const { container } = render(<Poster src={tmdb} title="Dune" className="poster" />);
    const img = container.querySelector('img')!;
    expect(img.getAttribute('srcset')).toContain('https://image.tmdb.org/t/p/w185/abc.jpg 185w');
    expect(img.getAttribute('sizes')).toBe('(max-width: 800px) 112px, 170px');
  });

  it('uses backdrop sizes for stills and a small size for thumbnails', () => {
    const still = render(<Poster src={tmdb} title="Dune" className="still" />);
    expect(still.container.querySelector('img')!.getAttribute('srcset')).toContain('w780');
    const thumb = render(<Poster src={tmdb} title="Dune" className="poster thumb" />);
    expect(thumb.container.querySelector('img')!.getAttribute('sizes')).toBe('52px');
  });

  it('leaves other images alone', () => {
    const { container } = render(<Poster src="/local.png" title="Dune" />);
    expect(container.querySelector('img')!.hasAttribute('srcset')).toBe(false);
  });

  it('shows the title when the image fails, and tries again when the connection returns', () => {
    const { container } = render(<Poster src={tmdb} title="Dune" />);
    fireEvent.error(container.querySelector('img')!);
    expect(container.textContent).toBe('Dune');
    fireEvent(window, new Event('online'));
    expect(container.querySelector('img')).not.toBeNull();
  });
});
