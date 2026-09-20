import { useEffect, useRef, useState } from 'react';
import type {
  GamePlayState,
  LibraryItem,
  PlayMode,
  RelatedTitle,
  TrackingState,
} from '../domain/types';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { useAllItems } from '../hooks/useLibrary';
import { libraryRepository } from '../db/repository';
import { CloseIcon } from './icons';
import { ExpandableText } from './ExpandableText';
import { Metric } from './Metric';
import { Select } from './Select';
import type { EpisodeInfo } from '../providers/types';
import { buildLibraryItem, TRACKING_STATES } from '../domain/media';
import {
  OWNED_PLAY_STATES,
  applyGamePlayState,
  applyOwnership,
  communityBeatenPercent,
  deriveGamePlayState,
  deriveOwnership,
  preferredPlatform,
} from '../domain/game';
import { estimatedHours, hoursProgressPercent } from '../domain/picker';
import {
  advanceEpisode,
  catchUpToLatest,
  clampTvProgress,
  episodeCountForSeason,
  maxSeasonNumber,
  moviePercent,
  saveWatchPosition,
  setTrackingState,
  startRewatch,
  logWatchToday,
  watchUpToEpisode,
} from '../domain/progress';
import { deriveTvStatus } from '../domain/tvStatus';
import { libraryPathFor } from '../domain/activity';
import { canonicalizeWatchProvider } from '../domain/watchProviders';
import { displayPosterUrl } from '../domain/covers';
import { isAnime } from '../domain/anime';
import { buildAnimeWatchOrder, type WatchOrderEntry } from '../domain/animeMovies';
import {
  displayEpisodeNumber,
  displaySeasonForProgress,
  displaySeasonsFor,
  episodeInDisplaySeason,
  type DisplaySeason,
} from '../domain/animeSeasons';
import { downloadShareCard } from '../utils/shareCard';
import { useI18n } from '../i18n/useI18n';
import {
  GAME_PLAY_MESSAGE,
  OWNERSHIP_MESSAGE,
  PLAY_MODE_MESSAGE,
  TRACKING_MESSAGE,
} from '../i18n/messages';
import { EpisodePeek } from './EpisodePeek';
import { CoverArt } from './CoverArt';
import {
  formatDate,
  formatHours,
  formatPosition,
  formatReleaseLabel,
  formatShortDate,
  isFutureDate,
  parsePosition,
} from '../utils/time';
import { formatNowEpisodeLine, truncateAtWord } from '../utils/text';
import {
  episodePageCount,
  episodePageForNumber,
  episodePageRange,
  sliceEpisodePage,
} from '../domain/episodes';
import type { MessageKey, MessageVars } from '../i18n/messages';

type Translate = (key: MessageKey, vars?: MessageVars) => string;

function WatchOrderChips({
  entries,
  movieInLibrary,
  addingRelatedId,
  onAdd,
  t,
}: {
  entries: WatchOrderEntry[];
  movieInLibrary: (providerId: string) => boolean;
  addingRelatedId: string | null;
  onAdd: (entry: Extract<WatchOrderEntry, { kind: 'movie' }>) => void;
  t: Translate;
}) {
  return (
    <div className="watch-order">
      <span className="metric-label">{t('watchOrderTitle')}</span>
      <div className="watch-order-flow">
        {entries.map((entry, index) => (
          <div key={entry.key} className={`watch-order-chip ${entry.kind}`}>
            <span className="watch-order-idx">{index + 1}</span>
            <span className="watch-order-chip-label" title={entry.label}>
              {truncateAtWord(entry.label, 28)}
            </span>
            {entry.kind === 'movie' ? (
              movieInLibrary(entry.related.providerId) ? (
                <span className="chip quiet">{t('inLibrary')}</span>
              ) : (
                <button
                  type="button"
                  className="btn sm"
                  disabled={addingRelatedId === entry.related.providerId}
                  aria-label={t('addMovie')}
                  onClick={() => onAdd(entry)}
                >
                  {t('addMovie')}
                </button>
              )
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

interface Props {
  item: LibraryItem;
  onClose: () => void;
  onChange: (changes: Partial<LibraryItem>) => void;
  onRemove: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  refreshError?: string;
}

type TrackTab = 'progress' | 'details';

export function DetailPanel({
  item,
  onClose,
  onChange,
  onRemove,
  onRefresh,
  refreshing,
  refreshError,
}: Props) {
  const { registry, settings } = useSettings();
  const { t } = useI18n();
  const libraryItems = useAllItems() ?? [];
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [trackTab, setTrackTab] = useState<TrackTab>('progress');
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState('');
  const [relatedFlash, setRelatedFlash] = useState('');
  const [addingRelatedId, setAddingRelatedId] = useState<string | null>(null);
  const [showSpecials, setShowSpecials] = useState(
    settings.hideSpecials === false || (item.progress?.seasonNumber ?? 1) === 0,
  );
  const [positionText, setPositionText] = useState(
    formatPosition(item.progress?.positionSeconds).replace('--:--', ''),
  );
  const [episodeSeason, setEpisodeSeason] = useState<number>(item.progress?.seasonNumber ?? 1);
  const [browseId, setBrowseId] = useState('');
  const [episodePage, setEpisodePage] = useState(0);
  const [episodeCache, setEpisodeCache] = useState<Record<number, EpisodeInfo[]>>({});
  const [episodesLoading, setEpisodesLoading] = useState(false);

  const isTmdbTv = item.mediaType === 'tv' && item.provider === 'tmdb' && Boolean(item.providerId);
  const episodes = episodeCache[episodeSeason];
  const progressSeason = item.progress?.seasonNumber ?? 1;
  const nowEpisodes = episodeCache[progressSeason] ?? episodes;

  useEffect(() => {
    if (!isTmdbTv || !registry.tmdb.isConfigured()) {
      return;
    }
    if (episodeCache[episodeSeason]) {
      setEpisodesLoading(false);
      return;
    }
    let active = true;
    setEpisodesLoading(true);
    registry.tmdb
      .getSeasonEpisodes(item.providerId!, episodeSeason)
      .then((eps) => {
        if (active) {
          setEpisodeCache((prev) => ({ ...prev, [episodeSeason]: eps }));
        }
      })
      .catch(() => {
        if (active) {
          setEpisodeCache((prev) => {
            const next = { ...prev };
            delete next[episodeSeason];
            return next;
          });
        }
      })
      .finally(() => {
        if (active) setEpisodesLoading(false);
      });
    return () => {
      active = false;
    };
    // episodeCache is read only to skip duplicate fetches for a season already loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTmdbTv, item.providerId, episodeSeason, registry]);

  useEffect(() => {
    if (!isTmdbTv || !registry.tmdb.isConfigured() || !item.providerId) return;
    const mega = new Set<number>();
    for (const season of item.metadata.seasonEpisodeCounts ?? []) {
      if (season.season > 0 && season.episodes >= 40) mega.add(season.season);
    }
    for (const slice of item.metadata.seasonSlices ?? []) {
      mega.add(slice.tmdbSeason);
    }
    let cancelled = false;
    for (const season of mega) {
      if (season === episodeSeason) continue;
      registry.tmdb
        .getSeasonEpisodes(item.providerId, season)
        .then((eps) => {
          if (cancelled) return;
          setEpisodeCache((prev) => (prev[season] ? prev : { ...prev, [season]: eps }));
        })
        .catch(() => {
          /* keep whatever is already cached */
        });
    }
    return () => {
      cancelled = true;
    };
  }, [
    isTmdbTv,
    item.providerId,
    item.metadata.seasonEpisodeCounts,
    item.metadata.seasonSlices,
    episodeSeason,
    registry,
  ]);

  useEffect(() => {
    setTrackTab('progress');
    setEpisodeSeason(item.progress?.seasonNumber ?? 1);
    setBrowseId('');
    setEpisodePage(0);
    setConfirmRemove(false);
    setShareError('');
    setRelatedFlash('');
    setShowSpecials(settings.hideSpecials === false || (item.progress?.seasonNumber ?? 1) === 0);
  }, [item.localId, item.progress?.seasonNumber, settings.hideSpecials]);

  useEffect(() => {
    setEpisodeCache({});
  }, [item.localId]);

  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    panel?.querySelector<HTMLElement>('.panel-close')?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const focusables = panel.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.body.classList.add('modal-open');
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('modal-open');
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, []);

  const { metadata } = item;
  const poster = displayPosterUrl(metadata);
  const dateLabel =
    item.mediaType === 'movie' || metadata.releaseState === 'upcoming'
      ? formatReleaseLabel(metadata.releaseDate, 'full')
      : formatReleaseLabel(metadata.releaseDate, 'year');
  const tvStatus = deriveTvStatus(item);
  const showOriginal =
    metadata.originalTitle && metadata.originalTitle !== metadata.title
      ? metadata.originalTitle
      : undefined;
  const providers = [
    ...new Set((metadata.watchProviders ?? []).map(canonicalizeWatchProvider)),
  ].slice(0, 3);

  const setProgress = (patch: Partial<NonNullable<LibraryItem['progress']>>) => {
    onChange({ progress: { ...item.progress, ...patch } });
  };
  const setGame = (patch: Partial<NonNullable<LibraryItem['game']>>) => {
    if (!item.game) return;
    onChange({ game: { ...item.game, ...patch } });
  };

  const episodeTitleFor = (season?: number, ep?: number): string | undefined => {
    if (season === undefined || ep === undefined) return undefined;
    const list = episodeCache[season];
    return list?.find((e) => e.seasonNumber === season && e.episodeNumber === ep)?.name;
  };

  const liveMaxFor = (season: number | undefined): number | undefined => {
    if (season === undefined) return undefined;
    const list = episodeCache[season];
    if (!list || list.length === 0) return undefined;
    return Math.max(...list.map((e) => e.episodeNumber));
  };

  const handleNextEpisode = () => {
    const currentSeason = item.progress?.seasonNumber ?? 1;
    const liveCount = liveMaxFor(currentSeason);
    const changes = advanceEpisode(item, liveCount);
    const nextSeason = changes.progress?.seasonNumber;
    if (nextSeason !== undefined && nextSeason !== episodeSeason) {
      setEpisodeSeason(nextSeason);
    }
    const title = episodeTitleFor(nextSeason, changes.progress?.episodeNumber);
    setBrowseId('');
    onChange({ ...changes, progress: { ...changes.progress, episodeTitle: title } });
  };

  const setSeasonEpisode = (season: number | undefined, episode: number | undefined) => {
    const liveCount = liveMaxFor(season);
    const clamped = clampTvProgress(item, season, episode, liveCount);
    if (clamped.seasonNumber !== undefined && clamped.seasonNumber !== episodeSeason) {
      setEpisodeSeason(clamped.seasonNumber);
    }
    onChange({
      progress: {
        ...item.progress,
        seasonNumber: clamped.seasonNumber,
        episodeNumber: clamped.episodeNumber,
        episodeTitle: episodeTitleFor(clamped.seasonNumber, clamped.episodeNumber),
      },
    });
  };

  const setToEpisode = (ep: EpisodeInfo) => {
    onChange({
      trackingState: item.trackingState === 'completed' ? 'completed' : 'active',
      startedAt: item.startedAt ?? new Date().toISOString(),
      progress: {
        ...item.progress,
        seasonNumber: ep.seasonNumber,
        episodeNumber: ep.episodeNumber,
        episodeTitle: ep.name,
        positionSeconds: 0,
      },
    });
  };

  const seasonCount = Math.max(
    1,
    maxSeasonNumber(item) ?? metadata.totalSeasons ?? item.progress?.seasonNumber ?? 1,
  );
  const hasSpecials = (item.metadata.seasonEpisodeCounts ?? []).some((s) => s.season === 0);
  const liveBySeason = Object.fromEntries(
    Object.entries(episodeCache).map(([key, list]) => [Number(key), list]),
  );
  const displays = displaySeasonsFor({
    seasons: item.metadata.seasonEpisodeCounts ?? [],
    slices: item.metadata.seasonSlices,
    liveBySeason,
    anime: isAnime(item),
    showSpecials,
    fallbackSeasonCount: seasonCount,
  });
  const progressDisplay = displaySeasonForProgress(
    displays,
    item.progress?.seasonNumber ?? 1,
    item.progress?.episodeNumber ?? 1,
  );
  const activeDisplay =
    displays.find((d) => d.id === browseId) ??
    progressDisplay ??
    displays.find((d) => d.tmdbSeason === episodeSeason) ??
    displays[0];
  const visibleEpisodes = (episodes ?? []).filter((ep) =>
    activeDisplay ? episodeInDisplaySeason(ep.episodeNumber, activeDisplay) : true,
  );
  const pageCount = episodePageCount(visibleEpisodes.length);
  const safePage = Math.min(episodePage, pageCount - 1);
  const pagedEpisodes = sliceEpisodePage(visibleEpisodes, safePage);

  useEffect(() => {
    if (
      progressDisplay &&
      activeDisplay &&
      progressDisplay.id === activeDisplay.id &&
      visibleEpisodes.length > 0
    ) {
      setEpisodePage(
        episodePageForNumber(
          displayEpisodeNumber(item.progress?.episodeNumber ?? 1, activeDisplay),
        ),
      );
    } else {
      setEpisodePage(0);
    }
    // Keep the user's page while they click chips on the same season.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDisplay?.id, visibleEpisodes.length, item.localId]);

  const realDisplays = displays.filter((d) => d.tmdbSeason > 0);
  const seasonPillLabel = (display: DisplaySeason) => {
    if (display.tmdbSeason === 0) return 'Sp';
    const idx = realDisplays.findIndex((d) => d.id === display.id);
    return String(idx >= 0 ? idx + 1 : display.tmdbSeason);
  };
  const seasonFullLabel = (display: DisplaySeason | undefined) =>
    display?.label ?? (display?.tmdbSeason === 0 ? 'Specials' : `Season ${episodeSeason}`);
  const currentSeason = item.progress?.seasonNumber ?? 1;
  const liveEpisodeMax = liveMaxFor(currentSeason);
  const maxEpisodeThisSeason = liveEpisodeMax ?? episodeCountForSeason(item, currentSeason);
  const atLastKnownEpisode =
    maxSeasonNumber(item) !== undefined &&
    maxEpisodeThisSeason !== undefined &&
    currentSeason >= (maxSeasonNumber(item) ?? currentSeason) &&
    (item.progress?.episodeNumber ?? 1) >= maxEpisodeThisSeason;

  const playState = item.mediaType === 'game' ? deriveGamePlayState(item) : undefined;
  const ownership = item.mediaType === 'game' ? deriveOwnership(item) : undefined;
  const platformChoices = (() => {
    const listed = item.metadata.platforms ?? [];
    const preferred = preferredPlatform(listed);
    const rest = listed.filter((p) => p !== preferred);
    const extra =
      item.game?.platform && !listed.includes(item.game.platform) ? [item.game.platform] : [];
    const unique = [preferred, ...rest, ...extra].filter(Boolean);
    return unique.filter((p, i) => unique.indexOf(p) === i);
  })();
  const hourTarget = estimatedHours(item);
  const hourPct = hoursProgressPercent(item);
  const beatenShare = communityBeatenPercent(item.metadata.communityStatusCounts);

  const [fetchingLength, setFetchingLength] = useState(false);
  const [lengthError, setLengthError] = useState<string | undefined>();

  const fetchLength = async () => {
    if (!item.game) return;
    setFetchingLength(true);
    setLengthError(undefined);
    try {
      const est = await registry.gameLength.getEstimate(metadata.title);
      if (est) onChange({ game: { ...item.game, lengthEstimate: est } });
      else setLengthError('No time-to-beat data found for this title.');
    } catch (e) {
      setLengthError(e instanceof Error ? e.message : 'Could not fetch time to beat.');
    } finally {
      setFetchingLength(false);
    }
  };

  const estimate = item.game?.lengthEstimate;
  const lengthLine = estimate
    ? [
        formatHours(estimate.fastEstimateSeconds) &&
          `Fast: ${formatHours(estimate.fastEstimateSeconds)}`,
        formatHours(estimate.normalEstimateSeconds) &&
          `Normal: ${formatHours(estimate.normalEstimateSeconds)}`,
        formatHours(estimate.completionistEstimateSeconds) &&
          `100%: ${formatHours(estimate.completionistEstimateSeconds)}`,
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  const currentEpisode =
    nowEpisodes?.find(
      (ep) =>
        ep.seasonNumber === (item.progress?.seasonNumber ?? 1) &&
        ep.episodeNumber === (item.progress?.episodeNumber ?? 1),
    ) ?? undefined;
  const currentEpisodeTitle =
    item.progress?.episodeTitle ??
    currentEpisode?.name ??
    episodeTitleFor(item.progress?.seasonNumber, item.progress?.episodeNumber);
  const currentAirDate = currentEpisode?.airDate;
  const currentUnreleased = isFutureDate(currentAirDate);

  const browseSeason = (display: DisplaySeason) => {
    setBrowseId(display.id);
    setEpisodeSeason(display.tmdbSeason);
    setEpisodePage(0);
  };

  const movieInLibrary = (providerId: string) =>
    libraryItems.some(
      (entry) =>
        entry.mediaType === 'movie' && entry.provider === 'tmdb' && entry.providerId === providerId,
    );

  const addRelatedMovie = async (related: RelatedTitle) => {
    if (movieInLibrary(related.providerId) || addingRelatedId) return;
    setAddingRelatedId(related.providerId);
    setRelatedFlash('');
    try {
      const existing = await libraryRepository.findByProvider('tmdb', related.providerId, 'movie');
      if (existing) {
        setRelatedFlash(t('alreadyInLibrary'));
        return;
      }
      let relatedMeta = {
        title: related.title,
        originalTitle: related.originalTitle,
        posterUrl: related.posterUrl,
        genres: ['Animation'] as string[],
        releaseDate: related.releaseDate,
        releaseState: related.releaseDate
          ? new Date(related.releaseDate).getTime() <= Date.now()
            ? ('released' as const)
            : ('upcoming' as const)
          : ('unknown' as const),
      };
      try {
        const full = await registry.tmdb.getDetails(related.providerId, 'movie');
        relatedMeta = {
          ...relatedMeta,
          ...full,
          genres: full.genres.length ? full.genres : relatedMeta.genres,
          posterUrl: full.posterUrl ?? relatedMeta.posterUrl,
        };
      } catch {
        // Search metadata is enough to add.
      }
      await libraryRepository.add(
        buildLibraryItem({
          mediaType: 'movie',
          provider: 'tmdb',
          providerId: related.providerId,
          metadata: relatedMeta,
          trackingState: 'planned',
        }),
      );
      setRelatedFlash(t('relatedAdded', { title: related.title }));
    } catch (err) {
      setRelatedFlash(err instanceof Error ? err.message : t('searchFailed'));
    } finally {
      setAddingRelatedId(null);
    }
  };

  const watchOrder =
    isAnime(item) && item.mediaType === 'tv'
      ? buildAnimeWatchOrder(realDisplays, metadata.relatedTitles ?? [])
      : [];

  const positionField = (
    <Metric label={t('positionLabel')}>
      <input
        id="position"
        placeholder="MM:SS"
        value={positionText}
        onChange={(e) => setPositionText(e.target.value)}
        onBlur={() => {
          const secs = parsePosition(positionText);
          if (secs === undefined) setProgress({ positionSeconds: undefined });
          else onChange(saveWatchPosition(item, secs));
        }}
      />
    </Metric>
  );

  const notesField = (
    <div className="field notes-field">
      <label htmlFor="notes">{t('notes')}</label>
      <textarea
        id="notes"
        value={item.notes ?? ''}
        onChange={(e) => onChange({ notes: e.target.value })}
      />
    </div>
  );

  const ratingTags = (
    <>
      <div className="metric-grid">
        <Metric label={t('ratingLabel')}>
          <input
            id="rating"
            aria-label={t('ratingLabel')}
            type="number"
            min={0}
            max={10}
            step={0.5}
            value={item.personalRating ?? ''}
            onChange={(e) =>
              onChange({
                personalRating: e.target.value ? Number(e.target.value) : undefined,
              })
            }
          />
        </Metric>
        <Metric label={t('tagsLabel')}>
          <input
            id="tags"
            value={item.tags.join(', ')}
            onChange={(e) =>
              onChange({
                tags: e.target.value
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean),
              })
            }
            placeholder={t('tagsPlaceholder')}
          />
        </Metric>
      </div>
      {item.tags.length > 0 ? (
        <div className="chip-cloud">
          {item.tags.map((tag) => (
            <Link
              key={tag}
              className="chip clickable"
              to={`/collections?tag=${encodeURIComponent(tag)}`}
            >
              {tag}
            </Link>
          ))}
        </div>
      ) : null}
    </>
  );

  const detailActions = (
    <>
      {refreshError ? <div className="notice error">{refreshError}</div> : null}
      {shareError ? <div className="notice error">{shareError}</div> : null}
      <div className="now-actions">
        <button
          type="button"
          className="btn sm"
          disabled={sharing}
          onClick={() => {
            setSharing(true);
            setShareError('');
            void downloadShareCard(item)
              .catch(() => setShareError(t('shareFailed')))
              .finally(() => setSharing(false));
          }}
        >
          {sharing ? t('sharing') : t('shareCard')}
        </button>
        {onRefresh && item.provider !== 'manual' ? (
          <button type="button" className="btn sm" onClick={onRefresh} disabled={refreshing}>
            {refreshing ? t('refreshing') : t('refresh')}
          </button>
        ) : null}
        {!confirmRemove ? (
          <button type="button" className="btn sm danger" onClick={() => setConfirmRemove(true)}>
            {t('remove')}
          </button>
        ) : (
          <>
            <button type="button" className="btn sm danger" onClick={onRemove}>
              {t('confirm')}
            </button>
            <button type="button" className="btn sm ghost" onClick={() => setConfirmRemove(false)}>
              {t('cancel')}
            </button>
          </>
        )}
      </div>
    </>
  );

  const detailsBody = (
    <div className={`panel-details ${item.mediaType}`}>
      {item.mediaType === 'game' || !metadata.overview ? null : watchOrder.length > 1 ? (
        <p className="overview compact">
          {truncateAtWord(metadata.overview.replace(/\s+/g, ' ').trim(), 180)}
        </p>
      ) : (
        <ExpandableText className="overview" text={metadata.overview} collapsedChars={240} />
      )}
      {ratingTags}
      {item.mediaType === 'tv' && isTmdbTv ? positionField : null}
      {relatedFlash ? (
        <div className="notice success" role="status">
          {relatedFlash}
        </div>
      ) : null}
      {watchOrder.length > 1 ? (
        <WatchOrderChips
          entries={watchOrder}
          movieInLibrary={movieInLibrary}
          addingRelatedId={addingRelatedId}
          onAdd={(entry) => void addRelatedMovie(entry.related)}
          t={t}
        />
      ) : null}

      {item.mediaType === 'game' && item.game ? (
        <>
          <div className="metric-grid">
            <Select
              id="playmode"
              label={t('playModeLabel')}
              value={item.game.playMode}
              onChange={(value) => setGame({ playMode: value as PlayMode })}
              options={(Object.keys(PLAY_MODE_MESSAGE) as PlayMode[]).map((mode) => ({
                value: mode,
                label: t(PLAY_MODE_MESSAGE[mode]),
              }))}
            />
            {platformChoices.length > 0 ? (
              <Select
                id="platform"
                label={t('platformLabel')}
                value={item.game.platform ?? preferredPlatform(item.metadata.platforms)}
                onChange={(value) => setGame({ platform: value || undefined })}
                options={platformChoices.map((p) => ({ value: p, label: p }))}
              />
            ) : null}
          </div>
          {lengthLine ? <p className="hint">{lengthLine}</p> : null}
          <button type="button" className="btn sm" onClick={fetchLength} disabled={fetchingLength}>
            {fetchingLength ? t('fetchingLength') : t('fetchLength')}
          </button>
          {lengthError ? <div className="notice">{lengthError}</div> : null}
          {(item.metadata.developers?.length ||
            item.metadata.metacritic != null ||
            beatenShare !== undefined) && (
            <div className="detail-grid game-facts">
              {item.metadata.developers?.length ? (
                <div className="kv">
                  <div className="k">Studio</div>
                  <div className="v">{item.metadata.developers.join(', ')}</div>
                </div>
              ) : null}
              {item.metadata.metacritic != null ? (
                <div className="kv">
                  <div className="k">Metacritic</div>
                  <div className="v">{item.metadata.metacritic}</div>
                </div>
              ) : null}
              {beatenShare !== undefined ? (
                <div className="kv">
                  <div className="k">RAWG beaten</div>
                  <div className="v">{beatenShare}%</div>
                </div>
              ) : null}
            </div>
          )}
          {(item.metadata.websiteUrl || (item.metadata.storeLinks ?? []).some((l) => l.url)) && (
            <div className="now-actions">
              {item.metadata.websiteUrl ? (
                <a
                  className="btn sm"
                  href={item.metadata.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {t('officialSite')}
                </a>
              ) : null}
              {(item.metadata.storeLinks ?? [])
                .filter((link) => link.url)
                .slice(0, 2)
                .map((link) => (
                  <a
                    key={`${link.name}-${link.url}`}
                    className="btn sm"
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {link.name}
                  </a>
                ))}
            </div>
          )}
        </>
      ) : null}

      {item.mediaType === 'game' ? null : notesField}
      {detailActions}
    </div>
  );

  return (
    <div
      className="overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={metadata.title}
    >
      <div className="panel" ref={panelRef} onClick={(e) => e.stopPropagation()}>
        <div className="panel-cinema">
          <div
            className="backdrop"
            style={
              metadata.backdropUrl || poster
                ? { backgroundImage: `url(${metadata.backdropUrl ?? poster})` }
                : { background: 'linear-gradient(135deg, var(--bg-3), var(--bg-1))' }
            }
          >
            <div className="panel-cinema-copy">
              {poster ? (
                <div className="panel-poster" aria-hidden>
                  <CoverArt metadata={metadata} mediaType={item.mediaType} />
                </div>
              ) : null}
              <div className="panel-hero-copy">
                <h2>{metadata.title}</h2>
                {showOriginal ? <div className="panel-original">{showOriginal}</div> : null}
                <div className="card-meta panel-hero-meta">
                  {dateLabel ? <span>{dateLabel}</span> : null}
                  {dateLabel && metadata.genres[0] ? <span aria-hidden>·</span> : null}
                  {metadata.genres[0] ? <span>{metadata.genres[0]}</span> : null}
                  {metadata.releaseState === 'upcoming' ? (
                    <span className="badge upcoming">{t('upcomingBadge')}</span>
                  ) : null}
                </div>
                {providers.length > 0 ? (
                  <div className="watch-providers" aria-label={t('whereToWatch')}>
                    {providers.map((name) => (
                      <Link
                        className="chip clickable"
                        key={name}
                        to={`${libraryPathFor(item.mediaType)}?watch=${encodeURIComponent(name)}`}
                      >
                        {name}
                      </Link>
                    ))}
                  </div>
                ) : null}
                {metadata.collectionId && metadata.collectionName ? (
                  <Link
                    className="chip clickable"
                    to={`/collections?set=${encodeURIComponent(metadata.collectionId)}`}
                  >
                    {metadata.collectionName}
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="panel-track">
          <div className="panel-track-head">
            <div className="panel-tabs" role="tablist" aria-label={t('titleDetails')}>
              <button
                type="button"
                role="tab"
                aria-selected={trackTab === 'progress'}
                className={trackTab === 'progress' ? 'active' : ''}
                onClick={() => setTrackTab('progress')}
              >
                {t('progress')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={trackTab === 'details'}
                className={trackTab === 'details' ? 'active' : ''}
                onClick={() => setTrackTab('details')}
              >
                {t('detailsTab')}
              </button>
            </div>
            <button
              type="button"
              className="panel-close"
              onClick={onClose}
              aria-label={t('closeDetails')}
            >
              <CloseIcon />
            </button>
          </div>

          {trackTab === 'details' ? (
            detailsBody
          ) : (
            <div className="panel-progress">
              {tvStatus.waiting ? <div className="notice warn">{tvStatus.label}</div> : null}

              {item.mediaType !== 'game' ? (
                <Select
                  id="tracking"
                  label={t('statusLabel')}
                  value={item.trackingState}
                  onChange={(value) => onChange(setTrackingState(item, value as TrackingState))}
                  options={TRACKING_STATES.map((s) => ({
                    value: s,
                    label: t(TRACKING_MESSAGE[s]),
                  }))}
                />
              ) : null}

              {item.mediaType === 'tv' ? (
                <>
                  <div className="now-strip">
                    <div className="now-strip-copy">
                      <div className="metric-label">{t('now')}</div>
                      <div className="metric-value">
                        {formatNowEpisodeLine(
                          progressDisplay?.label ?? t('seasonN', { n: currentSeason }),
                          displayEpisodeNumber(item.progress?.episodeNumber ?? 1, progressDisplay),
                          currentEpisodeTitle,
                        )}
                      </div>
                      {currentAirDate ? (
                        <div className={`metric-hint ${currentUnreleased ? 'unreleased' : ''}`}>
                          {currentUnreleased ? `${t('airs')} ` : `${t('aired')} `}
                          {formatDate(currentAirDate)}
                        </div>
                      ) : null}
                    </div>
                    <div className="now-actions">
                      <button
                        type="button"
                        className="btn sm"
                        onClick={handleNextEpisode}
                        disabled={atLastKnownEpisode}
                      >
                        {t('nextEpisodeBtn')}
                      </button>
                      {item.metadata.lastAiredSeason !== undefined ? (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => onChange(catchUpToLatest(item))}
                        >
                          {t('catchUp')}
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {displays.length <= 12 ? (
                    <div className="season-pills" role="listbox" aria-label={t('seasonLabel')}>
                      {displays.map((display) => (
                        <button
                          key={display.id}
                          type="button"
                          role="option"
                          aria-selected={activeDisplay?.id === display.id}
                          className={`season-pill ${activeDisplay?.id === display.id ? 'active' : ''}`}
                          onClick={() => browseSeason(display)}
                        >
                          {seasonPillLabel(display)}
                        </button>
                      ))}
                      {hasSpecials ? (
                        <button
                          type="button"
                          className="btn ghost sm season-specials"
                          onClick={() => {
                            const next = !showSpecials;
                            setShowSpecials(next);
                            if (!next && episodeSeason === 0 && realDisplays[0]) {
                              browseSeason(realDisplays[0]);
                            }
                          }}
                        >
                          {showSpecials ? t('hideSpecialsAction') : t('showSpecials')}
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="season-pills">
                      <Select
                        ariaLabel="Season"
                        value={activeDisplay?.id ?? ''}
                        onChange={(value) => {
                          const next = displays.find((d) => d.id === value);
                          if (next) browseSeason(next);
                        }}
                        options={displays.map((display) => ({
                          value: display.id,
                          label: seasonFullLabel(display),
                        }))}
                      />
                      {hasSpecials ? (
                        <button
                          type="button"
                          className="btn ghost sm season-specials"
                          onClick={() => {
                            const next = !showSpecials;
                            setShowSpecials(next);
                            if (!next && episodeSeason === 0 && realDisplays[0]) {
                              browseSeason(realDisplays[0]);
                            }
                          }}
                        >
                          {showSpecials ? t('hideSpecialsAction') : t('showSpecials')}
                        </button>
                      ) : null}
                    </div>
                  )}

                  {isTmdbTv ? (
                    <div className="episode-block">
                      <div className="episode-tools">
                        <span className="metric-label">
                          {seasonFullLabel(activeDisplay)}
                          {visibleEpisodes.length ? ` · ${visibleEpisodes.length}` : ''}
                        </span>
                        {pageCount > 1 ? (
                          <div
                            className="episode-pages"
                            role="navigation"
                            aria-label={t('episodePages')}
                          >
                            {Array.from({ length: pageCount }, (_, i) => {
                              const range = episodePageRange(i, visibleEpisodes.length);
                              return (
                                <button
                                  key={i}
                                  type="button"
                                  className={`episode-page ${i === safePage ? 'active' : ''}`}
                                  aria-current={i === safePage ? 'page' : undefined}
                                  aria-label={t('episodesRange', {
                                    start: range.start,
                                    end: range.end,
                                  })}
                                  onClick={() => setEpisodePage(i)}
                                >
                                  {range.start}–{range.end}
                                </button>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>
                      {episodesLoading ? (
                        <div className="skeleton" style={{ height: 72 }} />
                      ) : visibleEpisodes.length > 0 ? (
                        <div
                          className="episode-grid"
                          role="listbox"
                          aria-label={t('episodesLabel')}
                        >
                          {pagedEpisodes.map((ep) => {
                            const current =
                              item.progress?.seasonNumber === ep.seasonNumber &&
                              item.progress?.episodeNumber === ep.episodeNumber;
                            const watched =
                              (item.progress?.seasonNumber ?? 1) > ep.seasonNumber ||
                              ((item.progress?.seasonNumber ?? 1) === ep.seasonNumber &&
                                (item.progress?.episodeNumber ?? 1) > ep.episodeNumber);
                            const unreleased = isFutureDate(ep.airDate);
                            const shortDate = formatShortDate(ep.airDate);
                            const airLabel = ep.airDate
                              ? `${unreleased ? 'airs' : 'aired'} ${formatDate(ep.airDate)}`
                              : 'air date unknown';
                            return (
                              <EpisodePeek
                                key={ep.episodeNumber}
                                ep={ep}
                                current={current}
                                watched={watched}
                                displayNumber={displayEpisodeNumber(
                                  ep.episodeNumber,
                                  activeDisplay,
                                )}
                                unreleased={unreleased}
                                shortDate={shortDate}
                                airLabel={airLabel}
                                watchLabel={t('watchedUpTo')}
                                onSelect={() => setToEpisode(ep)}
                                onWatchUpTo={() =>
                                  onChange(
                                    watchUpToEpisode(
                                      item,
                                      ep.seasonNumber,
                                      ep.episodeNumber,
                                      ep.name,
                                    ),
                                  )
                                }
                              />
                            );
                          })}
                        </div>
                      ) : (
                        <div className="notice">{t('noEpisodeData')}</div>
                      )}
                    </div>
                  ) : (
                    <div className="metric-grid">
                      <Metric
                        label={t('episodeLabel')}
                        hint={
                          maxEpisodeThisSeason
                            ? `Season ${currentSeason} has ${maxEpisodeThisSeason}`
                            : undefined
                        }
                      >
                        <input
                          id="episode"
                          type="number"
                          min={1}
                          max={maxEpisodeThisSeason}
                          value={item.progress?.episodeNumber ?? ''}
                          onChange={(e) =>
                            setSeasonEpisode(
                              item.progress?.seasonNumber,
                              e.target.value === '' ? undefined : Number(e.target.value),
                            )
                          }
                        />
                      </Metric>
                      {positionField}
                    </div>
                  )}

                  {item.trackingState === 'completed' ? (
                    <div className="now-actions">
                      <button
                        type="button"
                        className="btn sm primary"
                        onClick={() => onChange(logWatchToday(item))}
                      >
                        {t('logRewatch')}
                      </button>
                      <button
                        type="button"
                        className="btn sm ghost"
                        onClick={() => onChange(startRewatch(item))}
                      >
                        {t('startOver')}
                      </button>
                    </div>
                  ) : null}
                </>
              ) : null}

              {item.mediaType === 'movie' ? (
                <>
                  <div className="metric-grid">
                    {positionField}
                    <Metric
                      label={t('runtimeLabel')}
                      hint={
                        moviePercent(item) !== undefined
                          ? t('percentWatched', { n: moviePercent(item) ?? 0 })
                          : undefined
                      }
                    >
                      {metadata.runtimeMinutes ? `${metadata.runtimeMinutes} min` : '—'}
                    </Metric>
                  </div>
                  {item.trackingState === 'completed' ? (
                    <div className="now-actions">
                      <button
                        type="button"
                        className="btn sm primary"
                        onClick={() => onChange(logWatchToday(item))}
                      >
                        {t('logRewatch')}
                      </button>
                      <button
                        type="button"
                        className="btn sm ghost"
                        onClick={() => onChange(startRewatch(item))}
                      >
                        {t('startOver')}
                      </button>
                    </div>
                  ) : null}
                </>
              ) : null}

              {item.mediaType === 'game' && item.game ? (
                <>
                  <div className="metric-grid">
                    <Select
                      id="ownership"
                      label={t('ownershipLabel')}
                      value={ownership === 'not-owned' ? 'not-owned' : 'owned'}
                      onChange={(value) =>
                        onChange(applyOwnership(item, value as 'owned' | 'not-owned'))
                      }
                      options={[
                        { value: 'owned', label: t(OWNERSHIP_MESSAGE.owned) },
                        { value: 'not-owned', label: t(OWNERSHIP_MESSAGE['not-owned']) },
                      ]}
                    />
                    {ownership === 'owned' ? (
                      <Select
                        id="playstate"
                        label={t('playStateLabel')}
                        value={(playState === 'wishlist' ? 'backlog' : playState) ?? 'backlog'}
                        onChange={(value) =>
                          onChange(applyGamePlayState(item, value as GamePlayState))
                        }
                        options={OWNED_PLAY_STATES.map((state) => ({
                          value: state,
                          label: t(GAME_PLAY_MESSAGE[state]),
                        }))}
                      />
                    ) : (
                      <Metric label={t('listLabel')}>{t('wantToBuy')}</Metric>
                    )}
                  </div>
                  {ownership === 'owned' ? (
                    <div className="metric-grid">
                      <Metric
                        label={t('hoursLabel')}
                        hint={
                          hourTarget
                            ? t('hoursOf', {
                                played: item.game.hoursPlayed ?? 0,
                                target: Math.round(hourTarget * 10) / 10,
                              })
                            : undefined
                        }
                      >
                        <input
                          id="hoursPlayed"
                          type="number"
                          min={0}
                          step={0.5}
                          value={item.game.hoursPlayed ?? ''}
                          onChange={(e) =>
                            setGame({
                              hoursPlayed: e.target.value ? Number(e.target.value) : undefined,
                            })
                          }
                        />
                        {hourPct !== undefined ? (
                          <div className="hours-track" aria-hidden>
                            <div className="hours-fill" style={{ width: `${hourPct}%` }} />
                          </div>
                        ) : null}
                      </Metric>
                      <Metric label={t('expectedHours')}>
                        <input
                          id="manualHours"
                          type="number"
                          min={0}
                          step={0.5}
                          value={item.game.manualExpectedHours ?? ''}
                          onChange={(e) =>
                            setGame({
                              manualExpectedHours: e.target.value
                                ? Number(e.target.value)
                                : undefined,
                            })
                          }
                        />
                      </Metric>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn primary sm"
                      onClick={() => onChange(applyOwnership(item, 'owned'))}
                    >
                      {t('iOwnThisNow')}
                    </button>
                  )}
                  {playState === 'beaten' || playState === 'completionist' ? (
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => onChange(startRewatch(item))}
                    >
                      {t('newPlaythrough')}
                    </button>
                  ) : null}
                  {notesField}
                  {metadata.overview ? (
                    <p className="overview compact">
                      {truncateAtWord(metadata.overview.replace(/\s+/g, ' ').trim(), 160)}
                    </p>
                  ) : null}
                </>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
