import { useEffect, useRef, useState } from 'react';
import type { GamePlayState, LibraryItem, PlayMode, TrackingState } from '../domain/types';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { ExpandableText } from './ExpandableText';
import { CloseIcon } from './icons';
import type { EpisodeInfo } from '../providers/types';
import { TRACKING_LABELS, TRACKING_STATES } from '../domain/media';
import {
  GAME_PLAY_LABELS,
  OWNED_PLAY_STATES,
  OWNERSHIP_LABELS,
  PLAY_MODE_LABELS,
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
} from '../domain/progress';
import { deriveTvStatus } from '../domain/tvStatus';
import { isQueued, moveInQueue, queueRank, toggleQueue } from '../domain/queue';
import { libraryPathFor } from '../domain/activity';
import {
  formatDate,
  formatHours,
  formatPosition,
  formatReleaseLabel,
  parsePosition,
} from '../utils/time';
import { formatRelative } from '../utils/relativeTime';

interface Props {
  item: LibraryItem;
  onClose: () => void;
  onChange: (changes: Partial<LibraryItem>) => void;
  onRemove: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  refreshError?: string;
}

export function DetailPanel({
  item,
  onClose,
  onChange,
  onRemove,
  onRefresh,
  refreshing,
  refreshError,
}: Props) {
  const { registry } = useSettings();
  const allItems = useAllItems() ?? [];
  const { update: persist } = useLibraryActions();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [positionText, setPositionText] = useState(
    formatPosition(item.progress?.positionSeconds).replace('--:--', ''),
  );
  const [episodeSeason, setEpisodeSeason] = useState<number>(item.progress?.seasonNumber ?? 1);
  const [episodes, setEpisodes] = useState<EpisodeInfo[] | null>(null);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [showAllEpisodes, setShowAllEpisodes] = useState(false);
  const currentEpisodeRef = useRef<HTMLButtonElement>(null);

  const isTmdbTv = item.mediaType === 'tv' && item.provider === 'tmdb' && Boolean(item.providerId);

  useEffect(() => {
    if (!isTmdbTv || !registry.tmdb.isConfigured()) {
      setEpisodes(null);
      return;
    }
    let active = true;
    setEpisodesLoading(true);
    registry.tmdb
      .getSeasonEpisodes(item.providerId!, episodeSeason)
      .then((eps) => {
        if (active) setEpisodes(eps);
      })
      .catch(() => {
        if (active) setEpisodes(null);
      })
      .finally(() => {
        if (active) setEpisodesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isTmdbTv, item.providerId, episodeSeason, registry]);

  useEffect(() => {
    setShowAllEpisodes(false);
  }, [episodeSeason, item.localId]);

  useEffect(() => {
    currentEpisodeRef.current?.scrollIntoView({ block: 'nearest' });
  }, [episodes, item.progress?.episodeNumber, episodeSeason, showAllEpisodes]);

  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Focus management: focus into the dialog on open, trap Tab within it, close
  // on Escape, and restore focus to the trigger on close. Runs once per open.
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
  const dateLabel =
    item.mediaType === 'movie' || metadata.releaseState === 'upcoming'
      ? formatReleaseLabel(metadata.releaseDate, 'full')
      : formatReleaseLabel(metadata.releaseDate, 'year');
  const tvStatus = deriveTvStatus(item);
  const showOriginal =
    metadata.originalTitle && metadata.originalTitle !== metadata.title
      ? metadata.originalTitle
      : undefined;

  const setProgress = (patch: Partial<NonNullable<LibraryItem['progress']>>) => {
    onChange({ progress: { ...item.progress, ...patch } });
  };
  const setGame = (patch: Partial<NonNullable<LibraryItem['game']>>) => {
    if (!item.game) return;
    onChange({ game: { ...item.game, ...patch } });
  };

  const episodeTitleFor = (season?: number, ep?: number): string | undefined =>
    episodes?.find((e) => e.seasonNumber === season && e.episodeNumber === ep)?.name;

  const handleNextEpisode = () => {
    const currentSeason = item.progress?.seasonNumber ?? 1;
    const liveCount =
      episodes && episodes.length > 0 && episodes[0].seasonNumber === currentSeason
        ? Math.max(...episodes.map((e) => e.episodeNumber))
        : undefined;
    const changes = advanceEpisode(item, liveCount);
    const nextSeason = changes.progress?.seasonNumber;
    if (nextSeason !== undefined && nextSeason !== episodeSeason) {
      setEpisodeSeason(nextSeason);
    }
    const title = episodeTitleFor(nextSeason, changes.progress?.episodeNumber);
    onChange({ ...changes, progress: { ...changes.progress, episodeTitle: title } });
  };

  const setSeasonEpisode = (season: number | undefined, episode: number | undefined) => {
    const liveCount =
      episodes && episodes.length > 0 && season !== undefined && episodes[0].seasonNumber === season
        ? Math.max(...episodes.map((e) => e.episodeNumber))
        : undefined;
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
  const minSeason = hasSpecials ? 0 : 1;
  const seasonOptions = [
    ...(hasSpecials ? [0] : []),
    ...Array.from({ length: seasonCount }, (_, i) => i + 1),
  ];
  const currentSeason = item.progress?.seasonNumber ?? 1;
  const liveEpisodeMax =
    episodes && episodes.length > 0 && episodes[0].seasonNumber === currentSeason
      ? Math.max(...episodes.map((e) => e.episodeNumber))
      : undefined;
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

  const visibleEpisodes = (() => {
    if (!episodes || episodes.length === 0) return [];
    if (showAllEpisodes || episodes.length <= 12) return episodes;
    const idx = episodes.findIndex((e) => e.episodeNumber === item.progress?.episodeNumber);
    const start = Math.max(0, (idx < 0 ? 0 : idx) - 2);
    const end = Math.min(episodes.length, start + 10);
    return episodes.slice(start, Math.max(end, start + 1));
  })();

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

  return (
    <div
      className="overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={metadata.title}
    >
      <div className="panel" ref={panelRef} onClick={(e) => e.stopPropagation()}>
        <button className="panel-close" onClick={onClose} aria-label="Close details">
          <CloseIcon />
        </button>
        <div
          className="backdrop"
          style={
            metadata.backdropUrl || metadata.posterUrl
              ? { backgroundImage: `url(${metadata.backdropUrl ?? metadata.posterUrl})` }
              : { background: 'linear-gradient(135deg, var(--bg-3), var(--bg-1))' }
          }
        >
          <div className="panel-hero">
            {metadata.posterUrl ? (
              <div
                className="panel-poster"
                style={{ backgroundImage: `url(${metadata.posterUrl})` }}
                aria-hidden
              />
            ) : null}
            <div className="panel-hero-copy">
              <h2>{metadata.title}</h2>
              {showOriginal && <div className="panel-original">{showOriginal}</div>}
              <div className="card-meta panel-hero-meta">
                {dateLabel && <span>{dateLabel}</span>}
                <span>·</span>
                <span style={{ textTransform: 'capitalize' }}>{item.mediaType}</span>
                {metadata.releaseState === 'upcoming' && (
                  <span className="badge upcoming">Upcoming</span>
                )}
              </div>
              {metadata.genres.length > 0 && (
                <div className="genres">
                  {metadata.genres.map((g) => (
                    <span className="chip" key={g}>
                      {g}
                    </span>
                  ))}
                </div>
              )}
              <div className="panel-actions panel-hero-actions">
                <button
                  type="button"
                  className={`btn sm ${isQueued(item) ? 'primary' : ''}`}
                  aria-pressed={isQueued(item)}
                  onClick={() => onChange(toggleQueue(item, allItems))}
                >
                  {isQueued(item)
                    ? `In Up next${queueRank(item, allItems) ? ` · #${queueRank(item, allItems)}` : ''}`
                    : 'Add to Up next'}
                </button>
                {isQueued(item) ? (
                  <>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        moveInQueue(item, allItems, 'up').forEach((p) =>
                          persist(p.localId, p.changes),
                        )
                      }
                    >
                      Move up
                    </button>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() =>
                        moveInQueue(item, allItems, 'down').forEach((p) =>
                          persist(p.localId, p.changes),
                        )
                      }
                    >
                      Move down
                    </button>
                  </>
                ) : null}
                <button
                  type="button"
                  className={`btn sm ${item.favorite ? 'primary' : ''}`}
                  aria-pressed={item.favorite}
                  onClick={() => onChange({ favorite: !item.favorite })}
                >
                  {item.favorite ? 'Favorited' : 'Favorite'}
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="panel-body">
          {tvStatus.waiting && (
            <div className="notice warn" style={{ marginTop: 0, marginBottom: 14 }}>
              {tvStatus.label}
            </div>
          )}

          {item.mediaType !== 'game' && (
            <div className="field">
              <label htmlFor="tracking">Status</label>
              <select
                id="tracking"
                value={item.trackingState}
                onChange={(e) => onChange(setTrackingState(item, e.target.value as TrackingState))}
              >
                {TRACKING_STATES.map((s) => (
                  <option key={s} value={s}>
                    {TRACKING_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(item.mediaType === 'tv' || item.mediaType === 'movie') && (
            <div className="detail-grid">
              {item.mediaType === 'tv' && (
                <>
                  <div className="field" style={{ margin: 0 }}>
                    <label htmlFor="season">Season</label>
                    <input
                      id="season"
                      type="number"
                      min={minSeason}
                      max={seasonCount}
                      value={item.progress?.seasonNumber ?? ''}
                      onChange={(e) =>
                        setSeasonEpisode(
                          e.target.value === '' ? undefined : Number(e.target.value),
                          item.progress?.episodeNumber,
                        )
                      }
                    />
                    <span className="hint">
                      {seasonCount} season{seasonCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="field" style={{ margin: 0 }}>
                    <label htmlFor="episode">Episode</label>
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
                    <span className="hint">
                      {maxEpisodeThisSeason
                        ? `Season ${currentSeason} has ${maxEpisodeThisSeason} episodes`
                        : 'Episode count unknown until metadata is loaded'}
                    </span>
                  </div>
                </>
              )}
              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="position">Playback position</label>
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
              </div>
              {item.mediaType === 'movie' && metadata.runtimeMinutes && (
                <div className="kv">
                  <div className="k">Runtime</div>
                  <div className="v">
                    {metadata.runtimeMinutes} min
                    {moviePercent(item) !== undefined ? ` · ${moviePercent(item)}% watched` : ''}
                  </div>
                </div>
              )}
            </div>
          )}

          {(item.mediaType === 'tv' ||
            (item.mediaType === 'movie' && item.trackingState === 'completed')) && (
            <div className="panel-actions" style={{ marginTop: 0, marginBottom: 4 }}>
              {item.mediaType === 'tv' && (
                <>
                  <button
                    className="btn sm"
                    onClick={handleNextEpisode}
                    disabled={atLastKnownEpisode}
                    title={
                      atLastKnownEpisode
                        ? 'Already on the last episode of the last season'
                        : maxEpisodeThisSeason
                          ? 'Advance one episode; rolls into the next season after the finale'
                          : undefined
                    }
                  >
                    Next episode
                  </button>
                  {item.metadata.lastAiredSeason !== undefined && (
                    <button className="btn sm" onClick={() => onChange(catchUpToLatest(item))}>
                      Caught up to latest
                    </button>
                  )}
                </>
              )}
              {item.trackingState === 'completed' && (
                <>
                  <button className="btn sm primary" onClick={() => onChange(logWatchToday(item))}>
                    Log rewatch
                  </button>
                  <button className="btn sm ghost" onClick={() => onChange(startRewatch(item))}>
                    Start over
                  </button>
                  {(item.rewatchCount ?? 0) > 0 ? (
                    <span className="hint" style={{ alignSelf: 'center' }}>
                      {item.rewatchCount} extra watch{item.rewatchCount === 1 ? '' : 'es'} logged
                    </span>
                  ) : null}
                </>
              )}
            </div>
          )}

          {isTmdbTv && (
            <div className="section" style={{ marginTop: 12, marginBottom: 4 }}>
              <div className="section-head">
                <h2 style={{ fontSize: 16 }}>Episodes</h2>
                <div className="episode-tools">
                  <select
                    value={episodeSeason}
                    onChange={(e) => setEpisodeSeason(Number(e.target.value))}
                    style={{ width: 'auto' }}
                    aria-label="Season"
                  >
                    {seasonOptions.map((n) => (
                      <option key={n} value={n}>
                        Season {n}
                      </option>
                    ))}
                  </select>
                  {episodes && episodes.length > 12 ? (
                    <button
                      type="button"
                      className="btn ghost sm"
                      onClick={() => setShowAllEpisodes((v) => !v)}
                    >
                      {showAllEpisodes ? 'Show nearby' : `Show all ${episodes.length}`}
                    </button>
                  ) : null}
                </div>
              </div>
              {(item.progress?.seasonNumber !== undefined ||
                item.progress?.episodeNumber !== undefined) && (
                <div className="notice" style={{ marginBottom: 12 }}>
                  Now on S{item.progress?.seasonNumber ?? '?'} · E
                  {item.progress?.episodeNumber ?? '?'}
                  {item.progress?.episodeTitle ? ` — “${item.progress.episodeTitle}”` : ''}
                </div>
              )}
              {episodesLoading ? (
                <div className="skeleton" style={{ height: 140 }} />
              ) : episodes && episodes.length > 0 ? (
                <div className="episode-list">
                  {visibleEpisodes.map((ep) => {
                    const current =
                      item.progress?.seasonNumber === ep.seasonNumber &&
                      item.progress?.episodeNumber === ep.episodeNumber;
                    return (
                      <button
                        key={ep.episodeNumber}
                        ref={current ? currentEpisodeRef : undefined}
                        className={`episode-row ${current ? 'current' : ''}`}
                        onClick={() => setToEpisode(ep)}
                        title="Set as current episode"
                      >
                        <span className="ep-num">E{ep.episodeNumber}</span>
                        <span className="ep-name">{ep.name}</span>
                        <span className="ep-date">{ep.airDate ? formatDate(ep.airDate) : ''}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="notice">No episode data available for this season.</div>
              )}
              {episodes &&
              episodes.length > 12 &&
              !showAllEpisodes &&
              (item.progress?.episodeNumber ?? 1) > 3 ? (
                <button
                  type="button"
                  className="link-btn"
                  style={{ marginTop: 8 }}
                  onClick={() => setShowAllEpisodes(true)}
                >
                  Earlier episodes hidden — show all {episodes.length}
                </button>
              ) : null}
            </div>
          )}

          {metadata.overview && <ExpandableText className="overview" text={metadata.overview} />}

          {metadata.watchProviders && metadata.watchProviders.length > 0 && (
            <div className="watch-providers" aria-label="Where to watch">
              <span className="watch-label">Where to watch</span>
              {metadata.watchProviders.map((name) => (
                <Link
                  className="chip clickable"
                  key={name}
                  to={`${libraryPathFor(item.mediaType)}?watch=${encodeURIComponent(name)}`}
                >
                  {name}
                </Link>
              ))}
            </div>
          )}

          {item.mediaType === 'game' && item.game && (
            <>
              <p className="hint" style={{ marginTop: 4, marginBottom: 10 }}>
                Split games you already own from games you still want to buy. Play mode is inferred
                from RAWG tags when possible
                {item.metadata.suggestedPlayMode && item.metadata.suggestedPlayMode !== 'unknown'
                  ? ` (catalog guess: ${PLAY_MODE_LABELS[item.metadata.suggestedPlayMode]})`
                  : ''}
                .
              </p>
              <div className="detail-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="ownership">Ownership</label>
                  <select
                    id="ownership"
                    value={ownership}
                    onChange={(e) =>
                      onChange(applyOwnership(item, e.target.value as 'owned' | 'not-owned'))
                    }
                  >
                    <option value="owned">{OWNERSHIP_LABELS.owned}</option>
                    <option value="not-owned">{OWNERSHIP_LABELS['not-owned']}</option>
                  </select>
                </div>
                {ownership === 'owned' ? (
                  <div className="field" style={{ margin: 0 }}>
                    <label htmlFor="playstate">Play state</label>
                    <select
                      id="playstate"
                      value={playState === 'wishlist' ? 'backlog' : playState}
                      onChange={(e) =>
                        onChange(applyGamePlayState(item, e.target.value as GamePlayState))
                      }
                    >
                      {OWNED_PLAY_STATES.map((state) => (
                        <option key={state} value={state}>
                          {GAME_PLAY_LABELS[state]}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="playmode">Play mode</label>
                  <select
                    id="playmode"
                    value={item.game.playMode}
                    onChange={(e) => setGame({ playMode: e.target.value as PlayMode })}
                  >
                    {(Object.keys(PLAY_MODE_LABELS) as PlayMode[]).map((mode) => (
                      <option key={mode} value={mode}>
                        {PLAY_MODE_LABELS[mode]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="platform">Platform</label>
                  <select
                    id="platform"
                    value={item.game.platform ?? preferredPlatform(item.metadata.platforms)}
                    onChange={(e) => setGame({ platform: e.target.value || undefined })}
                  >
                    {platformChoices.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                {ownership === 'owned' ? (
                  <div className="field" style={{ margin: 0 }}>
                    <label htmlFor="hoursPlayed">Hours played</label>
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
                  </div>
                ) : null}
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="manualHours">My expected hours</label>
                  <input
                    id="manualHours"
                    type="number"
                    min={0}
                    step={0.5}
                    value={item.game.manualExpectedHours ?? ''}
                    onChange={(e) =>
                      setGame({
                        manualExpectedHours: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                  />
                </div>
              </div>
              {ownership === 'not-owned' ? (
                <div className="notice" style={{ marginTop: 8 }}>
                  On your buy list — not in the owned library yet.
                </div>
              ) : null}
              {ownership === 'owned' && hourTarget ? (
                <div className="kv" style={{ marginBottom: 12 }}>
                  <div className="k">Progress vs estimate</div>
                  <div className="v">
                    {item.game.hoursPlayed ?? 0}h / {Math.round(hourTarget * 10) / 10}h
                    {item.game.manualExpectedHours
                      ? ' (your estimate)'
                      : item.game.lengthEstimate?.normalEstimateSeconds
                        ? ' (IGDB)'
                        : ' (RAWG community playtime)'}
                    {hourPct !== undefined ? ` · ${hourPct}%` : ''}
                    <div className="hours-track" aria-hidden>
                      <div className="hours-fill" style={{ width: `${hourPct ?? 0}%` }} />
                    </div>
                  </div>
                </div>
              ) : null}
              {ownership === 'not-owned' ||
              playState === 'beaten' ||
              playState === 'completionist' ? (
                <div className="panel-actions" style={{ marginTop: 8, marginBottom: 8 }}>
                  {ownership === 'not-owned' ? (
                    <button
                      className="btn primary sm"
                      onClick={() => onChange(applyOwnership(item, 'owned'))}
                    >
                      I own this now
                    </button>
                  ) : (
                    <button className="btn sm ghost" onClick={() => onChange(startRewatch(item))}>
                      New playthrough
                    </button>
                  )}
                </div>
              ) : null}
              {lengthLine && (
                <div className="kv" style={{ marginBottom: 12 }}>
                  <div className="k">Time to beat ({estimate?.provider})</div>
                  <div className="v">{lengthLine}</div>
                </div>
              )}
              <div className="panel-actions" style={{ marginTop: 0, marginBottom: 4 }}>
                <button className="btn sm" onClick={fetchLength} disabled={fetchingLength}>
                  {fetchingLength ? 'Fetching…' : 'Fetch time to beat'}
                </button>
              </div>
              {lengthError && (
                <div className="notice" style={{ marginTop: 8 }}>
                  {lengthError}
                </div>
              )}
              {(item.metadata.developers?.length ||
                item.metadata.publishers?.length ||
                item.metadata.metacritic != null ||
                item.metadata.esrbRating ||
                item.metadata.communityPlaytimeHours != null ||
                beatenShare !== undefined) && (
                <p className="hint" style={{ marginTop: 10 }}>
                  {item.metadata.developers?.length
                    ? `Dev: ${item.metadata.developers.join(', ')}. `
                    : ''}
                  {item.metadata.publishers?.length
                    ? `Pub: ${item.metadata.publishers.join(', ')}. `
                    : ''}
                  {item.metadata.metacritic != null
                    ? `Metacritic ${item.metadata.metacritic}. `
                    : ''}
                  {item.metadata.esrbRating ? `ESRB ${item.metadata.esrbRating}. ` : ''}
                  {item.metadata.communityPlaytimeHours
                    ? `Community playtime ~${item.metadata.communityPlaytimeHours}h. `
                    : ''}
                  {beatenShare !== undefined
                    ? `${beatenShare}% of RAWG players have beaten it.`
                    : ''}
                </p>
              )}
              {item.metadata.gameplayTags?.length ? (
                <p className="hint">
                  RAWG tags: {item.metadata.gameplayTags.slice(0, 8).join(', ')}
                </p>
              ) : null}
              {(item.metadata.websiteUrl ||
                (item.metadata.storeLinks ?? []).some((l) => l.url)) && (
                <div className="panel-actions" style={{ marginTop: 8, marginBottom: 4 }}>
                  {item.metadata.websiteUrl ? (
                    <a
                      className="btn sm"
                      href={item.metadata.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Official site
                    </a>
                  ) : null}
                  {(item.metadata.storeLinks ?? [])
                    .filter((link) => link.url)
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
          )}

          <div className="detail-grid">
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="rating">Rating (0–10)</label>
              <input
                id="rating"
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
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label htmlFor="tags">Tags (comma separated)</label>
              <input
                id="tags"
                value={item.tags.join(', ')}
                onChange={(e) =>
                  onChange({
                    tags: e.target.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean),
                  })
                }
              />
              {item.tags.length > 0 ? (
                <div className="chip-cloud" style={{ marginTop: 8 }}>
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
              ) : (
                <span className="hint">e.g. comfort, 2026-goals, with-friends</span>
              )}
            </div>
          </div>

          <div className="field">
            <label htmlFor="notes">Notes</label>
            <textarea
              id="notes"
              value={item.notes ?? ''}
              onChange={(e) => onChange({ notes: e.target.value })}
            />
          </div>

          <div className="divider" />
          <div className="detail-grid">
            <div className="kv">
              <div className="k">Added</div>
              <div className="v">{formatRelative(item.addedAt)}</div>
            </div>
            <div className="kv">
              <div className="k">Last updated</div>
              <div className="v">{formatRelative(item.lastActivityAt)}</div>
            </div>
            <div className="kv">
              <div className="k">Source</div>
              <div className="v" style={{ textTransform: 'uppercase' }}>
                {item.provider}
              </div>
            </div>
            <div className="kv">
              <div className="k">Metadata refreshed</div>
              <div className="v">{formatDate(item.lastProviderRefreshAt)}</div>
            </div>
          </div>

          {refreshError && (
            <div className="notice error" style={{ marginTop: 16 }}>
              {refreshError}
            </div>
          )}

          <div className="panel-actions">
            {onRefresh && item.provider !== 'manual' && (
              <button className="btn" onClick={onRefresh} disabled={refreshing}>
                {refreshing ? 'Refreshing…' : '↻ Refresh metadata'}
              </button>
            )}
            {!confirmRemove ? (
              <button className="btn danger" onClick={() => setConfirmRemove(true)}>
                Remove
              </button>
            ) : (
              <>
                <span style={{ alignSelf: 'center', color: 'var(--text-2)', fontSize: 13 }}>
                  Remove permanently?
                </span>
                <button className="btn danger" onClick={onRemove}>
                  Confirm remove
                </button>
                <button className="btn ghost" onClick={() => setConfirmRemove(false)}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
