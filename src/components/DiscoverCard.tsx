import { useState } from 'react';
import { useI18n } from '../i18n/useI18n';
import type { ProviderSearchResult } from '../providers/types';
import { releaseYear } from '../utils/time';
import { Poster } from './Poster';
import { PreviewDialog } from './PreviewDialog';

/** A recommendation: the poster opens what it is about. */
export function DiscoverCard({ result }: { result: ProviderSearchResult }) {
  const f = useI18n();
  const [open, setOpen] = useState(false);
  const { title, posterUrl, releaseDate } = result.metadata;
  return (
    <li className="title-card">
      <button type="button" className="tilt-area" onClick={() => setOpen(true)}>
        <span className="title-card-art tilt">
          <Poster src={posterUrl} title={title} className="poster" />
        </span>
        <span className="card-title">{title}</span>
        <span className="card-line result-facts">
          <span>{releaseYear(releaseDate)}</span>
          {result.score ? <span>{f.t('scoreOf', { n: f.score(result.score) })}</span> : null}
        </span>
      </button>
      {open ? <PreviewDialog result={result} discover onClose={() => setOpen(false)} /> : null}
    </li>
  );
}
