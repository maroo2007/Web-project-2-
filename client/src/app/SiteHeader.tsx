import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, LogOut, Menu, Ticket, UserRound, X } from 'lucide-react';
import { Logo } from '../components/Logo';
import { homeFor, useAuthStore } from '../stores/authStore';
import { signOut } from './session';
import { ROLE_LABEL } from '../lib/format';

function useNavLinks() {
  const user = useAuthStore((s) => s.user);
  const links: { to: string; label: string; end?: boolean }[] = [
    { to: '/museums', label: 'Museums' },
    { to: '/#how-it-works', label: 'How it works' },
    { to: '/#explorers', label: 'Leaderboard' },
  ];
  if (user?.role === 'VISITOR') links.push({ to: '/me', label: 'My quests', end: true });
  if (user?.role === 'CURATOR') links.push({ to: '/staff', label: 'Dashboard' });
  if (user?.role === 'SUPER_ADMIN') {
    links.push({ to: '/staff', label: 'Museum tools' });
    links.push({ to: '/admin', label: 'Platform' });
  }
  return links;
}

function AccountMenu() {
  const user = useAuthStore((s) => s.user)!;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const nav = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        ref.current?.querySelector<HTMLButtonElement>('button')?.focus();
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      className="account"
      ref={ref}
      onBlur={(e) => {
        // tabbing out of the menu closes it
        if (open && !ref.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button type="button" className="account__btn" aria-label={`Account menu for ${user.displayName}`} aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((v) => !v)}>
        <UserRound aria-hidden="true" />
        <span className="account__name">{user.displayName}</span>
        <ChevronDown aria-hidden="true" className="account__chev" />
      </button>
      <AnimatePresence>
        {open ? (
          <motion.div
            className="account__menu"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            <p className="account__who">
              <strong>{user.displayName}</strong>
              <span>{ROLE_LABEL[user.role]}</span>
            </p>
            <Link to={homeFor(user.role)} onClick={() => setOpen(false)}>
              {user.role === 'VISITOR' ? 'My quests' : user.role === 'CURATOR' ? 'Dashboard' : 'Platform'}
            </Link>
            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await signOut();
                nav('/');
              }}
            >
              <LogOut aria-hidden="true" /> Sign out
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export function SiteHeader() {
  const user = useAuthStore((s) => s.user);
  const links = useNavLinks();
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [sheet, setSheet] = useState(false);
  const burger = useRef<HTMLButtonElement>(null);
  const loc = useLocation();

  useEffect(() => setSheet(false), [loc.pathname, loc.hash]);

  // Slides away while reading down, comes back on the first scroll up.
  useEffect(() => {
    let last = window.scrollY;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = window.scrollY;
        setScrolled(y > 8);
        if (Math.abs(y - last) > 6) setHidden(y > last && y > 240);
        last = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = sheet ? 'hidden' : '';
    if (!sheet) return;
    // keyboard: focus moves into the open sheet, Tab cycles between the burger and the
    // sheet's links, and Escape closes it and returns focus to the burger
    const items = () => [burger.current, ...document.querySelectorAll<HTMLElement>('#nav-sheet a, #nav-sheet button')].filter(Boolean) as HTMLElement[];
    const t = window.setTimeout(() => items()[1]?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSheet(false);
        burger.current?.focus();
      }
      if (e.key === 'Tab') {
        const list = items();
        const i = list.indexOf(document.activeElement as HTMLElement);
        const next = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : i === list.length - 1 ? 0 : i + 1;
        e.preventDefault();
        list[next]?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey);
    };
  }, [sheet]);

  return (
    <header className={`site-header ${hidden && !sheet ? 'is-hidden' : ''} ${scrolled ? 'is-scrolled' : ''}`}>
      <div className="site-header__inner wrap">
        <Logo />
        <nav className="site-nav" aria-label="Main">
          <ul>
            {links.map((l) => (
              <li key={l.to}>
                {/* hash links point into the home page; they are never the "current" page */}
                {l.to.includes('#') ? (
                  <Link to={l.to}>{l.label}</Link>
                ) : (
                  <NavLink to={l.to} end={l.end}>
                    {l.label}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
        </nav>
        <div className="site-header__actions">
          {user ? (
            <AccountMenu />
          ) : (
            <Link to="/signin" className="site-header__signin">
              Sign in
            </Link>
          )}
          {!user || user.role === 'VISITOR' ? (
            <Link to="/museums/grand-egyptian-museum" className="btn btn--ghost btn--sm site-header__cta">
              <Ticket aria-hidden="true" /> Start a trail
            </Link>
          ) : null}
          <button ref={burger} type="button" className="icon-btn site-header__burger" aria-expanded={sheet} aria-controls="nav-sheet" onClick={() => setSheet((v) => !v)}>
            {sheet ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            <span className="sr-only">{sheet ? 'Close menu' : 'Open menu'}</span>
          </button>
        </div>
      </div>
      <AnimatePresence>
        {sheet ? (
          <motion.nav
            id="nav-sheet"
            className="nav-sheet"
            aria-label="Main"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)', transition: { duration: 0.22 } }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <ul>
              {links.map((l, i) => (
                <motion.li key={l.to} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 + i * 0.04 }}>
                  {l.to.includes('#') ? (
                    <Link to={l.to}>{l.label}</Link>
                  ) : (
                    <NavLink to={l.to} end={l.end}>
                      {l.label}
                    </NavLink>
                  )}
                </motion.li>
              ))}
              {!user ? (
                <>
                  <li>
                    <NavLink to="/signin">Sign in</NavLink>
                  </li>
                  <li>
                    <NavLink to="/signup">Create account</NavLink>
                  </li>
                </>
              ) : null}
            </ul>
            {!user || user.role === 'VISITOR' ? (
              <Link to="/museums/grand-egyptian-museum" className="btn btn--lg btn--block">
                <Ticket aria-hidden="true" /> Start a trail at the GEM
              </Link>
            ) : null}
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
