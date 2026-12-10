import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Poster } from '../components/Poster';
import { franchiseSets } from '../domain/franchise';
import { isPending } from '../domain/status';
import { platformShelves } from '../domain/watchProviders';
import { useAllItems } from '../hooks/useLibrary';
import { useI18n } from '../i18n/useI18n';

/** Two ways to look across the library: by saga and by platform. */
export function CollectionsPage() {
  const items = useAllItems();
  const { t, count } = useI18n();
  const sagas = useMemo(() => franchiseSets(items ?? []), [items]);
  const platforms = useMemo(() => platformShelves(items ?? []), [items]);
  if (items === undefined) return <div className="page" aria-busy />;

  return (
    <div className="page">
      <h1>{t('navCollections')}</h1>

      <section>
        <header className="section-head">
          <div>
            <h2>{t('platforms')}</h2>
            <p>{t(platforms.length > 0 ? 'platformsHint' : 'platformsEmpty')}</p>
          </div>
        </header>
        <ul className="platform-grid">
          {platforms.map((platform) => {
            const pending = platform.items.filter((i) => isPending(i)).length;
            return (
              <li key={platform.name}>
                <Link
                  className="platform"
                  to={`/collections/platform/${encodeURIComponent(platform.name)}`}
                >
                  {platform.logoUrl ? (
                    <img src={platform.logoUrl} alt="" />
                  ) : (
                    <span className="platform-initial" aria-hidden>
                      {platform.name.charAt(0)}
                    </span>
                  )}
                  <span>
                    <span className="card-title">{platform.name}</span>
                    <span className="card-line">
                      {pending > 0
                        ? t('platformToWatch', { n: pending })
                        : count(platform.items.length, 'titlesOne', 'titlesMany')}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <header className="section-head">
          <div>
            <h2>{t('sagas')}</h2>
            <p>{t(sagas.length > 0 ? 'sagasHint' : 'sagasEmpty')}</p>
          </div>
        </header>
        <ul className="poster-grid">
          {sagas.map((saga) => (
            <li key={saga.id} className="title-card">
              <Link to={`/collections/saga/${encodeURIComponent(saga.id)}`}>
                <Poster src={saga.posterUrl} title={saga.name} className="poster" />
                <span className="card-title">{saga.name}</span>
                <span className="card-line">
                  {count(saga.items.length, 'moviesOne', 'moviesMany')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
