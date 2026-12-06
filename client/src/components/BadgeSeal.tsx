import { img } from '../lib/format';

/**
 * A badge is a round seal: the uploaded badge image if there is one,
 * otherwise a cartouche drawn around the badge's initials.
 */
export function BadgeSeal({ name, imageUrl, size = 72, dim = false }: { name: string; imageUrl?: string | null; size?: number; dim?: boolean }) {
  if (imageUrl) {
    return (
      <span className={`seal ${dim ? 'seal--dim' : ''}`} style={{ width: size, height: size }}>
        <img src={img(imageUrl, size * 2)} alt="" width={size} height={size} />
      </span>
    );
  }
  const initials = name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !/^(the|of|and|to|on|in|at|a|an)$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return (
    <svg className={`seal ${dim ? 'seal--dim' : ''}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill="#EA7200" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="#2E251C" strokeWidth="1.5" strokeDasharray="2 3.2" />
      <rect x="29" y="22" width="42" height="56" rx="21" fill="#FCF5F3" stroke="#2E251C" strokeWidth="2.5" />
      <line x1="29" y1="80" x2="71" y2="80" stroke="#2E251C" strokeWidth="3" />
      <text x="50" y="57" textAnchor="middle" fontFamily="Bricolage Grotesque Variable, sans-serif" fontWeight="800" fontSize="22" fill="#2E251C">
        {initials || 'MQ'}
      </text>
    </svg>
  );
}
