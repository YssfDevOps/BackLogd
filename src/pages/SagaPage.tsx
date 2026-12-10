import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ownedBy, ResultCard } from '../components/ResultCard';
import { TitleCard } from '../components/TitleCard';
import { useSettings } from '../context/SettingsContext';
import { franchiseSets } from '../domain/franchise';
import { useAllItems } from '../hooks/useLibrary';
import { useTitleActions } from '../hooks/useTitleActions';
import { useI18n } from '../i18n/useI18n';
import type { SagaInfo } from '../providers/types';

/** A saga in release order, with the parts that are missing from the library. */
export function SagaPage() {
  const { id = '' } = useParams();
  const { tmdb } = useSettings();
  const items = useAllItems();
  const { t } = useI18n();
  const { addMany } = useTitleActions();
  const [saga, setSaga] = useState<SagaInfo>();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    setSaga(undefined);
    if (tmdb.isConfigured()) {
      tmdb
        .getSaga(id)
        .then((info) => active && setSaga(info))
        .catch(() => {
          // Offline: show the parts that are in the library.
        });
    }
    return () => {
      active = false;
    };
  }, [id, tmdb]);

  const mine = useMemo(() => franchiseSets(items ?? []).find((s) => s.id === id), [items, id]);
  if (items === undefined) return <div className="page" aria-busy />;

  const parts = saga?.parts ?? [];
  const missing = parts.filter((part) => !ownedBy(items, part));
  const seen = (mine?.items ?? []).filter((i) => i.trackingState === 'completed').length;

  return (
    <div className="page">
      <header className="section-head">
        <div>
          <h1>{saga?.name || mine?.name}</h1>
          <p>{t('sagaProgress', { n: seen, total: parts.length || (mine?.items.length ?? 0) })}</p>
        </div>
        {missing.length > 0 ? (
          <button
            type="button"
            className="button"
            disabled={adding}
            onClick={() => {
              setAdding(true);
              void addMany(missing).finally(() => setAdding(false));
            }}
          >
            {t('addMissing')}
          </button>
        ) : null}
      </header>
      <ul className="poster-grid results">
        {parts.length > 0
          ? parts.map((part) => (
              <ResultCard key={part.providerId} result={part} owned={ownedBy(items, part)} />
            ))
          : mine?.items.map((item) => <TitleCard key={item.localId} item={item} />)}
      </ul>
    </div>
  );
}
