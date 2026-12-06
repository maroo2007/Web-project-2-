import { Link } from 'react-router-dom';

/** The mark is an obelisk standing in an orange square: the first stop of the first trail. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <rect width="40" height="40" fill="#EA7200" />
      <path d="M20 5.5 23.6 11.2V31.5H16.4V11.2Z" fill="#2E251C" />
      <path d="M20 5.5 23.6 11.2H16.4Z" fill="#FCF5F3" opacity=".9" />
      <rect x="11" y="31.5" width="18" height="2.6" fill="#2E251C" />
    </svg>
  );
}

export function Logo({ to = '/', light = false }: { to?: string; light?: boolean }) {
  return (
    <Link to={to} className={`logo${light ? ' logo--light' : ''}`} aria-label="MuseQuest home">
      <LogoMark />
      <span className="logo__word">
        Muse<span>Quest</span>
      </span>
    </Link>
  );
}
