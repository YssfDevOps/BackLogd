import { useEffect, useRef, useState } from 'react';
import type { LibraryItem, TrackingState } from '../domain/types';
import { useSettings } from '../context/SettingsContext';
import { ExpandableText } from './ExpandableText';
import type { EpisodeInfo } from '../providers/types';
import { TRACKING_LABELS, TRACKING_STATES } from '../domain/media';
import {
  advanceEpisode,
  advanceSeason,
  catchUpToLatest,
  markComplete,
  moviePercent,
  saveWatchPosition,
  setTrackingState,
} from '../domain/progress';
import { deriveTvStatus } from '../domain/tvStatus';
import { formatDate, formatHours, formatPosition, parsePosition, releaseYear } from '../utils/time';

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

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previouslyFocused?.focus?.();
    };
  }, []);

  const { metadata } = item;
  const year = releaseYear(metadata.releaseDate);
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
    const changes = advanceEpisode(item);
    const title = episodeTitleFor(changes.progress?.seasonNumber, changes.progress?.episodeNumber);
    onChange({ ...changes, progress: { ...changes.progress, episodeTitle: title } });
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

  const seasonCount = Math.max(1, metadata.totalSeasons ?? item.progress?.seasonNumber ?? 1);
  const seasonOptions = Array.from({ length: seasonCount }, (_, i) => i + 1);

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
          ✕
        </button>
        <div
          className="backdrop"
          style={
            metadata.backdropUrl || metadata.posterUrl
              ? { backgroundImage: `url(${metadata.backdropUrl ?? metadata.posterUrl})` }
              : { background: 'linear-gradient(135deg, var(--bg-3), var(--bg-1))' }
          }
        />
        <div className="panel-body">
          <h2>{metadata.title}</h2>
          {showOriginal && (
            <div style={{ color: 'var(--text-2)', fontSize: 14, marginTop: 2 }}>{showOriginal}</div>
          )}
          <div className="card-meta" style={{ marginTop: 8 }}>
            {year && <span>{year}</span>}
            <span>·</span>
            <span style={{ textTransform: 'capitalize' }}>{item.mediaType}</span>
            {metadata.releaseState === 'upcoming' && (
              <span className="badge upcoming">Upcoming</span>
            )}
          </div>

          {tvStatus.waiting && (
            <div className="notice warn" style={{ marginTop: 14, marginBottom: 0 }}>
              ⏳ {tvStatus.label}
            </div>
          )}

          {metadata.genres.length > 0 && (
            <div className="genres">
              {metadata.genres.map((g) => (
                <span className="chip" key={g}>
                  {g}
                </span>
              ))}
            </div>
          )}

          {metadata.overview && <ExpandableText className="overview" text={metadata.overview} />}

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

          {(item.mediaType === 'tv' || item.mediaType === 'movie') && (
            <div className="detail-grid">
              {item.mediaType === 'tv' && (
                <>
                  <div className="field" style={{ margin: 0 }}>
                    <label htmlFor="season">Season</label>
                    <input
                      id="season"
                      type="number"
                      min={0}
                      value={item.progress?.seasonNumber ?? ''}
                      onChange={(e) =>
                        setProgress({
                          seasonNumber: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                    />
                  </div>
                  <div className="field" style={{ margin: 0 }}>
                    <label htmlFor="episode">Episode</label>
                    <input
                      id="episode"
                      type="number"
                      min={0}
                      value={item.progress?.episodeNumber ?? ''}
                      onChange={(e) =>
                        setProgress({
                          episodeNumber: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                    />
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

          {(item.mediaType === 'tv' || item.mediaType === 'movie') && (
            <div className="panel-actions" style={{ marginTop: 0, marginBottom: 4 }}>
              {item.mediaType === 'tv' && (
                <>
                  <button className="btn sm" onClick={handleNextEpisode}>
                    ▸ Next episode
                  </button>
                  <button className="btn sm" onClick={() => onChange(advanceSeason(item))}>
                    ＋ Next season
                  </button>
                  {item.metadata.lastAiredSeason !== undefined && (
                    <button className="btn sm" onClick={() => onChange(catchUpToLatest(item))}>
                      ✓ Caught up to latest
                    </button>
                  )}
                </>
              )}
              {item.trackingState !== 'completed' && (
                <button className="btn sm" onClick={() => onChange(markComplete(item))}>
                  ✓ Mark {item.mediaType === 'tv' ? 'series' : 'movie'} complete
                </button>
              )}
            </div>
          )}

          {isTmdbTv && (
            <div className="section" style={{ marginTop: 12, marginBottom: 4 }}>
              <div className="section-head">
                <h2 style={{ fontSize: 16 }}>Episodes</h2>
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
              </div>
              {(item.progress?.seasonNumber !== undefined ||
                item.progress?.episodeNumber !== undefined) && (
                <div className="notice" style={{ marginBottom: 12 }}>
                  ▶ Now on S{item.progress?.seasonNumber ?? '?'} · E
                  {item.progress?.episodeNumber ?? '?'}
                  {item.progress?.episodeTitle ? ` — “${item.progress.episodeTitle}”` : ''}
                </div>
              )}
              {episodesLoading ? (
                <div className="skeleton" style={{ height: 140 }} />
              ) : episodes && episodes.length > 0 ? (
                <div className="episode-list">
                  {episodes.map((ep) => {
                    const current =
                      item.progress?.seasonNumber === ep.seasonNumber &&
                      item.progress?.episodeNumber === ep.episodeNumber;
                    return (
                      <button
                        key={ep.episodeNumber}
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
            </div>
          )}

          {item.mediaType === 'game' && item.game && (
            <>
              <div className="detail-grid">
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="ownership">Ownership</label>
                  <select
                    id="ownership"
                    value={item.game.ownershipState}
                    onChange={(e) =>
                      setGame({ ownershipState: e.target.value as typeof item.game.ownershipState })
                    }
                  >
                    <option value="owned">Owned</option>
                    <option value="not-owned">Wishlist</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="playmode">Play mode</label>
                  <select
                    id="playmode"
                    value={item.game.playMode}
                    onChange={(e) =>
                      setGame({ playMode: e.target.value as typeof item.game.playMode })
                    }
                  >
                    <option value="single-player">Single-player</option>
                    <option value="online">Online</option>
                    <option value="mixed">Mixed</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="platform">Platform</label>
                  <input
                    id="platform"
                    value={item.game.platform ?? ''}
                    onChange={(e) => setGame({ platform: e.target.value || undefined })}
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="hoursPlayed">Hours played</label>
                  <input
                    id="hoursPlayed"
                    type="number"
                    min={0}
                    value={item.game.hoursPlayed ?? ''}
                    onChange={(e) =>
                      setGame({ hoursPlayed: e.target.value ? Number(e.target.value) : undefined })
                    }
                  />
                </div>
                <div className="field" style={{ margin: 0 }}>
                  <label htmlFor="manualHours">My expected hours</label>
                  <input
                    id="manualHours"
                    type="number"
                    min={0}
                    value={item.game.manualExpectedHours ?? ''}
                    onChange={(e) =>
                      setGame({
                        manualExpectedHours: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                  />
                </div>
              </div>
              {lengthLine && (
                <div className="kv" style={{ marginBottom: 12 }}>
                  <div className="k">Time to beat ({estimate?.provider})</div>
                  <div className="v">{lengthLine}</div>
                </div>
              )}
              <div className="panel-actions" style={{ marginTop: 0, marginBottom: 4 }}>
                <button className="btn sm" onClick={fetchLength} disabled={fetchingLength}>
                  {fetchingLength ? 'Fetching…' : '⏱ Fetch time to beat'}
                </button>
              </div>
              {lengthError && (
                <div className="notice" style={{ marginTop: 8 }}>
                  {lengthError}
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

          <label className="nav-link" style={{ padding: '8px 0' }}>
            <input
              type="checkbox"
              style={{ width: 'auto' }}
              checked={item.favorite}
              onChange={(e) => onChange({ favorite: e.target.checked })}
            />
            Favorite
          </label>

          <div className="divider" />
          <div className="detail-grid">
            <div className="kv">
              <div className="k">Added</div>
              <div className="v">{formatDate(item.addedAt)}</div>
            </div>
            <div className="kv">
              <div className="k">Last updated</div>
              <div className="v">{formatDate(item.lastActivityAt)}</div>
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
