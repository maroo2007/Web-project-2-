import type { Request, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { isTest } from './env';

// Limits from master doc 13.4. Skipped in the automated test environment so the
// integration tests can sign in many times from one IP.
function limiter(windowMs: number, limit: number, message: string, perUser = false): RequestHandler {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => isTest,
    ...(perUser ? { keyGenerator: (req: Request) => req.user?.id ?? req.ip ?? 'anonymous' } : {}),
    handler: (_req, res) => {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message } });
    },
  });
}

const MIN = 60 * 1000;

export const globalLimiter = limiter(15 * MIN, 300, 'Too many requests, slow down a little');
// The end-to-end suite signs in more than 10 times in a few minutes from one machine, so a local
// or CI run may raise this with AUTH_RATE_LIMIT_MAX. Production leaves it unset (10).
const authMax = Number(process.env.AUTH_RATE_LIMIT_MAX) > 0 ? Number(process.env.AUTH_RATE_LIMIT_MAX) : 10;
export const authLimiter = limiter(15 * MIN, authMax, 'Too many attempts, try again in a few minutes');
export const refreshLimiter = limiter(15 * MIN, 30, 'Too many attempts, try again in a few minutes');
export const answerLimiter = limiter(MIN, 20, 'Too many answers, wait a minute and try again', true);
export const uploadLimiter = limiter(60 * MIN, 30, 'Too many uploads, try again later', true);
