import { config } from '../config.js';
import { db } from '../db.js';
import { tooMany } from '../lib/errors.js';

// Fixed-window limiter backed by Postgres so the limit holds across every
// serverless instance (an in-memory counter would reset per instance).
export function rateLimit({ name, max, windowSec = config.rateLimit.windowSec, keyFn }) {
  return async (req, res, next) => {
    try {
      const who = keyFn ? keyFn(req) : req.user?.id ? `u${req.user.id}` : `ip:${req.ip}`;
      const key = `${name}:${who}`;
      const row = await db.one(
        `INSERT INTO rate_limits (key, hits, reset_at)
         VALUES ($1, 1, now() + make_interval(secs => $2))
         ON CONFLICT (key) DO UPDATE SET
           hits = CASE WHEN rate_limits.reset_at < now() THEN 1 ELSE rate_limits.hits + 1 END,
           reset_at = CASE WHEN rate_limits.reset_at < now() THEN now() + make_interval(secs => $2) ELSE rate_limits.reset_at END
         RETURNING hits, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (reset_at - now()))))::int AS retry_after`,
        [key, windowSec],
      );
      res.set('RateLimit-Limit', String(max));
      res.set('RateLimit-Remaining', String(Math.max(0, max - row.hits)));
      if (row.hits > max) {
        res.set('Retry-After', String(row.retry_after));
        return next(tooMany(row.retry_after));
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const apiLimiter = () => rateLimit({ name: 'api', max: config.rateLimit.max });
export const authLimiter = () =>
  rateLimit({ name: 'auth', max: config.rateLimit.authMax, keyFn: (req) => `ip:${req.ip}` });
export const answerLimiter = () => rateLimit({ name: 'answer', max: 30 });
