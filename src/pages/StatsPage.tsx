import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAllItems } from '../hooks/useLibrary';
import { computeStats } from '../domain/stats';
import { libraryPathFor } from '../domain/activity';
import { MEDIA_LABELS } from '../domain/media';
import { GAME_PLAY_LABELS, GAME_PLAY_STATES } from '../domain/game';

export function StatsPage() {
  const items = useAllItems();
  const stats = useMemo(() => computeStats(items ?? []), [items]);

  if (items === undefined) {
    return (
      <div>
        <div className="page-header">
          <div className="page-title">Statistics</div>
        </div>
        <div className="skeleton" style={{ height: 220 }} />
      </div>
    );
  }

  if (stats.total === 0) {
    return (
      <div>
        <div className="page-header">
          <div>
            <div className="page-title">Statistics</div>
            <div className="page-subtitle">Insights across your whole library.</div>
          </div>
        </div>
        <div className="empty">
          <div className="emoji">📊</div>
          <h3>No data yet</h3>
          <p>Add and track some titles, then come back to see your stats.</p>
          <Link to="/add" className="btn primary" style={{ marginTop: 14 }}>
            Add something
          </Link>
        </div>
      </div>
    );
  }

  const maxMonth = Math.max(1, ...stats.completionsByMonth.map((m) => m.count));
  const maxGenre = Math.max(1, ...stats.topGenres.map((g) => g.count));

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Statistics</div>
          <div className="page-subtitle">Insights across your whole library.</div>
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="num">{stats.total}</div>
          <div className="label">Total titles</div>
        </div>
        <div className="stat">
          <div className="num">{stats.completed}</div>
          <div className="label">Completed</div>
        </div>
        <div className="stat">
          <div className="num">{stats.backlog}</div>
          <div className="label">In backlog</div>
        </div>
        <div className="stat">
          <div className="num">{stats.favorites}</div>
          <div className="label">Favorites</div>
        </div>
        <div className="stat">
          <div className="num">{stats.queued}</div>
          <div className="label">Up next</div>
        </div>
        <div className="stat">
          <div className="num">
            {stats.hoursInvested < 10 ? stats.hoursInvested : Math.round(stats.hoursInvested)}
          </div>
          <div className="label">Hours invested</div>
        </div>
        <div className="stat">
          <div className="num">{stats.gamesOwned}</div>
          <div className="label">Games owned</div>
        </div>
        <div className="stat">
          <div className="num">{stats.gamesWanted}</div>
          <div className="label">Want to buy</div>
        </div>
        <div className="stat">
          <div className="num">{stats.rewatchTotal}</div>
          <div className="label">Rewatches</div>
        </div>
        <div className="stat">
          <div className="num">
            {stats.backlogHours < 10 ? stats.backlogHours : Math.round(stats.backlogHours)}
          </div>
          <div className="label">Backlog hours left</div>
        </div>
        <div className="stat">
          <div className="num">{stats.averageRating ? stats.averageRating.toFixed(1) : '—'}</div>
          <div className="label">Average rating</div>
        </div>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Activity calendar</h2>
        </div>
        <div className="heat-grid" role="img" aria-label="Finishes and rewatches over recent weeks">
          {stats.heatmap.map((day) => (
            <span
              key={day.date}
              className={`heat-cell heat-${Math.min(4, day.count)}`}
              title={`${day.date}: ${day.count}`}
            />
          ))}
        </div>
        <p className="hint">Each square is a day. Darker means more finishes or rewatches.</p>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Hours invested by type</h2>
        </div>
        <div className="stat-grid">
          {(['tv', 'movie', 'game'] as const).map((t) => (
            <div className="stat" key={t}>
              <div className="num">{stats.hoursByType[t]}</div>
              <div className="label">{MEDIA_LABELS[t]} hours</div>
            </div>
          ))}
        </div>
      </div>

      {stats.ratingBuckets.some((b) => b.count > 0) ? (
        <div className="section">
          <div className="section-head">
            <h2>Ratings</h2>
          </div>
          <div className="bars">
            {stats.ratingBuckets.map((b) => (
              <div className="bar-col" key={b.score}>
                <div className="bar-track">
                  <div
                    className="bar-fill"
                    style={{
                      height: `${(b.count / Math.max(1, ...stats.ratingBuckets.map((x) => x.count))) * 100}%`,
                    }}
                    title={`${b.count} rated ${b.score}`}
                  />
                </div>
                <div className="bar-value">{b.count}</div>
                <div className="bar-label">{b.score}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className="section">
        <div className="section-head">
          <h2>Completions (last 6 months)</h2>
        </div>
        <div className="bars">
          {stats.completionsByMonth.map((m) => (
            <div className="bar-col" key={m.month}>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{ height: `${(m.count / maxMonth) * 100}%` }}
                  title={`${m.count} completed`}
                />
              </div>
              <div className="bar-value">{m.count}</div>
              <div className="bar-label">{m.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="section-head">
          <h2>Top genres</h2>
        </div>
        {stats.topGenres.length === 0 ? (
          <div className="notice">No genres yet — add titles from a provider to populate this.</div>
        ) : (
          stats.topGenres.map((g) => (
            <Link
              className="genre-row"
              key={g.genre}
              to={`${libraryPathFor('movie')}?genre=${encodeURIComponent(g.genre)}`}
            >
              <div className="genre-name">{g.genre}</div>
              <div className="genre-track">
                <div className="genre-fill" style={{ width: `${(g.count / maxGenre) * 100}%` }} />
              </div>
              <div className="genre-count">{g.count}</div>
            </Link>
          ))
        )}
      </div>

      {GAME_PLAY_STATES.some((s) => stats.byGamePlay[s] > 0) ? (
        <div className="section">
          <div className="section-head">
            <h2>Games by play state</h2>
          </div>
          <div className="stat-grid">
            {GAME_PLAY_STATES.filter((s) => stats.byGamePlay[s] > 0).map((s) => (
              <div className="stat" key={s}>
                <div className="num">{stats.byGamePlay[s]}</div>
                <div className="label">{GAME_PLAY_LABELS[s]}</div>
              </div>
            ))}
            <div className="stat">
              <div className="num">{stats.gamesBeaten}</div>
              <div className="label">Beaten or 100%</div>
            </div>
          </div>
        </div>
      ) : null}

      <div className="section">
        <div className="section-head">
          <h2>Library by type</h2>
        </div>
        <div className="stat-grid">
          {(['tv', 'movie', 'game'] as const).map((t) => (
            <Link
              key={t}
              to={`/${t === 'movie' ? 'movies' : t === 'game' ? 'games' : 'tv'}`}
              className="stat"
            >
              <div className="num">{stats.byType[t]}</div>
              <div className="label">{MEDIA_LABELS[t]}</div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
