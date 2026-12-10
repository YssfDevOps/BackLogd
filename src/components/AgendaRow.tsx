import { Link } from 'react-router-dom';
import type { CalendarEntry } from '../domain/calendar';
import { useI18n } from '../i18n/useI18n';
import { Poster } from './Poster';
import { CheckIcon } from './icons';
import { entryTone } from './summary';

interface Props {
  entry: CalendarEntry;
  /** Shows the day on the row itself, for lists that are not split by day. */
  dated?: boolean;
}

/** One dated title: poster, name, which episode, and what is special about it. */
export function AgendaRow({ entry, dated }: Props) {
  const f = useI18n();
  const { t } = f;
  const tone = entryTone(entry);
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
  const day = f.dateTile(entry.date);
  return (
    <li>
      <Link
        className={`agenda-row tone-${tone}`}
        to={`/title/${entry.item.localId}`}
        viewTransition
      >
        {dated ? (
          <span className="date-tile">
            <span>{day.top}</span>
            <strong>{day.bottom}</strong>
          </span>
        ) : null}
        <Poster
          src={entry.item.metadata.posterUrl}
          title={entry.item.metadata.title}
          className="poster thumb"
        />
        <span className="agenda-copy">
          <span className="card-title">{entry.item.metadata.title}</span>
          <span className="card-line">
            <strong>{f.entry(entry)}</strong>
            {generic ? null : ` ${only?.name}`}
          </span>
          {note ? <span className="agenda-note">{note}</span> : null}
        </span>
        {tone === 'seen' ? (
          <span className="agenda-done" role="img" aria-label={t('stateWatched')}>
            <CheckIcon />
          </span>
        ) : null}
      </Link>
    </li>
  );
}
