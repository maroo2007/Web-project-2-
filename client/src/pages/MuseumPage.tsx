import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Footprints, MapPin } from 'lucide-react';
import { api, ApiError, errorMessage } from '../lib/api';
import type { LeaderRow, Museum, PublicQuest } from '../lib/types';
import { useAuthStore } from '../stores/authStore';
import { toast } from '../stores/uiStore';
import { useLive } from '../lib/socket';
import { Leaderboard } from '../components/Leaderboard';
import { BadgeSeal } from '../components/BadgeSeal';
import { EmptyState, ErrorState, LoadingBlock } from '../components/States';
import { RevealTitle, Rise } from '../components/Reveal';
import { img } from '../lib/format';
import { usePageTitle } from '../lib/usePageTitle';
import NotFound from './NotFound';

function TrailAction({ quest, slug }: { quest: PublicQuest; slug: string }) {
  const user = useAuthStore((s) => s.user);
  const nav = useNavigate();
  const qc = useQueryClient();
  const start = useMutation({
    mutationFn: () => api<{ firstStepId: string }>(`/quests/${quest.id}/start`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['museum', slug, 'quests'] });
      qc.invalidateQueries({ queryKey: ['me'] });
      nav(`/me/quests/${quest.id}`);
    },
    onError: (e) => toast({ title: 'Could not start this trail', message: errorMessage(e), tone: 'bad' }),
  });

  if (!user)
    return (
      <Link to={`/signin?next=${encodeURIComponent(`/museums/${slug}`)}`} className="btn btn--ghost">
        Sign in to start
      </Link>
    );
  if (user.role !== 'VISITOR') return <span className="tag tag--muted">Visitor accounts play trails</span>;
  if (quest.myStatus === 'COMPLETED')
    return (
      <Link to={`/me/quests/${quest.id}`} className="btn btn--quiet">
        <CheckCircle2 aria-hidden="true" /> Completed, view trail
      </Link>
    );
  if (quest.myStatus === 'IN_PROGRESS')
    return (
      <Link to={`/me/quests/${quest.id}`} className="btn">
        Continue, {quest.mySolved ?? 0} of {quest.stepCount} solved <ArrowRight aria-hidden="true" />
      </Link>
    );
  return (
    <button type="button" className="btn" onClick={() => start.mutate()} disabled={start.isPending}>
      {start.isPending ? 'Starting…' : 'Start trail'} <ArrowRight aria-hidden="true" />
    </button>
  );
}

export default function MuseumPage() {
  const { slug = '' } = useParams();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const museum = useQuery({ queryKey: ['museum', slug], queryFn: () => api<{ museum: Museum }>(`/museums/${slug}`) });
  const quests = useQuery({
    queryKey: ['museum', slug, 'quests', user?.id ?? 'anon'],
    queryFn: () => api<{ data: PublicQuest[] }>(`/museums/${slug}/quests`),
    enabled: museum.isSuccess,
  });
  const boardKey = ['museum', slug, 'leaderboard'];
  const board = useQuery({
    queryKey: boardKey,
    queryFn: () => api<{ data: LeaderRow[] }>(`/museums/${slug}/leaderboard`, { query: { limit: 10 } }),
    enabled: museum.isSuccess,
  });
  const m = museum.data?.museum;
  usePageTitle(m?.name ?? 'Museum');
  useLive([m ? `leaderboard:museum:${m.id}` : null], {
    'leaderboard:update': (p: { scope: string; museumId?: string; entries: LeaderRow[] }) => {
      if (p.scope === 'museum' && p.museumId === m?.id) qc.setQueryData(boardKey, { data: p.entries });
    },
  });

  if (museum.isError && museum.error instanceof ApiError && museum.error.status === 404) return <NotFound />;

  return (
    <>
      <section className="banner banner--tall" aria-labelledby="museum-title">
        <div className="banner__bg" aria-hidden="true">
          {m?.coverUrl ? <img src={img(m.coverUrl, 1800)} alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} /> : null}
        </div>
        <div className="wrap banner__inner">
          <nav aria-label="Breadcrumb" className="crumbs">
            <Link to="/museums">Museums</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{m?.name ?? '…'}</span>
          </nav>
          {m ? (
            <>
              <h1 id="museum-title">{m.name}</h1>
              <p className="banner__meta">
                <MapPin aria-hidden="true" /> {m.city} · {m.questCount} {m.questCount === 1 ? 'trail' : 'trails'} · {m.artifactCount} objects
              </p>
            </>
          ) : (
            <h1 id="museum-title" className="sr-only">
              Loading museum
            </h1>
          )}
        </div>
      </section>

      <div className="wrap page-pad">
        {museum.isError ? (
          <ErrorState error={museum.error} onRetry={() => museum.refetch()} />
        ) : !m ? (
          <LoadingBlock lines={5} />
        ) : (
          <div className="museum-grid">
            <div>
              <p className="museum-desc">{m.description}</p>
              <div className="museum-trails">
                <RevealTitle>Trails</RevealTitle>
                {quests.isError ? (
                  <ErrorState error={quests.error} onRetry={() => quests.refetch()} />
                ) : quests.isPending ? (
                  <LoadingBlock lines={6} />
                ) : quests.data.data.length === 0 ? (
                  <EmptyState title="No trails yet">This museum has not published a trail yet. Check back soon.</EmptyState>
                ) : (
                  <ol className="trail-list">
                    {quests.data.data.map((t, i) => (
                      <Rise key={t.id} delay={i * 0.05}>
                        <li className="trail-item">
                          <BadgeSeal name={t.badge.name} imageUrl={t.badge.imageUrl} size={76} dim={t.myStatus !== 'COMPLETED' && !!user} />
                          <div className="trail-item__body">
                            <h3>{t.title}</h3>
                            <p>{t.description}</p>
                            <p className="trail-item__meta">
                              <Footprints aria-hidden="true" /> {t.stepCount} steps · badge “{t.badge.name}”
                            </p>
                            {t.myStatus === 'IN_PROGRESS' ? (
                              <div className="meter" aria-label={`${t.mySolved ?? 0} of ${t.stepCount} solved`}>
                                <span style={{ transform: `scaleX(${(t.mySolved ?? 0) / t.stepCount})` }} />
                              </div>
                            ) : null}
                          </div>
                          <div className="trail-item__action">
                            <TrailAction quest={t} slug={slug} />
                          </div>
                        </li>
                      </Rise>
                    ))}
                  </ol>
                )}
              </div>
            </div>
            <aside className="museum-board" aria-labelledby="museum-board-title">
              <h2 id="museum-board-title">Top explorers here</h2>
              <p className="muted">Points earned on this museum’s trails. Updates live.</p>
              {board.isError ? (
                <ErrorState error={board.error} onRetry={() => board.refetch()} />
              ) : (
                <Leaderboard rows={board.data?.data} loading={board.isPending} caption={`Top explorers at ${m.name}`} />
              )}
            </aside>
          </div>
        )}
      </div>
    </>
  );
}
