import { Link } from 'react-router-dom';
import type { LibraryItem } from '../domain/types';
import { progressPercent } from '../domain/episodes';
import { deriveStatus } from '../domain/status';
import { useI18n } from '../i18n/useI18n';
import { Poster } from './Poster';
import { cardLine } from './summary';

/** Poster, title and the one fact that matters right now. */
export function TitleCard({ item, line }: { item: LibraryItem; line?: string }) {
  const f = useI18n();
  const percent = deriveStatus(item) === 'watching' ? progressPercent(item) : undefined;
  return (
    <li className="title-card">
      <Link to={`/title/${item.localId}`}>
        <span className="title-card-art">
          <Poster src={item.metadata.posterUrl} title={item.metadata.title} className="poster" />
          {percent !== undefined ? (
            <span className="bar" aria-hidden>
              <span style={{ width: `${percent}%` }} />
            </span>
          ) : null}
        </span>
        <span className="card-title">{item.metadata.title}</span>
        <span className="card-line">{line ?? cardLine(item, f)}</span>
      </Link>
    </li>
  );
}
