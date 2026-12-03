import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { useLiveTopic } from '../lib/realtime.js';
import { InlineLoader } from './States.jsx';

const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'all', label: 'All time' },
];

// Public leaderboard. A WebSocket message on the "leaderboard" topic tells it
// a score changed, and it refetches; a gold flash marks the update.
export function Leaderboard({ limit = 7, museumId }) {
  const [period, setPeriod] = useState('week');
  const [flash, setFlash] = useState(false);
  const qc = useQueryClient();
  const key = ['leaderboard', period, museumId ?? 'all', limit];
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: key,
    queryFn: () => api.get('/leaderboard', { period, limit, museumId }),
    refetchInterval: 60_000,
  });

  useLiveTopic('leaderboard', () => {
    qc.invalidateQueries({ queryKey: ['leaderboard'] });
    setFlash(true);
    setTimeout(() => setFlash(false), 1200);
  });

  return (
    <div className={`leaderboard ${flash ? 'is-flashing' : ''}`}>
      <div className="leaderboard-head">
        <div className="segmented" role="group" aria-label="Leaderboard period">
          {PERIODS.map((p) => (
            <button key={p.id} type="button" aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        {isError ? (
          <span className="live-pill is-offline">Offline</span>
        ) : (
          <span className="live-pill" title="Updates over a live connection">
            <span className="live-dot" aria-hidden="true" /> Live
          </span>
        )}
      </div>
      {isLoading && <InlineLoader label="Loading scores" />}
      {isError && (
        <p className="muted">
          Scores did not load.{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => refetch()}>
            Try again
          </button>
        </p>
      )}
      {data && data.data.length === 0 && <p className="muted">No riddles solved in this period yet. The first explorer takes the top spot.</p>}
      {data && data.data.length > 0 && (
        <ol className="leaderboard-list" aria-live="polite">
          {data.data.map((row) => (
            <li key={row.id}>
              <span className="lb-rank tabular">{row.rank}</span>
              <span className="lb-name">{row.displayName}</span>
              <span className="lb-solved tabular">{row.solved} solved</span>
              <span className="lb-points tabular">{row.points.toLocaleString()}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
