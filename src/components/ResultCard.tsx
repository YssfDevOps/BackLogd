import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { LibraryItem } from '../domain/types';
import { isUpcoming } from '../domain/media';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import type { ProviderSearchResult } from '../providers/types';
import { releaseYear } from '../utils/time';
import { AddIcon, CheckIcon } from './icons';
import { Poster } from './Poster';
import { PreviewDialog } from './PreviewDialog';
import { TitleCard } from './TitleCard';

interface Props {
  result: ProviderSearchResult;
  /** The same title, when it is already in the library. */
  owned?: LibraryItem;
}

/** A title from TMDB that can be added in one click, as pending or as seen. */
export function ResultCard({ result, owned }: Props) {
  const { t } = useI18n();
  const { add } = useTitleActions();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  if (owned) return <TitleCard item={owned} />;

  const { title, posterUrl, releaseDate } = result.metadata;
  const run = (seen: boolean) => {
    setBusy(true);
    void add(result, seen).finally(() => setBusy(false));
  };
  return (
    <li className="title-card result-card" aria-busy={busy}>
      <button type="button" className="tilt-area" onClick={() => setOpen(true)}>
        <span className="title-card-art tilt">
          <Poster src={posterUrl} title={title} className="poster" />
        </span>
        <span className="card-title">{title}</span>
        <span className="card-line result-facts">
          <span>{t(result.mediaType)}</span>
          <span>{releaseYear(releaseDate)}</span>
        </span>
      </button>
      {open ? <PreviewDialog result={result} onClose={() => setOpen(false)} /> : null}
      <div className="result-actions">
        <button
          type="button"
          className="button small add-later"
          disabled={busy}
          aria-label={t('addWatchlistAria', { title })}
          onClick={() => run(false)}
        >
          <AddIcon />
          {t('addWatchlist')}
        </button>
        {isUpcoming(result.metadata) ? null : (
          <button
            type="button"
            className="button small add-seen"
            disabled={busy}
            aria-label={t('addSeenAria', { title })}
            onClick={() => run(true)}
          >
            <CheckIcon />
            {t('addSeen')}
          </button>
        )}
      </div>
    </li>
  );
}

/** Finds the library entry for a TMDB title. */
// eslint-disable-next-line react-refresh/only-export-components
export function ownedBy(items: LibraryItem[], result: ProviderSearchResult) {
  return items.find(
    (i) =>
      i.provider === 'tmdb' &&
      i.mediaType === result.mediaType &&
      i.providerId === result.providerId,
  );
}

export function SettingsPrompt() {
  const { t } = useI18n();
  return (
    <div className="empty">
      <p>{t('searchNeedsKey')}</p>
      <Link to="/settings" className="button primary">
        {t('openSettings')}
      </Link>
    </div>
  );
}
