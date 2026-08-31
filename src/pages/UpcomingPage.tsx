import { useMemo, useState } from 'react';
import { FilmIcon, GameIcon, TvIcon } from '../components/icons';
import { useAllItems, useLibraryActions } from '../hooks/useLibrary';
import { DetailPanel } from '../components/DetailPanel';
import type { LibraryItem, MediaType } from '../domain/types';
import { formatDate } from '../utils/time';
import { formatRelative } from '../utils/relativeTime';

function TypeMark({ type }: { type: MediaType }) {
  const Icon = type === 'tv' ? TvIcon : type === 'movie' ? FilmIcon : GameIcon;
  return (
    <span className="upcoming-type" aria-hidden>
      <Icon />
    </span>
  );
}

interface UpcomingEntry {
  key: string;
  item: LibraryItem;
  date: string;
  label: string;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Builds every dated future entry: releases plus TV episode/season air dates. */
function buildEntries(items: LibraryItem[]): UpcomingEntry[] {
  const today = todayIso();
  const entries: UpcomingEntry[] = [];

  for (const item of items) {
    const md = item.metadata;

    // Unreleased movie/game (or any upcoming title) release date.
    const releaseFuture =
      (md.releaseDate && md.releaseDate > today) || md.releaseState === 'upcoming';
    if (releaseFuture && md.releaseDate) {
      entries.push({
        key: `${item.localId}-release`,
        item,
        date: md.releaseDate,
        label: 'Release',
      });
    }

    // TV: next scheduled episode.
    if (md.nextEpisodeAirDate && md.nextEpisodeAirDate >= today) {
      const label =
        md.nextEpisodeSeason && md.nextEpisodeNumber
          ? `S${md.nextEpisodeSeason}·E${md.nextEpisodeNumber}`
          : 'Next episode';
      entries.push({ key: `${item.localId}-ep`, item, date: md.nextEpisodeAirDate, label });
    }

    // TV: next season with a known air date (distinct from the next-episode date).
    if (
      md.nextSeasonAirDate &&
      md.nextSeasonAirDate >= today &&
      md.nextSeasonAirDate !== md.nextEpisodeAirDate
    ) {
      entries.push({
        key: `${item.localId}-season`,
        item,
        date: md.nextSeasonAirDate,
        label: md.nextSeasonNumber ? `Season ${md.nextSeasonNumber}` : 'New season',
      });
    }
  }

  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

export function UpcomingPage() {
  const items = useAllItems();
  const { update, remove, refresh, refreshingId, refreshError } = useLibraryActions();
  const [typeFilter, setTypeFilter] = useState<MediaType | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const entries = useMemo(() => {
    const built = buildEntries(items ?? []);
    return typeFilter === 'all' ? built : built.filter((e) => e.item.mediaType === typeFilter);
  }, [items, typeFilter]);

  const groups = useMemo(() => {
    const weekLimit = new Date();
    weekLimit.setDate(weekLimit.getDate() + 7);
    const weekIso = weekLimit.toISOString().slice(0, 10);
    const thisWeek: UpcomingEntry[] = [];
    const later: UpcomingEntry[] = [];
    for (const entry of entries) {
      if (entry.date <= weekIso) thisWeek.push(entry);
      else later.push(entry);
    }
    return { thisWeek, later };
  }, [entries]);

  const selected = selectedId
    ? ((items ?? []).find((i) => i.localId === selectedId) ?? null)
    : null;

  const renderEntry = (entry: UpcomingEntry) => (
    <button
      type="button"
      className="result diary-row"
      key={entry.key}
      onClick={() => setSelectedId(entry.item.localId)}
    >
      <div
        className="thumb"
        style={
          entry.item.metadata.posterUrl
            ? { backgroundImage: `url(${entry.item.metadata.posterUrl})` }
            : undefined
        }
      />
      <div className="info">
        <h4>
          <TypeMark type={entry.item.mediaType} />
          {entry.item.metadata.title}
        </h4>
        <p>{entry.label}</p>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontWeight: 700 }}>{formatDate(entry.date)}</div>
        <div className="upcoming-when">{formatRelative(entry.date)}</div>
        <div className="badge upcoming" style={{ position: 'static', marginTop: 6 }}>
          {entry.label}
        </div>
      </div>
    </button>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Upcoming</div>
          <div className="page-subtitle">Releases and TV air dates across your whole library.</div>
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as MediaType | 'all')}
          style={{ width: 'auto' }}
          aria-label="Filter by type"
        >
          <option value="all">All types</option>
          <option value="tv">TV Shows</option>
          <option value="movie">Movies</option>
          <option value="game">Games</option>
        </select>
      </div>

      {items === undefined ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : entries.length === 0 ? (
        <div className="empty">
          <div className="emoji">📅</div>
          <h3>Nothing upcoming</h3>
          <p>
            Add unreleased movies, shows, or games — or catch up on a returning show — to see dates
            here. Shows without an announced date appear in “Waiting for next season” on Home.
          </p>
        </div>
      ) : (
        <div>
          {groups.thisWeek.length > 0 ? (
            <div className="section">
              <div className="section-head">
                <h2>This week</h2>
              </div>
              {groups.thisWeek.map(renderEntry)}
            </div>
          ) : null}
          {groups.later.length > 0 ? (
            <div className="section">
              <div className="section-head">
                <h2>Later</h2>
              </div>
              {groups.later.map(renderEntry)}
            </div>
          ) : null}
        </div>
      )}

      {selected && (
        <DetailPanel
          item={selected}
          onClose={() => setSelectedId(null)}
          onChange={(changes) => update(selected.localId, changes)}
          onRemove={() => {
            remove(selected.localId);
            setSelectedId(null);
          }}
          onRefresh={() => refresh(selected)}
          refreshing={refreshingId === selected.localId}
          refreshError={refreshError}
        />
      )}
    </div>
  );
}
