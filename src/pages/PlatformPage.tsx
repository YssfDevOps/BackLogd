import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { Ambient } from '../components/Ambient';
import { TitleCard } from '../components/TitleCard';
import { deriveStatus, isPending } from '../domain/status';
import { providersOf } from '../domain/watchProviders';
import { useAllItems } from '../hooks/useLibrary';
import { useI18n } from '../i18n/useI18n';

/** Everything on one service, shows and movies together, what is left first. */
export function PlatformPage() {
  const { name = '' } = useParams();
  const items = useAllItems();
  const { t, count } = useI18n();
  const { pending, rest } = useMemo(() => {
    const here = (items ?? [])
      .filter((i) => providersOf(i.metadata.watchProviders).includes(name))
      .sort((a, b) => b.lastActivityAt.localeCompare(a.lastActivityAt));
    const started = (i: (typeof here)[number]) => (deriveStatus(i) === 'watching' ? 0 : 1);
    return {
      pending: here.filter((i) => isPending(i)).sort((a, b) => started(a) - started(b)),
      rest: here.filter((i) => !isPending(i)),
    };
  }, [items, name]);
  if (items === undefined) return <div className="page" aria-busy />;

  return (
    <div className="page">
      <Ambient src={(pending[0] ?? rest[0])?.metadata.backdropUrl} />
      <header>
        <h1>{name}</h1>
        <p className="muted">{count(pending.length + rest.length, 'titlesOne', 'titlesMany')}</p>
      </header>
      {[
        { title: t('platformPending'), list: pending },
        { title: t('platformRest'), list: rest },
      ].map(({ title, list }) =>
        list.length > 0 ? (
          <section key={title}>
            <header className="section-head">
              <h2>{title}</h2>
            </header>
            <ul className="poster-grid arriving">
              {list.map((item, index) => (
                <TitleCard key={item.localId} item={item} index={index} />
              ))}
            </ul>
          </section>
        ) : null,
      )}
    </div>
  );
}
