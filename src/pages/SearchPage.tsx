import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useNavigationType, useSearchParams } from 'react-router-dom';
import { Ambient } from '../components/Ambient';
import { Dialog } from '../components/Dialog';
import { Discover } from '../components/Discover';
import { ownedBy, ResultCard, SettingsPrompt } from '../components/ResultCard';
import { Segmented } from '../components/Segmented';
import { Shelf } from '../components/Shelf';
import { TitleCard } from '../components/TitleCard';
import { SearchIcon } from '../components/icons';
import { useSettings } from '../context/SettingsContext';
import { libraryRepository } from '../db/repository';
import { buildLibraryItem, matchesLibraryQuery } from '../domain/media';
import type { MediaType } from '../domain/types';
import { useKeptState } from '../hooks/useKeptState';
import { useAllItems } from '../hooks/useLibrary';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useI18n } from '../i18n/useI18n';
import type { ProviderSearchResult } from '../providers/types';
import { todayIsoDate } from '../utils/time';

const TYPING_DELAY_MS = 300;

interface Answer {
  q: string;
  results: ProviderSearchResult[];
}

/** Kept so that coming back from a title finds the results, not an empty page. */
let lastAnswer: Answer | undefined;

export function SearchPage() {
  const { tmdb, loading } = useSettings();
  const { t } = useI18n();
  const online = useOnlineStatus();
  const items = useAllItems();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [answer, setAnswer] = useState(lastAnswer);
  const [error, setError] = useState<string>();
  const [mediaType, setMediaType] = useKeptState<MediaType>('type', 'movie');
  const [manual, setManual] = useState(false);
  // Not on a phone, where the keyboard would cover what there is to discover, nor when
  // coming back, where it would scroll away from the place the user left.
  const arriving = useNavigationType() !== 'POP';
  const focusSearch = arriving && window.matchMedia?.('(hover: hover)').matches;
  const term = query.trim();
  const canSearch = tmdb.isConfigured() && online;

  useEffect(() => {
    if (!canSearch || !term) return undefined;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setError(undefined);
      tmdb
        .searchAll(term, controller.signal)
        .then((results) => {
          lastAnswer = { q: term, results };
          setAnswer(lastAnswer);
        })
        .catch((err: unknown) => {
          if (!controller.signal.aborted) setError(err instanceof Error ? err.message : '');
        });
    }, TYPING_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [term, canSearch, tmdb]);

  const type = (value: string) => {
    setQuery(value);
    setParams(value.trim() ? { q: value } : {}, { replace: true });
  };

  const mine = useMemo(
    () => (term ? (items ?? []).filter((item) => matchesLibraryQuery(item, term)) : []),
    [items, term],
  );
  const current = answer?.q === term ? answer.results : undefined;
  const fresh = (current ?? []).filter((r) => !mine.some((i) => ownedBy([i], r)));

  return (
    <div className="page">
      {term ? (
        <Ambient src={fresh[0]?.metadata.backdropUrl ?? fresh[0]?.metadata.posterUrl} />
      ) : null}
      <header className="section-head">
        <h1>{t('discover')}</h1>
        {term || !canSearch ? null : (
          <Segmented
            label={t('manualType')}
            value={mediaType}
            onChange={setMediaType}
            options={[
              { value: 'movie', label: t('navMovies') },
              { value: 'tv', label: t('navTv') },
            ]}
          />
        )}
      </header>
      <div className="search-box">
        <SearchIcon />
        <input
          type="search"
          autoFocus={focusSearch}
          value={query}
          placeholder={t('searchPlaceholder')}
          aria-label={t('searchPlaceholder')}
          onChange={(e) => type(e.target.value)}
        />
      </div>

      {mine.length > 0 ? (
        // One row: what can be added must not end up pages below.
        <Shelf title={t('searchLibrary')}>
          {mine.map((item, index) => (
            <TitleCard key={item.localId} item={item} index={index} />
          ))}
        </Shelf>
      ) : null}

      {loading ? null : !tmdb.isConfigured() ? (
        <SettingsPrompt />
      ) : !online ? (
        <p className="muted">{t('searchOffline')}</p>
      ) : !term ? (
        <Discover key={mediaType} mediaType={mediaType} />
      ) : error ? (
        <p className="muted" role="alert">
          {error}
        </p>
      ) : current && fresh.length > 0 ? (
        <section>
          <header className="section-head">
            <h2>{t('searchResults')}</h2>
          </header>
          <ul className="poster-grid results">
            {fresh.map((result) => (
              <ResultCard
                key={`${result.mediaType}-${result.providerId}`}
                result={result}
                owned={ownedBy(items ?? [], result)}
              />
            ))}
          </ul>
        </section>
      ) : current && mine.length === 0 ? (
        <div className="empty">
          <h2>{t('noResults', { q: term })}</h2>
          <p>{t('noResultsHint')}</p>
        </div>
      ) : null}

      <footer className="search-footer">
        <button type="button" className="text-link" onClick={() => setManual(true)}>
          {t('manualTitle')}
        </button>
      </footer>
      <ManualDialog open={manual} initialTitle={term} onClose={() => setManual(false)} />
    </div>
  );
}

function ManualDialog({
  open,
  initialTitle,
  onClose,
}: {
  open: boolean;
  initialTitle: string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [mediaType, setMediaType] = useState<MediaType>('tv');
  const [missing, setMissing] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const read = (name: string) => String(data.get(name) ?? '').trim() || undefined;
    const title = read('title');
    if (!title) {
      setMissing(true);
      return;
    }
    const releaseDate = read('date');
    const item = buildLibraryItem({
      mediaType,
      metadata: {
        title,
        releaseDate,
        releaseState: !releaseDate
          ? 'unknown'
          : releaseDate <= todayIsoDate()
            ? 'released'
            : 'upcoming',
        posterUrl: read('poster'),
        genres: [],
      },
    });
    await libraryRepository.add(item);
    void navigate(`/title/${item.localId}`);
  };

  return (
    <Dialog open={open} onClose={onClose} title={t('manualTitle')}>
      <p>{t('manualHint')}</p>
      <form className="form" onSubmit={(e) => void submit(e)}>
        <Segmented
          label={t('manualType')}
          value={mediaType}
          onChange={setMediaType}
          options={[
            { value: 'tv', label: t('tv') },
            { value: 'movie', label: t('movie') },
          ]}
        />
        <label>
          {t('manualName')}
          <input name="title" defaultValue={initialTitle} onChange={() => setMissing(false)} />
          {missing ? (
            <span className="field-error" role="alert">
              {t('manualRequired')}
            </span>
          ) : null}
        </label>
        <label>
          {t('manualDate')}
          <input name="date" type="date" />
        </label>
        <label>
          {t('manualPoster')}
          <input name="poster" type="url" placeholder="https://" />
        </label>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>
            {t('cancel')}
          </button>
          <button type="submit" className="button primary">
            {t('manualSubmit')}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
