import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { libraryRepository } from '../db/repository';
import { buildLibraryItem, TRACKING_STATES } from '../domain/media';
import { GAME_ADD_STATES } from '../domain/game';
import { findExistingDuplicate } from '../domain/duplicates';
import { CoverArt } from '../components/CoverArt';
import type { GamePlayState, MediaType, TrackingState } from '../domain/types';
import { ProviderError, type ProviderSearchResult } from '../providers/types';
import { formatReleaseLabel } from '../utils/time';
import { Select } from '../components/Select';
import { ExpandableText } from '../components/ExpandableText';
import { FilmIcon, GameIcon, LayersIcon, SearchIcon, TvIcon } from '../components/icons';
import { useI18n } from '../i18n/useI18n';
import { GAME_ADD_MESSAGE, TRACKING_MESSAGE } from '../i18n/messages';

const TYPES: MediaType[] = ['tv', 'movie', 'game'];
type SearchScope = MediaType | 'all';

const TYPE_TILES = [
  { key: 'all' as const, Icon: LayersIcon, hintKey: 'searchAllHint' as const },
  { key: 'tv' as const, Icon: TvIcon, hintKey: 'searchTvHint' as const },
  { key: 'movie' as const, Icon: FilmIcon, hintKey: 'searchMovieHint' as const },
  { key: 'game' as const, Icon: GameIcon, hintKey: 'searchGameHint' as const },
];

function parseScope(value: string | null): SearchScope {
  if (value === 'all' || value === null || value === '') return 'all';
  return TYPES.includes(value as MediaType) ? (value as MediaType) : 'all';
}

export function AddPage() {
  const [params, setParams] = useSearchParams();
  const { registry } = useSettings();
  const { t } = useI18n();
  const online = useOnlineStatus();
  const [scope, setScope] = useState<SearchScope>(() => parseScope(params.get('type')));
  const [manualType, setManualType] = useState<MediaType>(
    TYPES.includes(params.get('type') as MediaType) ? (params.get('type') as MediaType) : 'movie',
  );

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProviderSearchResult[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'error' | 'done'>('idle');
  const [searchMessage, setSearchMessage] = useState<string>('');
  const [flash, setFlash] = useState<string>('');
  const abortRef = useRef<AbortController | null>(null);

  const mediaType = scope === 'all' ? manualType : scope;
  const configured =
    scope === 'all' ? registry.isAnySearchConfigured() : registry.providerFor(scope).isConfigured();
  const providerName = scope === 'all' ? 'TMDB / RAWG' : registry.providerFor(scope).name;

  const setType = (next: SearchScope) => {
    setScope(next);
    setResults([]);
    setSearchState('idle');
    if (next !== 'all') setManualType(next);
    params.set('type', next);
    setParams(params, { replace: true });
  };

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
        const found =
          scope === 'all'
            ? await registry.searchAll(query.trim(), controller.signal)
            : await registry.search(query.trim(), scope, controller.signal);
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
              : t('searchFailed'),
        );
      }
    }, 400);
    return () => clearTimeout(handle);
  }, [query, scope, configured, registry, t]);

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
      setFlash(`“${result.metadata.title}” ${t('alreadyInLibrary')}`);
      return;
    }
    const catalog = await libraryRepository.all();
    const dup = findExistingDuplicate(catalog, result);
    if (dup) {
      setFlash(`“${result.metadata.title}” ${t('alreadyInLibrary')}`);
      return;
    }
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
        coverUrl: full.coverUrl ?? result.metadata.coverUrl,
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
    const relatedCount = metadata.relatedTitles?.length ?? 0;
    setFlash(
      relatedCount > 0
        ? t('relatedMoviesHint', { title: metadata.title, n: relatedCount })
        : t('addedTo', { title: metadata.title, type: typeName(result.mediaType) }),
    );
  };

  const typeName = (key: MediaType) =>
    key === 'tv' ? t('navTv') : key === 'movie' ? t('navMovies') : t('navGames');
  const tileLabel = (key: SearchScope) => (key === 'all' ? t('searchAll') : typeName(key));

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">{t('addTitle')}</div>
          <div className="page-subtitle">{t('addSubtitle')}</div>
        </div>
      </div>

      <div className="type-launch add-types" role="tablist" aria-label={t('mediaTypeAria')}>
        {TYPE_TILES.map(({ key, Icon, hintKey }) => (
          <button
            key={key}
            type="button"
            className={`type-tile ${scope === key ? 'active' : ''}`}
            aria-pressed={scope === key}
            aria-label={tileLabel(key)}
            onClick={() => setType(key)}
          >
            <span className="type-tile-icon" aria-hidden>
              <Icon />
            </span>
            <span className="type-tile-copy">
              <span className="type-tile-label">{tileLabel(key)}</span>
              <span className="type-tile-hint">{t(hintKey)}</span>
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
          {t('noApiKey', { provider: providerName, settings: t('navSettings') })}
        </div>
      )}

      {configured && !online && (
        <div className="notice warn">{t('offlineSearch', { provider: providerName })}</div>
      )}

      {configured && online && (
        <div className="section search-hero">
          <div className="search-field search-field-lg">
            <SearchIcon />
            <input
              placeholder={
                scope === 'all'
                  ? t('searchEverywhere')
                  : t('searchProviderFor', {
                      provider: providerName,
                      type: tileLabel(scope).toLowerCase(),
                    })
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t('providerSearch')}
            />
          </div>
          <div className="search-results">
            {searchState === 'idle' && !query.trim() ? (
              <p className="search-idle">
                {scope === 'all'
                  ? t('searchIdleAll')
                  : t('startTypingProvider', { provider: providerName })}
              </p>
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
              <div className="notice">{t('noResultsFor', { q: query })}</div>
            )}
            {results.map((r) => (
              <SearchResultRow
                key={`${r.provider}-${r.mediaType}-${r.providerId}`}
                result={r}
                showType={scope === 'all'}
                onAdd={addFromResult}
              />
            ))}
          </div>
        </div>
      )}

      <ManualAddForm
        mediaType={mediaType}
        allowTypePick={scope === 'all'}
        onTypeChange={setManualType}
        onAdded={setFlash}
      />
    </div>
  );
}

function SearchResultRow({
  result,
  showType,
  onAdd,
}: {
  result: ProviderSearchResult;
  showType: boolean;
  onAdd: (r: ProviderSearchResult, s: TrackingState, playState?: GamePlayState) => void;
}) {
  const { t } = useI18n();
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
      <div className="thumb">
        <CoverArt
          metadata={result.metadata}
          mediaType={result.mediaType}
          preview={result.mediaType === 'game'}
        />
      </div>
      <div className="info">
        <h4>{result.metadata.title}</h4>
        {result.metadata.originalTitle &&
          result.metadata.originalTitle !== result.metadata.title && (
            <p className="result-original">{result.metadata.originalTitle}</p>
          )}
        {metaBits.length > 0 || showType ? (
          <div className="result-meta">
            {showType ? (
              <span className="badge upcoming">
                {result.mediaType === 'tv'
                  ? t('navTv')
                  : result.mediaType === 'movie'
                    ? t('navMovies')
                    : t('navGames')}
              </span>
            ) : null}
            {metaBits.map((bit) => (
              <span key={bit}>{bit}</span>
            ))}
            {result.metadata.releaseState === 'upcoming' ? (
              <span className="badge upcoming">{t('upcomingBadge')}</span>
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
        ) : metaBits.length === 0 && !showType ? (
          <p className="result-empty">{t('noDescription')}</p>
        ) : null}
      </div>
      <div className="result-actions">
        {result.mediaType === 'game' ? (
          <Select
            ariaLabel={t('addAs')}
            value={playState}
            onChange={(value) => setPlayState(value as GamePlayState)}
            options={GAME_ADD_STATES.map((s) => ({ value: s, label: t(GAME_ADD_MESSAGE[s]) }))}
          />
        ) : (
          <Select
            ariaLabel={t('addAs')}
            value={status}
            onChange={(value) => setStatus(value as TrackingState)}
            options={TRACKING_STATES.map((s) => ({ value: s, label: t(TRACKING_MESSAGE[s]) }))}
          />
        )}
        <button
          type="button"
          className="btn primary sm"
          onClick={() => onAdd(result, status, result.mediaType === 'game' ? playState : undefined)}
        >
          {t('add')}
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
  allowTypePick,
  onTypeChange,
  onAdded,
}: {
  mediaType: MediaType;
  allowTypePick: boolean;
  onTypeChange: (type: MediaType) => void;
  onAdded: (msg: string) => void;
}) {
  const { t } = useI18n();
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
      setError(t('titleRequired'));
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
    onAdded(t('addedCustom', { title: item.metadata.title }));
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
    <section className="collection-panel add-manual" aria-labelledby="manual-add-heading">
      <div className="collection-kicker">{t('noMatch')}</div>
      <h2 id="manual-add-heading">
        {mediaType === 'game'
          ? t('addCustomGame')
          : mediaType === 'tv'
            ? t('addCustomShow')
            : t('addCustomMovie')}
      </h2>
      <p className="collection-lede">
        {mediaType === 'game' ? t('manualLedeRawg') : t('manualLedeTmdb')}
      </p>
      <form onSubmit={submit}>
        {allowTypePick ? (
          <div className="field">
            <Select
              id="m-type"
              label={t('typeLabel')}
              value={mediaType}
              onChange={(value) => onTypeChange(value as MediaType)}
              options={TYPES.map((type) => ({
                value: type,
                label:
                  type === 'tv' ? t('navTv') : type === 'movie' ? t('navMovies') : t('navGames'),
              }))}
            />
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="m-title">{t('titleStar')}</label>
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
            <label htmlFor="m-date">{t('releaseDate')}</label>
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
              {mediaType === 'game' ? t('ownedOrWant') : t('initialStatus')}
            </label>
            {mediaType === 'game' ? (
              <Select
                id="m-status"
                value={form.playState}
                onChange={(value) => setForm({ ...form, playState: value as GamePlayState })}
                options={GAME_ADD_STATES.map((s) => ({
                  value: s,
                  label: t(GAME_ADD_MESSAGE[s]),
                }))}
              />
            ) : (
              <Select
                id="m-status"
                value={form.trackingState}
                onChange={(value) => setForm({ ...form, trackingState: value as TrackingState })}
                options={TRACKING_STATES.map((s) => ({
                  value: s,
                  label: t(TRACKING_MESSAGE[s]),
                }))}
              />
            )}
          </div>
        </div>
        <div className="field">
          <label htmlFor="m-genres">{t('genresOptional')}</label>
          <input
            id="m-genres"
            value={form.genres}
            onChange={(e) => setForm({ ...form, genres: e.target.value })}
            placeholder="Drama, Comedy"
          />
          <span className="hint">{t('genresHint')}</span>
        </div>
        <div className="field">
          <label htmlFor="m-poster">{t('posterUrlOptional')}</label>
          <input
            id="m-poster"
            value={form.posterUrl}
            onChange={(e) => setForm({ ...form, posterUrl: e.target.value })}
            placeholder="https://…"
          />
        </div>
        <div className="field">
          <label htmlFor="m-overview">{t('overview')}</label>
          <textarea
            id="m-overview"
            value={form.overview}
            onChange={(e) => setForm({ ...form, overview: e.target.value })}
          />
        </div>
        <button className="btn primary" type="submit">
          {t('addToLibrary')}
        </button>
      </form>
    </section>
  );
}
