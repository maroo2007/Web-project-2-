import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Lock, CheckCircle2, MapPin, QrCode } from 'lucide-react';
import { api } from '../../lib/api.js';
import { ErrorState, PageLoader } from '../../components/States.jsx';
import { Certificate } from '../../components/Certificate.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';

export default function QuestView() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['play', 'quest', id], queryFn: () => api.get(`/play/quests/${id}`) });
  if (isLoading) return <PageLoader label="Unrolling the trail" />;
  if (isError) return <div className="container"><ErrorState error={error} onRetry={refetch} /></div>;
  const { quest, steps, completed, earned } = data;
  const done = steps.filter((s) => s.status === 'done').length;

  return (
    <div className="container quest-view">
      <header className="page-head">
        <p className="meta">
          <Link to={`/museums/${quest.museum.slug}`}>{quest.museum.name}</Link>
        </p>
        <h1>{quest.title}</h1>
        <p className="muted measure">{quest.summary}</p>
        <p className="tabular quest-stats">
          {done} of {steps.length} solved · {earned.toLocaleString()} points
        </p>
      </header>

      <ol className="trail-steps">
        {steps.map((s) => (
          <li key={s.id} className={`step st-${s.status}`}>
            <span className="step-marker" aria-hidden="true">
              {s.status === 'done' ? <CheckCircle2 /> : s.status === 'locked' ? <Lock /> : <span className="tabular">{s.position}</span>}
            </span>
            {s.status === 'locked' ? (
              <div className="step-body">
                <h2 className="h4">Step {s.position}</h2>
                <p className="muted">Hidden until you solve the step before it.</p>
              </div>
            ) : (
              <div className="step-body">
                <h2 className="h4">{s.title}</h2>
                <p className="muted">
                  <MapPin aria-hidden="true" className="inline-icon" /> {s.artifact.name}, {s.artifact.gallery}
                </p>
                {s.status === 'open' && (
                  <Link className="btn btn-primary btn-sm" to="/play/scan">
                    <QrCode aria-hidden="true" /> Find it and scan
                  </Link>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>

      {completed && (
        <section className="panel complete-panel" aria-labelledby="done-title">
          <h2 id="done-title">You finished the trail.</h2>
          <p className="muted">Download your certificate as a keepsake of the visit.</p>
          <Certificate name={user.displayName} quest={quest.title} museum={quest.museum.name} points={earned} />
        </section>
      )}
    </div>
  );
}
