import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { libraryRepository } from '../db/repository';
import { buildLibraryItem, MEDIA_LABELS, TRACKING_LABELS, TRACKING_STATES } from '../domain/media';
import { GAME_ADD_LABELS, GAME_ADD_STATES } from '../domain/game';
import type { GamePlayState, MediaType, TrackingState } from '../domain/types';
import { ProviderError, type ProviderSearchResult } from '../providers/types';
import { formatReleaseLabel } from '../utils/time';
import { Select } from '../components/Select';
import { ExpandableText } from '../components/ExpandableText';
import { FilmIcon, GameIcon, SearchIcon, TvIcon } from '../components/icons';

const TYPES: MediaType[] = ['tv', 'movie', 'game'];

const TYPE_TILES = [
  { key: 'tv' as const, Icon: TvIcon, hint: 'Series from TMDB' },
  { key: 'movie' as const, Icon: FilmIcon, hint: 'Films from TMDB' },
  { key: 'game' as const, Icon: GameIcon, hint: 'Games from RAWG' },
];

export function AddPage() {
  const [params, setParams] = useSearchParams();
  const { registry } = useSettings();
  const online = useOnlineStatus();
  const initialType = (params.get('type') as MediaType) || 'movie';
  const [mediaType, setMediaType] = useState<MediaType>(
    TYPES.includes(initialType) ? initialType : 'movie',
  );

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProviderSearchResult[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'error' | 'done'>('idle');
  const [searchMessage, setSearchMessage] = useState<string>('');
  const [flash, setFlash] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);

  const provider = registry.providerFor(mediaType);
  const configured = provider.isConfigured();

  const setType = (t: MediaType) => {
    setMediaType(t);
    setResults([]);
    setSearchState('idle');
    params.set('type', t);
    setParams(params, { replace: true });
  };

  // Debounced provider search.
  useEffect(() => {
    if (!query.trim() || !configured) {
      setResults([]);
      setSearchState('idle');
      return;
    }
    const handle = setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setSearchState('loading');
      try {
        const found = await registry.search(query.trim(), mediaType, controller.signal);
        setResults(found);
        setSearchState('done');
      } catch (err) {
        if (controller.signal.aborted) return;
        setResults([]);
        setSearchState('error');
        setSearchMessage(
          err instanceof ProviderError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Search failed.',
        );
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [query, mediaType, configured, registry]);

  const addFromResult = async (
    result: ProviderSearchResult,
    trackingState: TrackingState,
    playState?: GamePlayState,
  ) => {
    const existing = await libraryRepository.findByProvider(
      result.provider,
      result.providerId,
      result.mediaType,
    );
    if (existing) {
      setFlash(`“${result.metadata.title}” is already in your library.`);
      return;
    }
    // Enrich with full details (genres, runtime, seasons) so nothing needs to be
    // entered by hand. Fall back to the search metadata if the details call fails
    // (e.g. offline or rate-limited), keeping the add resilient.
    let metadata = result.metadata;
    try {
      const full = await registry
        .providerFor(result.mediaType)
        .getDetails(result.providerId, result.mediaType);
      metadata = {
        ...result.metadata,
        ...full,
        genres: full.genres.length ? full.genres : result.metadata.genres,
        posterUrl: full.posterUrl ?? result.metadata.posterUrl,
        backdropUrl: full.backdropUrl ?? result.metadata.backdropUrl,
      };
    } catch {
      // Keep the search-result metadata.
    }
    const item = buildLibraryItem({
      mediaType: result.mediaType,
      provider: result.provider,
      providerId: result.providerId,
      metadata,
      trackingState: result.mediaType === 'game' ? undefined : trackingState,
      playState: result.mediaType === 'game' ? (playState ?? 'backlog') : undefined,
    });
    await libraryRepository.add(item);
    setFlash(`Added “${metadata.title}” to ${MEDIA_LABELS[result.mediaType]}.`);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Search & Add</div>
          <div className="page-subtitle">
            Find a title from a provider, or add a custom entry you already own.
          </div>
        </div>
      </div>

      <div className="type-launch add-types" role="tablist" aria-label="Media type">
        {TYPE_TILES.map(({ key, Icon, hint }) => (
          <button
            key={key}
            type="button"
            className={`type-tile ${mediaType === key ? 'active' : ''}`}
            aria-pressed={mediaType === key}
            aria-label={MEDIA_LABELS[key]}
            onClick={() => setType(key)}
          >
            <span className="type-tile-icon" aria-hidden>
              <Icon />
            </span>
            <span className="type-tile-copy">
              <span className="type-tile-label">{MEDIA_LABELS[key]}</span>
              <span className="type-tile-hint">{hint}</span>
            </span>
          </button>
        ))}
      </div>

      {flash && (
        <div className="notice success" role="status">
          {flash}
        </div>
      )}

      {!configured && (
        <div className="notice warn">
          No {provider.name} API key configured, so provider search is disabled. Add your key in{' '}
          <Link to="/settings" style={{ color: 'var(--accent)' }}>
            Settings
          </Link>{' '}
          — or add a custom entry below (no key required).
        </div>
      )}

      {configured && !online && (
        <div className="notice warn">
          You're offline — {provider.name} search is unavailable. You can still add a custom entry
          below.
        </div>
      )}

      {configured && online && (
        <div className="section search-hero">
          <div className="search-field search-field-lg">
            <SearchIcon />
            <input
              placeholder={`Search ${provider.name} for ${MEDIA_LABELS[mediaType].toLowerCase()}…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Provider search"
            />
          </div>
          <div className="search-results">
            {searchState === 'idle' && !query.trim() ? (
              <p className="search-idle">Start typing to search {provider.name}.</p>
            ) : null}
            {searchState === 'loading' && (
              <>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 128, marginBottom: 12 }} />
                ))}
              </>
            )}
            {searchState === 'error' && <div className="notice error">{searchMessage}</div>}
            {searchState === 'done' && results.length === 0 && (
              <div className="notice">No results for “{query}”.</div>
            )}
            {results.map((r) => (
              <SearchResultRow
                key={`${r.provider}-${r.providerId}`}
                result={r}
                onAdd={addFromResult}
              />
            ))}
          </div>
        </div>
      )}

      <ManualAddForm mediaType={mediaType} onAdded={setFlash} />
    </div>
  );
}

function SearchResultRow({
  result,
  onAdd,
}: {
  result: ProviderSearchResult;
  onAdd: (r: ProviderSearchResult, s: TrackingState, playState?: GamePlayState) => void;
}) {
  const [status, setStatus] = useState<TrackingState>('planned');
  const [playState, setPlayState] = useState<GamePlayState>('backlog');
  const dateLabel = formatReleaseLabel(
    result.metadata.releaseDate,
    result.mediaType === 'movie' || result.metadata.releaseState === 'upcoming' ? 'full' : 'year',
  );
  const inferredMode = result.metadata.suggestedPlayMode;
  const metaBits = [
    dateLabel,
    ...result.metadata.genres.slice(0, 2),
    ...(result.metadata.platforms?.slice(0, 2) ?? []),
  ].filter(Boolean);
  const playHint =
    result.mediaType === 'game' && inferredMode && inferredMode !== 'unknown'
      ? inferredMode === 'online'
        ? 'Online / live-service'
        : inferredMode === 'mixed'
          ? 'Story + online'
          : 'Single-player'
      : undefined;

  return (
    <div className={`result result-${result.mediaType}`}>
      <div
        className="thumb"
        style={
          result.metadata.posterUrl
            ? { backgroundImage: `url(${result.metadata.posterUrl})` }
            : undefined
        }
      />
      <div className="info">
        <h4>{result.metadata.title}</h4>
        {result.metadata.originalTitle &&
          result.metadata.originalTitle !== result.metadata.title && (
            <p className="result-original">{result.metadata.originalTitle}</p>
          )}
        {metaBits.length > 0 ? (
          <div className="result-meta">
            {metaBits.map((bit) => (
              <span key={bit}>{bit}</span>
            ))}
            {result.metadata.releaseState === 'upcoming' ? (
              <span className="badge upcoming">Upcoming</span>
            ) : null}
            {playHint ? <span>{playHint}</span> : null}
          </div>
        ) : null}
        {result.metadata.overview ? (
          <ExpandableText
            className="overview"
            text={result.metadata.overview}
            collapsedChars={280}
          />
        ) : metaBits.length === 0 ? (
          <p className="result-empty">No description available.</p>
        ) : null}
      </div>
      <div className="result-actions">
        {result.mediaType === 'game' ? (
          <Select
            ariaLabel="Add as"
            value={playState}
            onChange={(value) => setPlayState(value as GamePlayState)}
            options={GAME_ADD_STATES.map((s) => ({ value: s, label: GAME_ADD_LABELS[s] }))}
          />
        ) : (
          <Select
            ariaLabel="Add as"
            value={status}
            onChange={(value) => setStatus(value as TrackingState)}
            options={TRACKING_STATES.map((s) => ({ value: s, label: TRACKING_LABELS[s] }))}
          />
        )}
        <button
          className="btn primary sm"
          onClick={() => onAdd(result, status, result.mediaType === 'game' ? playState : undefined)}
        >
          Add
        </button>
      </div>
    </div>
  );
}

interface ManualForm {
  title: string;
  releaseDate: string;
  overview: string;
  posterUrl: string;
  genres: string;
  trackingState: TrackingState;
  playState: GamePlayState;
}

function ManualAddForm({
  mediaType,
  onAdded,
}: {
  mediaType: MediaType;
  onAdded: (msg: string) => void;
}) {
  const [form, setForm] = useState<ManualForm>({
    title: '',
    releaseDate: '',
    overview: '',
    posterUrl: '',
    genres: '',
    trackingState: 'planned',
    playState: 'backlog',
  });
  const [error, setError] = useState<string>('');

  const releaseState = useMemo(() => {
    if (!form.releaseDate) return 'unknown' as const;
    return new Date(form.releaseDate).getTime() <= Date.now()
      ? ('released' as const)
      : ('upcoming' as const);
  }, [form.releaseDate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setError('Title is required.');
      return;
    }
    setError('');
    const item = buildLibraryItem({
      mediaType,
      provider: 'manual',
      trackingState: mediaType === 'game' ? undefined : form.trackingState,
      playState: mediaType === 'game' ? form.playState : undefined,
      metadata: {
        title: form.title.trim(),
        overview: form.overview.trim() || undefined,
        posterUrl: form.posterUrl.trim() || undefined,
        backdropUrl: form.posterUrl.trim() || undefined,
        genres: form.genres
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
        releaseDate: form.releaseDate || undefined,
        releaseState,
      },
    });
    await libraryRepository.add(item);
    onAdded(`Added custom entry “${item.metadata.title}”.`);
    setForm({
      title: '',
      releaseDate: '',
      overview: '',
      posterUrl: '',
      genres: '',
      trackingState: 'planned',
      playState: 'backlog',
    });
  };

  const noun = mediaType === 'game' ? 'game' : mediaType === 'tv' ? 'show' : 'movie';

  return (
    <section className="collection-panel add-manual" aria-labelledby="manual-add-heading">
      <div className="collection-kicker">No match?</div>
      <h2 id="manual-add-heading">Add a custom {noun}</h2>
      <p className="collection-lede">
        Use this when the title is missing from {mediaType === 'game' ? 'RAWG' : 'TMDB'}, or you
        want a private entry with your own poster and notes.
      </p>
      <form onSubmit={submit}>
        <div className="field">
          <label htmlFor="m-title">Title *</label>
          <input
            id="m-title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. The Bear"
          />
          {error && <span className="field-error">{error}</span>}
        </div>
        <div className="detail-grid">
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="m-date">Release date</label>
            <input
              id="m-date"
              type="date"
              value={form.releaseDate}
              onChange={(e) => setForm({ ...form, releaseDate: e.target.value })}
            />
            <span className="hint" style={{ textTransform: 'capitalize' }}>
              {releaseState}
            </span>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label htmlFor="m-status">
              {mediaType === 'game' ? 'Owned or want to buy' : 'Initial status'}
            </label>
            {mediaType === 'game' ? (
              <Select
                id="m-status"
                value={form.playState}
                onChange={(value) => setForm({ ...form, playState: value as GamePlayState })}
                options={GAME_ADD_STATES.map((s) => ({ value: s, label: GAME_ADD_LABELS[s] }))}
              />
            ) : (
              <Select
                id="m-status"
                value={form.trackingState}
                onChange={(value) => setForm({ ...form, trackingState: value as TrackingState })}
                options={TRACKING_STATES.map((s) => ({ value: s, label: TRACKING_LABELS[s] }))}
              />
            )}
          </div>
        </div>
        <div className="field">
          <label htmlFor="m-genres">Genres (optional)</label>
          <input
            id="m-genres"
            value={form.genres}
            onChange={(e) => setForm({ ...form, genres: e.target.value })}
            placeholder="Drama, Comedy"
          />
          <span className="hint">
            Only needed for custom entries. Titles added from a provider search fill genres in
            automatically.
          </span>
        </div>
        <div className="field">
          <label htmlFor="m-poster">Poster image URL (optional)</label>
          <input
            id="m-poster"
            value={form.posterUrl}
            onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
            placeholder="https://…"
          />
        </div>
        <div className="field">
          <label htmlFor="m-overview">Overview</label>
          <textarea
            id="m-overview"
            value={form.overview}
            onChange={(e) => setForm({ ...form, overview: e.target.value })}
          />
        </div>
        <button className="btn primary" type="submit">
          Add to library
        </button>
      </form>
    </section>
  );
}
