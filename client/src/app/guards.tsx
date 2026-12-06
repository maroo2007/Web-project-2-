import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { Role } from '@musequest/shared';
import { homeFor, useAuthStore } from '../stores/authStore';
import { toast } from '../stores/uiStore';

function Booting() {
  return (
    <div className="boot" role="status">
      <span className="sr-only">Checking your session…</span>
      <span className="boot__bar" aria-hidden="true" />
    </div>
  );
}

/** Signed-out visitors go to Sign in and come back to where they were heading. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, status } = useAuthStore();
  const loc = useLocation();
  if (status === 'booting') return <Booting />;
  if (!user) {
    const next = encodeURIComponent(loc.pathname + loc.search);
    return <Navigate to={`/signin?next=${next}`} replace />;
  }
  return <>{children}</>;
}

/** The server enforces roles too; this only keeps people off pages they cannot use. */
export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user, status } = useAuthStore();
  const allowed = !!user && roles.includes(user.role);
  useEffect(() => {
    if (status === 'ready' && user && !allowed) {
      toast({ title: "You don't have access to that page", tone: 'bad' });
    }
  }, [status, user, allowed]);
  if (status === 'booting') return <Booting />;
  if (!user) return <Navigate to="/signin" replace />;
  if (!allowed) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}

export function PublicOnly({ children }: { children: ReactNode }) {
  const { user, status } = useAuthStore();
  const loc = useLocation();
  if (status === 'booting') return <Booting />;
  if (user) {
    const next = new URLSearchParams(loc.search).get('next');
    return <Navigate to={next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(user.role)} replace />;
  }
  return <>{children}</>;
}
