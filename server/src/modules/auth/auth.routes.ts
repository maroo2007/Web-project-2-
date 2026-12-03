import { loginSchema, registerSchema } from '@musequest/shared';
import { Router, type CookieOptions, type RequestHandler, type Response } from 'express';
import { env, isProd } from '../../config/env';
import { authLimiter, refreshLimiter } from '../../config/rateLimits';
import { unauthorized } from '../../lib/errors';
import { REFRESH_TTL_MS } from '../../lib/tokens';
import { authenticate } from '../../middleware/auth';
import { parse } from '../../middleware/validate';
import { getUserDto } from '../users/userDto';
import * as auth from './auth.service';

export const REFRESH_COOKIE = 'mq_refresh';
const COOKIE_PATH = '/api/v1/auth';

// Production: frontend and API are on different sites, so the cookie must be
// SameSite=None; Secure. Development runs same-origin through the Vite proxy.
function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    path: COOKIE_PATH,
    maxAge: REFRESH_TTL_MS,
  };
}

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, cookieOptions());
}

function clearRefreshCookie(res: Response) {
  const { maxAge: _maxAge, ...opts } = cookieOptions();
  res.clearCookie(REFRESH_COOKIE, opts);
}

/** CSRF protection for the cookie-authenticated endpoints: the Origin must be allowlisted. */
const checkOrigin: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (origin && !env.CORS_ORIGINS.includes(origin.replace(/\/$/, ''))) throw new auth.OriginError();
  next();
};

export const authRouter = Router();

authRouter.post('/register', authLimiter, async (req, res) => {
  const input = parse(registerSchema, req.body);
  const session = await auth.register(input);
  setRefreshCookie(res, session.refreshToken);
  res.status(201).json({ user: session.user, accessToken: session.accessToken });
});

authRouter.post('/login', authLimiter, async (req, res) => {
  const input = parse(loginSchema, req.body);
  const session = await auth.login(input, req.ip);
  setRefreshCookie(res, session.refreshToken);
  res.json({ user: session.user, accessToken: session.accessToken });
});

authRouter.post('/refresh', refreshLimiter, checkOrigin, async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  if (!token) throw unauthorized('Sign in to continue', 'REFRESH_MISSING');
  try {
    const session = await auth.refresh(token);
    setRefreshCookie(res, session.refreshToken);
    res.json({ accessToken: session.accessToken, user: session.user });
  } catch (err) {
    clearRefreshCookie(res);
    throw err;
  }
});

authRouter.post('/logout', checkOrigin, async (req, res) => {
  await auth.logout(req.cookies?.[REFRESH_COOKIE] as string | undefined);
  clearRefreshCookie(res);
  res.status(204).end();
});

authRouter.get('/me', authenticate, async (req, res) => {
  const user = await getUserDto(req.user!.id);
  if (!user) throw unauthorized();
  res.json({ user });
});
