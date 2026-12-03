import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { homeFor, useAuth } from '../auth/AuthContext.jsx';
import { Wordmark } from './Logo.jsx';
import { NotificationsBell } from './NotificationsBell.jsx';
import { MuseumProvider } from '../lib/museum.jsx';

const NAV = {
  visitor: [
    { to: '/play', label: 'My quests', end: true },
    { to: '/play/scan', label: 'Scan' },
    { to: '/museums', label: 'Museums' },
  ],
  curator: [
    { to: '/dashboard', label: 'Overview', end: true },
    { to: '/dashboard/activity', label: 'Activity' },
    { to: '/dashboard/artifacts', label: 'Artifacts' },
    { to: '/dashboard/quests', label: 'Quests' },
    { to: '/dashboard/reports', label: 'Reports' },
  ],
  super_admin: [
    { to: '/admin', label: 'Platform', end: true },
    { to: '/admin/museums', label: 'Museums' },
    { to: '/admin/users', label: 'Users' },
    { to: '/dashboard', label: 'Museum dashboard', end: true },
    { to: '/dashboard/activity', label: 'Activity' },
    { to: '/dashboard/artifacts', label: 'Artifacts' },
    { to: '/dashboard/quests', label: 'Quests' },
    { to: '/dashboard/reports', label: 'Reports' },
  ],
};

const ROLE_LABEL = { visitor: 'Visitor', curator: 'Curator', super_admin: 'Super admin' };

// Shared shell for every screen except the landing journey.
export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [location.pathname]);

  const links = user ? NAV[user.role] : [{ to: '/museums', label: 'Museums' }];

  return (
    <MuseumProvider>
      <div className="shell">
        <a className="skip-link" href="#content">
          Skip to content
        </a>
        <header className="topbar">
          <Link to={user ? homeFor(user) : '/'} className="topbar-brand" aria-label="MuseQuest home">
            <Wordmark />
          </Link>
          <button type="button" className="btn btn-ghost topbar-menu" aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen((o) => !o)}>
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            <span className="visually-hidden">Menu</span>
          </button>
          <nav id="main-nav" className={`topbar-nav ${open ? 'is-open' : ''}`} aria-label="Main">
            <ul>
              {links.map((l) => (
                <li key={l.to + l.label}>
                  <NavLink to={l.to} end={l.end}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="topbar-user">
              {user ? (
                <>
                  <NotificationsBell />
                  <span className="topbar-who">
                    <span className="who-name">{user.displayName}</span>
                    <span className="who-role">{ROLE_LABEL[user.role]}</span>
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={async () => {
                      await logout();
                      navigate('/');
                    }}
                  >
                    <LogOut aria-hidden="true" /> Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-ghost btn-sm">
                    Sign in
                  </Link>
                  <Link to="/register" className="btn btn-primary btn-sm">
                    Create account
                  </Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main id="content" className="page" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </MuseumProvider>
  );
}
