import { Link } from 'react-router-dom';
import type { CalendarEntry } from '../domain/calendar';
import { useI18n } from '../i18n/useI18n';
import { Poster } from './Poster';
import { CheckIcon } from './icons';
import { entryWatched } from './summary';

/** One dated title: poster, name, which episode, and what is special about it. */
export function AgendaRow({ entry }: { entry: CalendarEntry }) {
  const { t, entry: entryLabel } = useI18n();
  const only = entry.episodes.length === 1 ? entry.episodes[0] : undefined;
  const generic = !only?.name || /^(episode|episodio)\s+\d+$/i.test(only.name);
  const note =
    entry.kind === 'release'
      ? undefined
      : entry.premiere
        ? t('premiere')
        : entry.finale
          ? t('finale')
          : undefined;
  return (
    <li>
      <Link className="agenda-row" to={`/title/${entry.item.localId}`}>
        <Poster
          src={entry.item.metadata.posterUrl}
          title={entry.item.metadata.title}
          className="poster thumb"
        />
        <span className="agenda-copy">
          <span className="card-title">{entry.item.metadata.title}</span>
          <span className="card-line">
            {entryLabel(entry)}
            {generic ? '' : `, ${only?.name}`}
          </span>
          {note ? <span className="agenda-note">{note}</span> : null}
        </span>
        {entryWatched(entry) ? (
          <span className="agenda-done" role="img" aria-label={t('stateWatched')}>
            <CheckIcon />
          </span>
        ) : null}
      </Link>
    </li>
  );
}
