import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Radio } from 'lucide-react';
import { HeroRiddles } from '../features/home/HeroRiddles';
import { Journey } from '../features/journey/Journey';
import { Leaderboard } from '../components/Leaderboard';
import { MuseumTile, MuseumTileSkeleton } from '../features/museums/MuseumTile';
import { RevealTitle, Rise } from '../components/Reveal';
import { ErrorState } from '../components/States';
import { api } from '../lib/api';
import { useLive } from '../lib/socket';
import type { LeaderRow, Museum, Page } from '../lib/types';
import { useAuthStore } from '../stores/authStore';
import { usePageTitle } from '../lib/usePageTitle';

function Explorers() {
  const qc = useQueryClient();
  const key = ['leaderboard', 'global'];
  const q = useQuery({ queryKey: key, queryFn: () => api<{ data: LeaderRow[] }>('/leaderboard', { query: { scope: 'global', limit: 10 } }) });
  useLive(['leaderboard:global'], {
    'leaderboard:update': (p: { scope: string; entries: LeaderRow[] }) => {
      if (p.scope === 'global') qc.setQueryData(key, { data: p.entries });
    },
  });
  return (
    <section id="explorers" className="explorers" aria-labelledby="explorers-title">
      <div className="wrap explorers__grid">
        <div className="explorers__intro">
          <RevealTitle>
            <span id="explorers-title">Top explorers</span>
          </RevealTitle>
          <p>
            Points from every trail in every museum. The list moves the moment someone solves a step, so leave this page open and watch it.
          </p>
          <p className="live-pill">
            <Radio aria-hidden="true" /> Live
          </p>
        </div>
        <div className="explorers__board">
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : (
            <Leaderboard rows={q.data?.data} loading={q.isPending} night caption="Global leaderboard, top 10" />
          )}
        </div>
      </div>
    </section>
  );
}

function MuseumsOnPlatform() {
  const q = useQuery({
    queryKey: ['museums', { pageSize: 6 }],
    queryFn: () => api<Page<Museum>>('/museums', { query: { pageSize: 6, page: 1 } }),
  });
  return (
    <section className="home-museums" aria-labelledby="home-museums-title">
      <div className="wrap">
        <div className="section-head">
          <div>
            <RevealTitle>
              <span id="home-museums-title">Museums on MuseQuest</span>
            </RevealTitle>
            <p>Each museum writes its own trails from the objects in its galleries.</p>
          </div>
          <Link to="/museums" className="text-link">
            All museums <ArrowRight aria-hidden="true" />
          </Link>
        </div>
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : (
          <div className="tile-grid">
            {q.isPending
              ? Array.from({ length: 3 }, (_, i) => <MuseumTileSkeleton key={i} />)
              : q.data.data.map((m, i) => (
                  <Rise key={m.id} delay={i * 0.06}>
                    <MuseumTile museum={m} />
                  </Rise>
                ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Closing() {
  const user = useAuthStore((s) => s.user);
  return (
    <section className="closing" aria-labelledby="closing-title">
      <div className="wrap closing__inner">
        <div>
          <h2 id="closing-title">Start with five riddles between the plaza and the Grand Hall.</h2>
          <p>
            “Welcome to the GEM” is the shortest trail. It begins under the hanging obelisk and ends at a granite queen that divers lifted out
            of the sea off Abu Qir.
          </p>
        </div>
        <div className="closing__actions">
          {user ? (
            <Link to="/museums/grand-egyptian-museum" className="btn btn--lg btn--night">
              Choose a trail <ArrowRight aria-hidden="true" />
            </Link>
          ) : (
            <>
              <Link to="/signup" className="btn btn--lg btn--night">
                Create a free account <ArrowRight aria-hidden="true" />
              </Link>
              <Link to="/signin" className="closing__signin">
                I already have one
              </Link>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  usePageTitle(null);
  return (
    <>
      <HeroRiddles />
      <Journey />
      <Explorers />
      <MuseumsOnPlatform />
      <Closing />
    </>
  );
}
