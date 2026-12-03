import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MapPin } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { Leaderboard } from '../components/Leaderboard.jsx';
import { ErrorState, PageLoader } from '../components/States.jsx';

const DIFFICULTY = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

export default function MuseumDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['museum', slug], queryFn: () => api.get(`/museums/${slug}`) });

  if (isLoading) return <PageLoader label="Opening the museum" />;
  if (isError) return <div className="container"><ErrorState error={error} onRetry={refetch} title={error.status === 404 ? 'Museum not found' : undefined} /></div>;
  const { museum, quests } = data;

  return (
    <div className="container museum-detail">
      <header className="page-head">
        <p className="meta"><MapPin aria-hidden="true" /> {museum.city}, {museum.country}</p>
        <h1>{museum.name}</h1>
        <p className="muted measure">{museum.description}</p>
      </header>
      <div className="split">
        <section aria-labelledby="quests-title">
          <h2 id="quests-title" className="h3">Quests</h2>
          {quests.length === 0 ? (
            <p className="muted">No quests are open here yet.</p>
          ) : (
            <ul className="quest-list">
              {quests.map((q) => (
                <li key={q.id}>
                  <div>
                    <h3>{q.title}</h3>
                    <p className="muted">{q.summary}</p>
                    <span className="meta tabular">{q.steps} steps · {DIFFICULTY[q.difficulty]}</span>
                  </div>
                  <Link className="btn btn-primary btn-sm" to={user ? `/play/quests/${q.id}` : '/register'}>
                    {user ? 'Open quest' : 'Sign up to play'} <ArrowRight aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-labelledby="lb-title">
          <h2 id="lb-title" className="h3">Top explorers here</h2>
          <Leaderboard museumId={museum.id} limit={5} />
        </section>
      </div>
    </div>
  );
}
