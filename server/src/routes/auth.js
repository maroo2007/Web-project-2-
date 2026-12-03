import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db.js';
import { asyncHandler, conflict, unauthorized } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  clearSessionCookies,
  issueSession,
  revokeRefreshToken,
  rotateRefreshToken,
  setSessionCookies,
} from '../services/tokens.js';

export const router = Router();

const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(120);
export const passwordRule = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use 72 characters or fewer.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.');

const publicUser = (u) => ({ id: u.id, email: u.email, displayName: u.display_name, role: u.role });

router.post(
  '/register',
  authLimiter(),
  validate({
    body: {
      email,
      displayName: z.string().trim().min(2, 'Use at least 2 characters.').max(40, 'Use 40 characters or fewer.'),
      password: passwordRule,
    },
  }),
  asyncHandler(async (req, res) => {
    const { email: mail, displayName, password } = req.valid.body;
    const exists = await db.one('SELECT 1 FROM users WHERE email = $1', [mail]);
    if (exists) throw conflict('An account with this email already exists. Sign in instead.');
    // bcrypt with a per-password random salt, cost factor 12. Self-registration always creates a visitor.
    const hash = await bcrypt.hash(password, 12);
    const user = await db.one(
      `INSERT INTO users (email, display_name, password_hash, role) VALUES ($1, $2, $3, 'visitor')
       RETURNING id, email, display_name, role`,
      [mail, displayName, hash],
    );
    setSessionCookies(res, await issueSession(user));
    res.status(201).json({ user: publicUser(user) });
  }),
);

router.post(
  '/login',
  authLimiter(),
  validate({ body: { email, password: z.string().min(1, 'Enter your password.').max(72) } }),
  asyncHandler(async (req, res) => {
    const { email: mail, password } = req.valid.body;
    const user = await db.one(
      'SELECT id, email, display_name, role, password_hash, is_active FROM users WHERE email = $1',
      [mail],
    );
    // Same message for unknown email and wrong password, so accounts cannot be enumerated.
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) throw unauthorized('That email and password do not match.');
    if (!user.is_active) throw unauthorized('This account has been deactivated. Contact your museum administrator.');
    await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id]);
    setSessionCookies(res, await issueSession(user));
    res.json({ user: publicUser(user) });
  }),
);

router.post(
  '/refresh',
  authLimiter(),
  asyncHandler(async (req, res) => {
    try {
      const session = await rotateRefreshToken(req.cookies?.mq_refresh);
      setSessionCookies(res, session);
      res.json({ ok: true });
    } catch (err) {
      clearSessionCookies(res);
      throw err;
    }
  }),
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await revokeRefreshToken(req.cookies?.mq_refresh);
    clearSessionCookies(res);
    res.status(204).end();
  }),
);

router.get(
  '/me',
  (req, res, next) => {
    // Anonymous visitor with no session at all: a normal answer, not an error.
    // With a refresh cookie but an expired access token, answer 401 so the client refreshes.
    if (!req.user && !req.cookies?.mq_refresh) return res.json({ user: null });
    next();
  },
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await db.one('SELECT id, email, display_name, role, is_active FROM users WHERE id = $1', [req.user.id]);
    if (!user || !user.is_active) throw unauthorized();
    const museums =
      user.role === 'curator'
        ? await db.many(
            `SELECT m.id, m.slug, m.name FROM museum_staff ms JOIN museums m ON m.id = ms.museum_id
             WHERE ms.user_id = $1 ORDER BY m.name`,
            [user.id],
          )
        : [];
    res.json({ user: { ...publicUser(user), museums } });
  }),
);
