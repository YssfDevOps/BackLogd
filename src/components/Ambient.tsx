/** A small version is enough: it is blurred until only its colours are left. */
function small(url: string): string {
  return url.replace(/(image\.tmdb\.org\/t\/p\/)w\d+/, '$1w300');
}

/** The colours of the artwork, spilling softly over the whole page behind it. */
export function Ambient({ src }: { src?: string }) {
  if (!src) return null;
  return (
    <div className="ambient" aria-hidden>
      <img key={src} src={small(src)} alt="" draggable={false} />
    </div>
  );
}
