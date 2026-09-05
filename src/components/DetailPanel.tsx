import { useEffect, useRef, useState } from 'react';
import type { GamePlayState, LibraryItem, PlayMode, TrackingState } from '../domain/types';
import { Link } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';
import { CloseIcon } from './icons';
import { ExpandableText } from './ExpandableText';
import { Metric } from './Metric';
import { Select } from './Select';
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
import { libraryPathFor } from '../domain/activity';
import { canonicalizeWatchProvider } from '../domain/watchProviders';
import { formatHours, formatPosition, formatReleaseLabel, parsePosition } from '../utils/time';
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
    if (showAllEpisodes || episodes.length <= 5) return episodes;
    const idx = episodes.findIndex((e) => e.episodeNumber === item.progress?.episodeNumber);
    const start = Math.max(0, (idx < 0 ? 0 : idx) - 1);
    const end = Math.min(episodes.length, start + 4);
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

  const currentEpisodeTitle =
    item.progress?.episodeTitle ??
    episodeTitleFor(item.progress?.seasonNumber, item.progress?.episodeNumber);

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
        <div className="panel-cinema">
          <div
            className="backdrop"
            style={
              metadata.backdropUrl || metadata.posterUrl
                ? { backgroundImage: `url(${metadata.backdropUrl ?? metadata.posterUrl})` }
                : { background: 'linear-gradient(135deg, var(--bg-3), var(--bg-1))' }
            }
          >
            <div className="panel-cinema-copy">
              {metadata.posterUrl ? (
                <div
                  className="panel-poster"
                  style={{ backgroundImage: `url(${metadata.posterUrl})` }}
                  aria-hidden
                />
              ) : null}
              <div className="panel-hero-copy">
                <h2>{metadata.title}</h2>
                {showOriginal ? <div className="panel-original">{showOriginal}</div> : null}
                <div className="card-meta panel-hero-meta">
                  {dateLabel ? <span>{dateLabel}</span> : null}
                  {dateLabel && metadata.genres[0] ? <span aria-hidden>·</span> : null}
                  {metadata.genres[0] ? <span>{metadata.genres[0]}</span> : null}
                  {metadata.releaseState === 'upcoming' ? (
                    <span className="badge upcoming">Upcoming</span>
                  ) : null}
                </div>
                {providers.length > 0 ? (
                  <div className="watch-providers" aria-label="Where to watch">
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
              </div>
            </div>
          </div>
        </div>

        <div className="panel-track">
          {tvStatus.waiting ? <div className="notice warn">{tvStatus.label}</div> : null}

          {item.mediaType !== 'game' ? (
            <Select
              id="tracking"
              label="Status"
              value={item.trackingState}
              onChange={(value) => onChange(setTrackingState(item, value as TrackingState))}
              options={TRACKING_STATES.map((s) => ({ value: s, label: TRACKING_LABELS[s] }))}
            />
          ) : null}

          {item.mediaType === 'tv' ? (
            <>
              <div className="now-strip">
                <div>
                  <div className="metric-label">Now</div>
                  <div className="metric-value">
                    S{currentSeason} · E{item.progress?.episodeNumber ?? 1}
                    {currentEpisodeTitle ? ` · ${currentEpisodeTitle}` : ''}
                  </div>
                </div>
                <div className="now-actions">
                  <button
                    className="btn sm"
                    onClick={handleNextEpisode}
                    disabled={atLastKnownEpisode}
                  >
                    Next
                  </button>
                  {item.metadata.lastAiredSeason !== undefined ? (
                    <button className="btn sm" onClick={() => onChange(catchUpToLatest(item))}>
                      Catch up
                    </button>
                  ) : null}
                </div>
              </div>

              {seasonOptions.length <= 12 ? (
                <div className="season-pills" role="listbox" aria-label="Season">
                  {seasonOptions.map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="option"
                      aria-selected={currentSeason === n}
                      className={`season-pill ${currentSeason === n ? 'active' : ''}`}
                      onClick={() => {
                        setEpisodeSeason(n);
                        setSeasonEpisode(n, item.progress?.episodeNumber);
                      }}
                    >
                      {n === 0 ? 'Sp' : n}
                    </button>
                  ))}
                </div>
              ) : (
                <Select
                  ariaLabel="Season"
                  value={String(currentSeason)}
                  onChange={(value) => {
                    const n = Number(value);
                    setEpisodeSeason(n);
                    setSeasonEpisode(n, item.progress?.episodeNumber);
                  }}
                  options={seasonOptions.map((n) => ({
                    value: String(n),
                    label: n === 0 ? 'Specials' : `Season ${n}`,
                  }))}
                />
              )}

              {isTmdbTv ? (
                <div className="episode-block">
                  <div className="episode-tools">
                    <span className="metric-label">
                      {maxEpisodeThisSeason ? `${maxEpisodeThisSeason} episodes` : 'Episodes'}
                    </span>
                    {episodes && episodes.length > 5 ? (
                      <button
                        type="button"
                        className="btn ghost sm"
                        onClick={() => setShowAllEpisodes((v) => !v)}
                      >
                        {showAllEpisodes ? 'Nearby' : `All ${episodes.length}`}
                      </button>
                    ) : null}
                  </div>
                  {episodesLoading ? (
                    <div className="skeleton" style={{ height: 72 }} />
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
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="notice">No episode data for this season.</div>
                  )}
                </div>
              ) : (
                <div className="metric-grid">
                  <Metric
                    label="Episode"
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
                  <Metric label="Position">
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
                </div>
              )}

              {item.trackingState === 'completed' ? (
                <div className="now-actions">
                  <button className="btn sm primary" onClick={() => onChange(logWatchToday(item))}>
                    Log rewatch
                  </button>
                  <button className="btn sm ghost" onClick={() => onChange(startRewatch(item))}>
                    Start over
                  </button>
                </div>
              ) : null}
            </>
          ) : null}

          {item.mediaType === 'movie' ? (
            <>
              <div className="metric-grid">
                <Metric label="Position">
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
                <Metric
                  label="Runtime"
                  hint={
                    moviePercent(item) !== undefined ? `${moviePercent(item)}% watched` : undefined
                  }
                >
                  {metadata.runtimeMinutes ? `${metadata.runtimeMinutes} min` : '—'}
                </Metric>
              </div>
              {item.trackingState === 'completed' ? (
                <div className="now-actions">
                  <button className="btn sm primary" onClick={() => onChange(logWatchToday(item))}>
                    Log rewatch
                  </button>
                  <button className="btn sm ghost" onClick={() => onChange(startRewatch(item))}>
                    Start over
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
                  label="Ownership"
                  value={ownership === 'not-owned' ? 'not-owned' : 'owned'}
                  onChange={(value) =>
                    onChange(applyOwnership(item, value as 'owned' | 'not-owned'))
                  }
                  options={[
                    { value: 'owned', label: OWNERSHIP_LABELS.owned },
                    { value: 'not-owned', label: OWNERSHIP_LABELS['not-owned'] },
                  ]}
                />
                {ownership === 'owned' ? (
                  <Select
                    id="playstate"
                    label="Play state"
                    value={(playState === 'wishlist' ? 'backlog' : playState) ?? 'backlog'}
                    onChange={(value) => onChange(applyGamePlayState(item, value as GamePlayState))}
                    options={OWNED_PLAY_STATES.map((state) => ({
                      value: state,
                      label: GAME_PLAY_LABELS[state],
                    }))}
                  />
                ) : (
                  <Metric label="List">Want to buy</Metric>
                )}
              </div>
              {ownership === 'owned' ? (
                <Metric
                  label="Hours"
                  hint={
                    hourTarget
                      ? `${item.game.hoursPlayed ?? 0}h of ~${Math.round(hourTarget * 10) / 10}h`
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
              ) : (
                <button
                  className="btn primary sm"
                  onClick={() => onChange(applyOwnership(item, 'owned'))}
                >
                  I own this now
                </button>
              )}
              {playState === 'beaten' || playState === 'completionist' ? (
                <button className="btn sm ghost" onClick={() => onChange(startRewatch(item))}>
                  New playthrough
                </button>
              ) : null}
            </>
          ) : null}

          <details className="panel-more">
            <summary>More</summary>
            <div className="panel-more-body">
              {metadata.overview ? (
                <ExpandableText
                  className="overview"
                  text={metadata.overview}
                  collapsedChars={160}
                />
              ) : null}
              <div className="metric-grid">
                <Metric label="Rating">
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
                </Metric>
                <Metric label="Tags">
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
                    placeholder="comfort, friends"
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

              {item.mediaType === 'tv' && isTmdbTv ? (
                <Metric label="Position">
                  <input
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
              ) : null}

              {item.mediaType === 'game' && item.game ? (
                <>
                  <div className="metric-grid">
                    <Select
                      id="playmode"
                      label="Play mode"
                      value={item.game.playMode}
                      onChange={(value) => setGame({ playMode: value as PlayMode })}
                      options={(Object.keys(PLAY_MODE_LABELS) as PlayMode[]).map((mode) => ({
                        value: mode,
                        label: PLAY_MODE_LABELS[mode],
                      }))}
                    />
                    {platformChoices.length > 0 ? (
                      <Select
                        id="platform"
                        label="Platform"
                        value={item.game.platform ?? preferredPlatform(item.metadata.platforms)}
                        onChange={(value) => setGame({ platform: value || undefined })}
                        options={platformChoices.map((p) => ({ value: p, label: p }))}
                      />
                    ) : null}
                    <Metric label="My expected hours">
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
                  {lengthLine ? <p className="hint">{lengthLine}</p> : null}
                  <button className="btn sm" onClick={fetchLength} disabled={fetchingLength}>
                    {fetchingLength ? 'Fetching…' : 'Fetch time to beat'}
                  </button>
                  {lengthError ? <div className="notice">{lengthError}</div> : null}
                  {(item.metadata.developers?.length ||
                    item.metadata.metacritic != null ||
                    beatenShare !== undefined) && (
                    <p className="hint">
                      {item.metadata.developers?.length
                        ? `${item.metadata.developers.join(', ')}. `
                        : ''}
                      {item.metadata.metacritic != null
                        ? `Metacritic ${item.metadata.metacritic}. `
                        : ''}
                      {beatenShare !== undefined ? `${beatenShare}% beaten on RAWG.` : ''}
                    </p>
                  )}
                  {(item.metadata.websiteUrl ||
                    (item.metadata.storeLinks ?? []).some((l) => l.url)) && (
                    <div className="now-actions">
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

              <div className="field" style={{ margin: 0 }}>
                <label htmlFor="notes">Notes</label>
                <textarea
                  id="notes"
                  value={item.notes ?? ''}
                  onChange={(e) => onChange({ notes: e.target.value })}
                />
              </div>
              <div className="metric-grid">
                <Metric label="Added">{formatRelative(item.addedAt)}</Metric>
                <Metric label="Updated">{formatRelative(item.lastActivityAt)}</Metric>
              </div>
              {refreshError ? <div className="notice error">{refreshError}</div> : null}
              <div className="now-actions">
                {onRefresh && item.provider !== 'manual' ? (
                  <button className="btn sm" onClick={onRefresh} disabled={refreshing}>
                    {refreshing ? 'Refreshing…' : 'Refresh'}
                  </button>
                ) : null}
                {!confirmRemove ? (
                  <button className="btn sm danger" onClick={() => setConfirmRemove(true)}>
                    Remove
                  </button>
                ) : (
                  <>
                    <button className="btn sm danger" onClick={onRemove}>
                      Confirm
                    </button>
                    <button className="btn sm ghost" onClick={() => setConfirmRemove(false)}>
                      Cancel
                    </button>
                  </>
                )}
              </div>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
