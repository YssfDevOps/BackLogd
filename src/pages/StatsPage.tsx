import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useAllItems } from '../hooks/useLibrary';
import { ActivityHeatmap } from '../components/ActivityHeatmap';
import { TypeLaunch } from '../components/TypeLaunch';
import { computeStats } from '../domain/stats';
import { libraryPathFor } from '../domain/activity';
import { MEDIA_LABELS } from '../domain/media';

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
            <div className="page-subtitle">
              A quiet read of how you spend time with your library.
            </div>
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
  const maxHours = Math.max(
    1,
    ...(['tv', 'movie', 'game'] as const).map((t) => stats.hoursByType[t]),
  );
  const hasGames = stats.gamesOwned + stats.gamesWanted > 0;
  const hasRatings = stats.ratingBuckets.some((b) => b.count > 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Statistics</div>
          <div className="page-subtitle">How the library breaks down — not a spreadsheet.</div>
        </div>
      </div>

      <TypeLaunch counts={stats.byType} gameOwned={stats.gamesOwned} />

      <div className="insight-board">
        <section className="insight-card">
          <h2>Progress</h2>
          <div className="insight-metrics">
            <InsightStat value={stats.completed} label="Finished" />
            <InsightStat value={stats.byTracking.active} label="In progress" />
            <InsightStat value={stats.backlog} label="Backlog" />
            <InsightStat value={stats.rewatchTotal} label="Rewatches" />
          </div>
        </section>

        <section className="insight-card">
          <h2>Time</h2>
          <div className="insight-metrics insight-metrics-3">
            <InsightStat
              value={
                stats.hoursInvested < 10 ? stats.hoursInvested : Math.round(stats.hoursInvested)
              }
              label="Hours in"
            />
            <InsightStat
              value={stats.backlogHours < 10 ? stats.backlogHours : Math.round(stats.backlogHours)}
              label="Hours left"
            />
            <InsightStat
              value={stats.averageRating ? stats.averageRating.toFixed(1) : '—'}
              label="Avg rating"
            />
          </div>
          <div className="type-bars">
            {(['tv', 'movie', 'game'] as const).map((t) => (
              <div className="type-bar" key={t}>
                <span>{MEDIA_LABELS[t]}</span>
                <div className="type-bar-track">
                  <div
                    className="type-bar-fill"
                    style={{ width: `${(stats.hoursByType[t] / maxHours) * 100}%` }}
                  />
                </div>
                <strong>{stats.hoursByType[t]}h</strong>
              </div>
            ))}
          </div>
        </section>

        {hasGames || hasRatings ? (
          <div className="insight-pair">
            {hasGames ? (
              <section className="insight-card">
                <h2>Games</h2>
                <div className="insight-metrics">
                  <InsightStat value={stats.gamesOwned} label="Owned" />
                  <InsightStat value={stats.gamesWanted} label="Want" />
                  <InsightStat value={stats.byGamePlay.playing} label="Playing" />
                  <InsightStat value={stats.gamesBeaten} label="Beaten" />
                </div>
              </section>
            ) : null}
            {hasRatings ? (
              <section className="insight-card">
                <h2>Ratings</h2>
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
              </section>
            ) : null}
          </div>
        ) : null}

        <div className="insight-pair">
          <section className="insight-card">
            <h2>Last 6 months</h2>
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
          </section>

          <section className="insight-card">
            <h2>Finish calendar</h2>
            <ActivityHeatmap days={stats.heatmap} />
          </section>
        </div>

        <section className="insight-card insight-wide">
          <h2>Top genres</h2>
          {stats.topGenres.length === 0 ? (
            <div className="notice">Add titles from a provider to populate genres.</div>
          ) : (
            stats.topGenres.slice(0, 6).map((g) => (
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
        </section>
      </div>
    </div>
  );
}

function InsightStat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="insight-stat">
      <div className="num">{value}</div>
      <div className="label">{label}</div>
    </div>
  );
}
