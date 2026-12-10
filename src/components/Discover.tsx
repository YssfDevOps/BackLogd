import { useState } from 'react';
import type { RowId } from '../domain/discover';
import type { MediaType } from '../domain/types';
import type { SagaResult } from '../providers/types';
import { useDiscover, useMarkActions } from '../hooks/useDiscover';
import type { MessageKey } from '../i18n/messages';
import { useI18n } from '../i18n/useI18n';
import { Ambient } from './Ambient';
import { DiscoverCard } from './DiscoverCard';
import { Poster } from './Poster';
import { SagaDialog } from './SagaDialog';
import { SeenDialog } from './SeenDialog';
import { Shelf } from './Shelf';

const TITLE: Record<RowId, MessageKey> = {
  forYou: 'rowForYou',
  because: 'rowBecause',
  essentials: 'rowEssentials',
  recent: 'rowRecent',
  crime: 'rowCrime',
  scifi: 'rowScifi',
  adventure: 'rowAdventure',
  thriller: 'rowThriller',
  history: 'rowHistory',
  animation: 'rowAnimation',
  world: 'rowWorld',
};

const HINT: Partial<Record<RowId, MessageKey>> = {
  forYou: 'rowForYouHint',
  essentials: 'rowEssentialsHint',
  world: 'rowWorldHint',
};

/** Good things to watch: from what the user likes, and the best of each kind. */
export function Discover({ mediaType }: { mediaType: MediaType }) {
  const { t } = useI18n();
  const { rows, sagas, marks, error, renew } = useDiscover(mediaType);
  const { set } = useMarkActions();
  const [asking, setAsking] = useState(false);
  const [saga, setSaga] = useState<SagaResult>();

  const hidden = Object.entries(marks ?? {})
    .filter(
      ([key, mark]) =>
        mark.state === 'hidden' &&
        (key.startsWith(`${mediaType}-`) || (mediaType === 'movie' && key.startsWith('tmdb-col'))),
    )
    .map(([key]) => key);

  if (error !== undefined && !rows) {
    return (
      <div className="empty">
        <p role="alert">{error || t('discoverFailed')}</p>
        <button type="button" className="button" onClick={renew}>
          {t('tryAgain')}
        </button>
      </div>
    );
  }
  const first = rows?.[0]?.results[0]?.metadata;
  return (
    <>
      <Ambient src={first?.backdropUrl ?? first?.posterUrl} />
      <aside className="panel seen-prompt">
        <div>
          <h2>{t('seenPrompt')}</h2>
          <p>{t('seenPromptHint')}</p>
        </div>
        <button type="button" className="button primary" onClick={() => setAsking(true)}>
          {t('seenPromptAction')}
        </button>
      </aside>

      {rows
        ? rows.flatMap((row) => {
            const shelf = (
              <Shelf
                key={`${mediaType}-${row.id}`}
                title={t(TITLE[row.id], { title: row.title ?? '' })}
                hint={HINT[row.id] && t(HINT[row.id] as MessageKey)}
              >
                {row.results.map((result) => (
                  <DiscoverCard key={result.providerId} result={result} />
                ))}
              </Shelf>
            );
            if (row.id !== 'essentials' || sagas.length === 0) return [shelf];
            return [
              shelf,
              <Shelf key="sagas" title={t('rowSagas')} hint={t('rowSagasHint')}>
                {sagas.map((saga) => (
                  <li key={saga.id} className="title-card">
                    <button type="button" className="tilt-area" onClick={() => setSaga(saga)}>
                      <span className="title-card-art tilt">
                        <Poster src={saga.posterUrl} title={saga.name} className="poster" />
                      </span>
                      <span className="card-title">{saga.name}</span>
                    </button>
                  </li>
                ))}
              </Shelf>,
            ];
          })
        : [0, 1].map((n) => (
            <div key={n} className="shelf-waiting" aria-hidden>
              {Array.from({ length: 10 }, (_, i) => (
                <span key={i} className="art poster" />
              ))}
            </div>
          ))}

      {hidden.length > 0 ? (
        <p className="discover-foot">
          <button type="button" className="text-link" onClick={() => void set(hidden, 'none')}>
            {t('showHidden', { n: hidden.length })}
          </button>
        </p>
      ) : null}

      {saga ? <SagaDialog saga={saga} onClose={() => setSaga(undefined)} /> : null}

      {asking ? (
        <SeenDialog
          initialType={mediaType}
          onClose={(changed) => {
            setAsking(false);
            if (changed) renew();
          }}
        />
      ) : null}
    </>
  );
}
