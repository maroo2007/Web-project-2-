import { AnimatePresence, motion } from 'framer-motion';
import type { LeaderRow } from '../lib/types';
import { fmtNum } from '../lib/format';
import { useAuthStore } from '../stores/authStore';

interface Props {
  rows: LeaderRow[] | undefined;
  loading?: boolean;
  night?: boolean;
  caption: string;
}

/** Ranked rows animate to their new place when a live update arrives. */
export function Leaderboard({ rows, loading, night, caption }: Props) {
  const me = useAuthStore((s) => s.user?.id);
  if (loading) {
    return (
      <ol className={`board ${night ? 'board--night' : ''}`} aria-busy="true" aria-label={caption}>
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="board__row">
            <div className={`skeleton ${night ? 'skeleton--night' : ''}`} style={{ height: 22, width: '100%' }} />
          </li>
        ))}
      </ol>
    );
  }
  if (!rows?.length) {
    return <p className={night ? 'board-empty board-empty--night' : 'board-empty'}>Nobody has solved a riddle here yet. The first name on this wall could be yours.</p>;
  }
  const top = rows[0]?.points || 1;
  return (
    <ol className={`board ${night ? 'board--night' : ''}`} aria-label={caption}>
      <AnimatePresence initial={false}>
        {rows.map((r) => (
          <motion.li
            key={r.userId}
            layout
            className={`board__row ${r.userId === me ? 'is-me' : ''}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ layout: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } }}
          >
            <span className="board__rank">
              <span className="sr-only">Rank </span>
              {String(r.rank).padStart(2, '0')}
            </span>
            <span className="board__name">
              <span className="board__name-text">{r.displayName}</span>
              {r.userId === me ? <span className="tag tag--sun">You</span> : null}
            </span>
            <span className="board__bar" aria-hidden="true">
              <span style={{ transform: `scaleX(${Math.max(0.04, r.points / top)})` }} />
            </span>
            <span className="board__pts">
              {fmtNum(r.points)} <small>pts</small>
            </span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ol>
  );
}
