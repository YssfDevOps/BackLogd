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
import { normalizeWhitespace, truncateAtWord } from '../utils/text';

const TYPES: MediaType[] = ['tv', 'movie', 'game'];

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
            Find something from a provider, or add a custom entry.
          </div>
        </div>
      </div>

      <div className="segmented" style={{ marginBottom: 20 }}>
        {TYPES.map((t) => (
          <button
            key={t}
            className={mediaType === t ? 'active' : ''}
            onClick={() => setType(t)}
            aria-pressed={mediaType === t}
          >
            {MEDIA_LABELS[t]}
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
        <div className="section">
          <input
            placeholder={`Search ${provider.name} for ${MEDIA_LABELS[mediaType].toLowerCase()}…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Provider search"
          />
          <div style={{ marginTop: 16 }}>
            {searchState === 'loading' && (
              <>
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 106, marginBottom: 12 }} />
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
  return (
    <div className="result">
      <div
        className="thumb"
        style={
          result.metadata.posterUrl
            ? { backgroundImage: `url(${result.metadata.posterUrl})` }
            : undefined
        }
      />
      <div className="info">
        <h4>
          {result.metadata.title}{' '}
          {dateLabel && <span style={{ color: 'var(--text-3)' }}>({dateLabel})</span>}
        </h4>
        {result.metadata.originalTitle &&
          result.metadata.originalTitle !== result.metadata.title && (
            <p style={{ marginBottom: 4, color: 'var(--text-3)' }}>
              {result.metadata.originalTitle}
            </p>
          )}
        <p>
          {result.metadata.overview
            ? truncateAtWord(normalizeWhitespace(result.metadata.overview), 140)
            : [
                result.metadata.genres.slice(0, 4).join(' · '),
                result.metadata.platforms?.slice(0, 3).join(' · '),
              ]
                .filter(Boolean)
                .join(' — ') || 'No description available.'}
        </p>
        {result.mediaType === 'game' && inferredMode && inferredMode !== 'unknown' ? (
          <p style={{ marginTop: 4, color: 'var(--text-3)' }}>
            {inferredMode === 'online'
              ? 'Looks like an online / live-service game'
              : inferredMode === 'mixed'
                ? 'Story campaign + online play'
                : 'Story / single-player'}
            {result.metadata.platforms?.some((p) => /pc|windows|linux|mac/i.test(p)) ? ' · PC' : ''}
          </p>
        ) : null}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {result.mediaType === 'game' ? (
          <select value={playState} onChange={(e) => setPlayState(e.target.value as GamePlayState)}>
            {GAME_ADD_STATES.map((s) => (
              <option key={s} value={s}>
                {GAME_ADD_LABELS[s]}
              </option>
            ))}
          </select>
        ) : (
          <select value={status} onChange={(e) => setStatus(e.target.value as TrackingState)}>
            {TRACKING_STATES.map((s) => (
              <option key={s} value={s}>
                {TRACKING_LABELS[s]}
              </option>
            ))}
          </select>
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

  return (
    <div className="section">
      <div className="section-head">
        <h2>
          Add a custom {mediaType === 'game' ? 'game' : mediaType === 'tv' ? 'show' : 'movie'}
        </h2>
      </div>
      <form onSubmit={submit} style={{ maxWidth: 640 }}>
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
              <select
                id="m-status"
                value={form.playState}
                onChange={(e) => setForm({ ...form, playState: e.target.value as GamePlayState })}
              >
                {GAME_ADD_STATES.map((s) => (
                  <option key={s} value={s}>
                    {GAME_ADD_LABELS[s]}
                  </option>
                ))}
              </select>
            ) : (
              <select
                id="m-status"
                value={form.trackingState}
                onChange={(e) =>
                  setForm({ ...form, trackingState: e.target.value as TrackingState })
                }
              >
                {TRACKING_STATES.map((s) => (
                  <option key={s} value={s}>
                    {TRACKING_LABELS[s]}
                  </option>
                ))}
              </select>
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
    </div>
  );
}
