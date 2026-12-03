import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../lib/api.js';
import { daysAgo, isoDay, timeAgo } from '../../lib/format.js';
import { useLiveTopic } from '../../lib/realtime.js';
import { rules } from '../../lib/validators.js';
import { NeedsMuseum, StaffHeader } from '../../components/StaffHeader.jsx';
import { ArtifactBars, DailyChart, FunnelBars } from '../../components/charts.jsx';
import { ErrorState, InlineLoader } from '../../components/States.jsx';

const EVENT_TEXT = {
  scan: 'A visitor scanned an artifact',
  challenge_solved: 'A visitor solved a riddle',
  quest_completed: 'A visitor finished a quest',
  report_ready: 'A report finished generating',
};

function Overview({ museum }) {
  const qc = useQueryClient();
  const [from, setFrom] = useState(daysAgo(13));
  const [to, setTo] = useState(isoDay(new Date()));
  const [questId, setQuestId] = useState('');
  const [feed, setFeed] = useState([]);
  const rangeError = rules.dateRange(from, to);

  const quests = useQuery({ queryKey: ['staff', 'quests', museum.id], queryFn: () => api.get(`/museums/${museum.id}/quests`) });
  const stats = useQuery({
    queryKey: ['staff', 'stats', museum.id, from, to, questId],
    queryFn: () => api.get(`/dashboard/museums/${museum.id}/stats`, { from, to, questId }),
    enabled: !rangeError,
    placeholderData: keepPreviousData,
  });

  // Live feed over WebSockets: each event refreshes the numbers.
  useLiveTopic(`museum:${museum.id}`, (event, payload) => {
    setFeed((f) => [{ event, at: payload?.at ?? new Date().toISOString(), key: Math.random() }, ...f].slice(0, 8));
    qc.invalidateQueries({ queryKey: ['staff', 'stats', museum.id] });
  });

  const t = stats.data?.totals;
  return (
    <>
      <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Dashboard filters">
        <div className="field">
          <label htmlFor="d-from">From</label>
          <input id="d-from" type="date" className="input" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="d-to">To</label>
          <input id="d-to" type="date" className="input" value={to} min={from} aria-invalid={rangeError ? 'true' : undefined} aria-describedby={rangeError ? 'd-range-err' : undefined} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="d-quest">Quest (funnel)</label>
          <select id="d-quest" className="input" value={questId} onChange={(e) => setQuestId(e.target.value)}>
            <option value="">All quests</option>
            {quests.data?.data.map((q) => (
              <option key={q.id} value={q.id}>
                {q.title}
              </option>
            ))}
          </select>
        </div>
        {rangeError && <p id="d-range-err" className="form-error filters-error" role="alert">{rangeError}</p>}
      </form>

      {stats.isLoading && <InlineLoader label="Crunching the numbers" />}
      {stats.isError && <ErrorState error={stats.error} onRetry={stats.refetch} />}
      {t && (
        <div className="dash-grid" aria-busy={stats.isFetching}>
          <dl className="kpis panel">
            <div><dt>Scans</dt><dd className="tabular">{t.scans}</dd></div>
            <div><dt>Visitors</dt><dd className="tabular">{t.visitors}</dd></div>
            <div><dt>Riddles solved</dt><dd className="tabular">{t.solved}</dd></div>
            <div><dt>Used a hint</dt><dd className="tabular">{t.hintRate}%</dd></div>
          </dl>

          <section className="panel span-2" aria-labelledby="c-daily">
            <h2 id="c-daily" className="h4">Scans and solves per day</h2>
            <DailyChart data={stats.data.daily} />
          </section>

          <section className="panel live-feed" aria-labelledby="c-live">
            <h2 id="c-live" className="h4">
              <span className="live-dot" aria-hidden="true" /> Live now
            </h2>
            {feed.length === 0 ? (
              <p className="muted">Waiting for visitors. Scans, solves and finished quests appear here the moment they happen.</p>
            ) : (
              <ul aria-live="polite">
                {feed.map((f) => (
                  <li key={f.key}>
                    <span>{EVENT_TEXT[f.event] ?? f.event}</span>
                    <time dateTime={f.at}>{timeAgo(f.at)}</time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel" aria-labelledby="c-art">
            <h2 id="c-art" className="h4">Most scanned artifacts</h2>
            <ArtifactBars data={stats.data.byArtifact} />
          </section>

          <section className="panel span-2" aria-labelledby="c-funnel">
            <h2 id="c-funnel" className="h4">Where visitors get stuck</h2>
            <p className="muted small">Visitors who opened each step compared with those who solved it. A long gap marks a riddle that may be too hard.</p>
            <FunnelBars data={stats.data.funnel} />
            <table className="visually-hidden">
              <caption>Quest funnel</caption>
              <thead><tr><th>Step</th><th>Opened</th><th>Solved</th><th>Average attempts</th></tr></thead>
              <tbody>
                {stats.data.funnel.map((f) => (
                  <tr key={`${f.quest}-${f.position}`}><td>{f.quest}: {f.position}. {f.title}</td><td>{f.started}</td><td>{f.solved}</td><td>{f.avgAttempts}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </>
  );
}

export default function DashboardHome() {
  return (
    <div className="container wide">
      <StaffHeader title="Overview" />
      <NeedsMuseum>{(museum) => <Overview key={museum.id} museum={museum} />}</NeedsMuseum>
    </div>
  );
}
