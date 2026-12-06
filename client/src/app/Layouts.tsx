import { useEffect, useState } from 'react';
import { NavLink, Navigate, useLocation, useNavigate, useOutlet, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useQuery } from '@tanstack/react-query';
import { ArrowUp } from 'lucide-react';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import { Toasts, WakingBanner } from '../components/Toasts';
import { useAuthStore } from '../stores/authStore';
import { toast } from '../stores/uiStore';
import { useLive } from '../lib/socket';
import { api } from '../lib/api';
import type { StaffMuseum } from '../lib/types';
import { ErrorState, LoadingBlock, EmptyState } from '../components/States';

function NotificationListener() {
  const id = useAuthStore((s) => s.user?.id);
  useLive([id ? `user:${id}` : null], {
    notification: (n: { title: string; message: string; kind: string }) =>
      toast({ title: n.title, message: n.message, tone: n.kind === 'REPORT_FAILED' ? 'bad' : 'ok' }),
  });
  return null;
}

function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const on = () => setShow(window.scrollY > 900);
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <AnimatePresence>
      {show ? (
        <motion.button
          type="button"
          className="to-top no-print"
          aria-label="Back to top"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp aria-hidden="true" />
        </motion.button>
      ) : null}
    </AnimatePresence>
  );
}

/** Scroll to top on navigation, or to the #hash target when there is one. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const t = window.setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }), 80);
      return () => window.clearTimeout(t);
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function AnimatedOutlet({ keyBy }: { keyBy: string }) {
  const outlet = useOutlet();
  const reduce = useReducedMotion();
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={keyBy}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, transition: { duration: 0.12 } }}
        transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
      >
        {outlet}
      </motion.div>
    </AnimatePresence>
  );
}

export function SiteLayout() {
  const { pathname } = useLocation();
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <WakingBanner />
      <NotificationListener />
      <ScrollManager />
      <main id="main" tabIndex={-1} className="site-main">
        <AnimatedOutlet keyBy={pathname.split('/').slice(0, 3).join('/')} />
      </main>
      <SiteFooter />
      <BackToTop />
      <Toasts />
    </>
  );
}

// ---------- curator workspace ----------

export function useStaffMuseums() {
  return useQuery({ queryKey: ['staff', 'museums'], queryFn: () => api<{ data: StaffMuseum[] }>('/staff/museums') });
}

/** /staff → the first museum this curator runs. */
export function StaffIndex() {
  const q = useStaffMuseums();
  if (q.isPending) return <div className="wrap page-pad"><LoadingBlock /></div>;
  if (q.isError) return <div className="wrap page-pad"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>;
  const first = q.data.data[0];
  if (!first)
    return (
      <div className="wrap page-pad">
        <EmptyState title="No museum assigned yet">A super admin assigns curators to museums. Ask them to add you to one.</EmptyState>
      </div>
    );
  return <Navigate to={`/staff/${first.id}`} replace />;
}

export function StaffLayout() {
  const { museumId = '' } = useParams();
  const q = useStaffMuseums();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const current = q.data?.data.find((m) => m.id === museumId);
  const sub = pathname.split('/').slice(3).join('/');

  const tabs = [
    { to: `/staff/${museumId}`, label: 'Overview', end: true },
    { to: `/staff/${museumId}/activity`, label: 'Visitor activity' },
    { to: `/staff/${museumId}/artifacts`, label: 'Artifacts' },
    { to: `/staff/${museumId}/quests`, label: 'Trails' },
    { to: `/staff/${museumId}/reports`, label: 'Reports' },
  ];

  return (
    <div className="workspace">
      <div className="workspace__band">
        <div className="wrap workspace__band-inner">
          <div className="workspace__title">
            <span className="workspace__kicker-free">Curator workspace</span>
            <label className="museum-pick">
              <span className="sr-only">Museum</span>
              <select
                className="select"
                value={museumId}
                onChange={(e) => nav(`/staff/${e.target.value}${sub ? '/' + sub.split('/')[0] : ''}`)}
                disabled={!q.data}
              >
                {!current && <option value={museumId}>{q.isError ? 'Museums didn’t load. Refresh to try again' : 'Loading museums…'}</option>}
                {q.data?.data.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <nav className="tabs" aria-label="Curator sections">
            {tabs.map((t) => (
              <NavLink key={t.to} to={t.to} end={t.end}>
                {t.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>
      {q.isSuccess && !current ? (
        <div className="wrap page-pad">
          <EmptyState title="You don't run this museum">Pick one of your museums from the list above.</EmptyState>
        </div>
      ) : (
        <div className="wrap page-pad">
          <AnimatedOutlet keyBy={pathname} />
        </div>
      )}
    </div>
  );
}

export function AdminLayout() {
  const { pathname } = useLocation();
  return (
    <div className="workspace">
      <div className="workspace__band">
        <div className="wrap workspace__band-inner">
          <div className="workspace__title">
            <span className="workspace__kicker-free">Super admin</span>
            <strong className="workspace__name">MuseQuest platform</strong>
          </div>
          <nav className="tabs" aria-label="Admin sections">
            <NavLink to="/admin" end>
              Platform
            </NavLink>
            <NavLink to="/admin/users">Users</NavLink>
            <NavLink to="/admin/museums">Museums</NavLink>
          </nav>
        </div>
      </div>
      <div className="wrap page-pad">
        <AnimatedOutlet keyBy={pathname} />
      </div>
    </div>
  );
}
