import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, FileText, Printer } from 'lucide-react';
import { api } from '../../lib/api';
import type { MyProgress } from '../../lib/types';
import { fmtDate, fmtNum, img, timeAgo } from '../../lib/format';
import { useAuthStore } from '../../stores/authStore';
import { BadgeSeal } from '../../components/BadgeSeal';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/States';
import { usePageTitle } from '../../lib/usePageTitle';

export default function MyQuests() {
  usePageTitle('My quests');
  const user = useAuthStore((s) => s.user)!;
  const q = useQuery({ queryKey: ['me', 'progress'], queryFn: () => api<MyProgress>('/me/progress') });

  if (q.isError)
    return (
      <div className="wrap page-pad">
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </div>
    );

  const d = q.data;
  return (
    <div className="me">
      <section className="me__head" aria-labelledby="me-title">
        <div className="wrap me__head-inner">
          <div>
            <h1 id="me-title">My quests</h1>
            <p>Your points, trails, badges and certificates.</p>
          </div>
          {/* the visitor pass: a ticket with your standing on it */}
          <div className="pass" role="group" aria-label="Your standing">
            <div className="pass__main">
              <span className="pass__name">{user.displayName}</span>
              <dl className="pass__nums">
                <div>
                  <dt>Points</dt>
                  <dd>{d ? fmtNum(d.totalPoints) : '—'}</dd>
                </div>
                <div>
                  <dt>Rank</dt>
                  <dd>{d?.rank ? `#${d.rank}` : '—'}</dd>
                </div>
                <div>
                  <dt>Badges</dt>
                  <dd>{d ? d.badges.length : '—'}</dd>
                </div>
              </dl>
            </div>
            <div className="pass__stub" aria-hidden="true">
              <span>MQ</span>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap page-pad">
        {!d ? (
          <LoadingBlock lines={8} />
        ) : (
          <div className="me__grid">
            <section aria-labelledby="inprog-title">
              <div className="section-title">
                <h2 id="inprog-title">In progress</h2>
              </div>
              {d.inProgress.length === 0 ? (
                <EmptyState
                  title="No trail on the go"
                  action={
                    <Link to="/museums" className="btn btn--sm">
                      Pick a trail <ArrowRight aria-hidden="true" />
                    </Link>
                  }
                >
                  Choose a museum and start one of its trails. The first riddle opens straight away.
                </EmptyState>
              ) : (
                <ul className="inprog">
                  {d.inProgress.map((t) => (
                    <li key={t.questId} className="inprog__item">
                      <div className="inprog__media" aria-hidden="true">
                        {t.coverUrl ? <img src={img(t.coverUrl, 500)} alt="" loading="lazy" decoding="async" /> : null}
                      </div>
                      <div className="inprog__body">
                        <h3>{t.title}</h3>
                        <p className="muted">
                          {t.museum.name} · last played {timeAgo(t.lastActivityAt)}
                        </p>
                        <div className="inprog__meter">
                          <div className="meter" role="img" aria-label={`${t.solved} of ${t.total} steps solved`}>
                            <span style={{ transform: `scaleX(${t.total ? t.solved / t.total : 0})` }} />
                          </div>
                          <span className="num">
                            {t.solved}/{t.total} · {fmtNum(t.points)} pts
                          </span>
                        </div>
                      </div>
                      <Link to={`/me/quests/${t.questId}`} className="btn btn--sm">
                        Continue <ArrowRight aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}

              <div className="section-title" style={{ marginTop: 'var(--s-8)' }}>
                <h2 id="done-title">Completed</h2>
              </div>
              {d.completed.length === 0 ? (
                <p className="muted" style={{ marginTop: 'var(--s-4)' }}>
                  Finished trails show up here with their certificate.
                </p>
              ) : (
                <ul className="done-list" aria-labelledby="done-title">
                  {d.completed.map((t) => (
                    <li key={t.questId}>
                      <div>
                        <h3>{t.title}</h3>
                        <p className="muted">
                          {t.museum.name} · finished {fmtDate(t.completedAt)} · {fmtNum(t.points)} pts
                        </p>
                      </div>
                      <Link to={`/me/quests/${t.questId}/steps/${t.lastStepId}`} className="btn btn--quiet btn--sm">
                        <FileText aria-hidden="true" /> Certificate
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <aside>
              <section className="side-block" aria-labelledby="badges-title">
                <h2 id="badges-title">
                  <Award aria-hidden="true" /> Badges
                </h2>
                {d.badges.length === 0 ? (
                  <p className="muted">Each finished trail gives you its badge.</p>
                ) : (
                  <ul className="badge-shelf">
                    {d.badges.map((b) => (
                      <li key={b.id}>
                        <BadgeSeal name={b.name} imageUrl={b.imageUrl} size={64} />
                        <span>
                          <strong>{b.name}</strong>
                          <small>{fmtDate(b.awardedAt)}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section className="side-block" aria-labelledby="certs-title">
                <h2 id="certs-title">
                  <Printer aria-hidden="true" /> Certificates
                </h2>
                {d.certificates.length === 0 ? (
                  <p className="muted">Your certificates will be listed here, ready to print.</p>
                ) : (
                  <ul className="cert-list">
                    {d.certificates.map((c) => (
                      <li key={c.code}>
                        <Link to={`/me/quests/${c.questId}/steps/${c.lastStepId}`}>
                          <strong>{c.questTitle}</strong>
                          <span>
                            {c.museumName} · {c.code}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
