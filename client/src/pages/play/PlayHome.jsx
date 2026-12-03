import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { QrCode, ArrowRight } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { ErrorState, PageLoader } from '../../components/States.jsx';
import { BadgeIcon } from '../../components/BadgeIcon.jsx';

const ALL_BADGES = [
  { code: 'first_discovery', title: 'First discovery' },
  { code: 'sharp_eye', title: 'Sharp eye' },
  { code: 'unaided', title: 'Unaided' },
  { code: 'trail_complete', title: 'Trail complete' },
];

export default function PlayHome() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['play', 'me'], queryFn: () => api.get('/play/me') });
  if (isLoading) return <PageLoader label="Loading your quests" />;
  if (isError) return <div className="container"><ErrorState error={error} onRetry={refetch} /></div>;
  const earned = new Set(data.badges.map((b) => b.code));

  return (
    <div className="container play-home">
      <header className="page-head play-head">
        <div>
          <h1>Welcome back, {user.displayName.split(' ')[0]}.</h1>
          <p className="muted">
            <span className="tabular">{data.points.toLocaleString()}</span> points · rank <span className="tabular">#{data.rank}</span> · {data.solved} riddles solved
          </p>
        </div>
        <Link to="/play/scan" className="btn btn-primary">
          <QrCode aria-hidden="true" /> Scan an artifact
        </Link>
      </header>

      <section aria-labelledby="my-quests" className="block">
        <h2 id="my-quests" className="h3">Your quests</h2>
        {data.quests.length === 0 ? (
          <div className="callout">
            <p>You have not started a quest yet. Choose a museum, then scan the first artifact on its trail.</p>
            <Link to="/museums" className="btn btn-secondary btn-sm">
              Choose a museum <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <ul className="progress-list">
            {data.quests.map((q) => (
              <li key={q.id}>
                <Link to={`/play/quests/${q.id}`}>
                  <span className="pl-title">{q.title}</span>
                  <span className="muted">{q.museumName}</span>
                  <span className="trail" aria-label={`${q.done} of ${q.steps} steps solved`}>
                    {Array.from({ length: q.steps }, (_, i) => (
                      <span key={i} className={i < q.done ? 'on' : ''} />
                    ))}
                  </span>
                  <span className="tabular pl-count">
                    {q.done}/{q.steps}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="badges" className="block">
        <h2 id="badges" className="h3">Badges</h2>
        <ul className="badge-grid">
          {ALL_BADGES.map((b) => {
            const got = data.badges.find((x) => x.code === b.code);
            return (
              <li key={b.code} className={earned.has(b.code) ? 'earned' : 'locked'}>
                <BadgeIcon code={b.code} />
                <span className="badge-title">{b.title}</span>
                <span className="muted badge-desc">{got ? got.description : 'Not earned yet'}</span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
