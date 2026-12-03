import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';
import { forbidden, unauthorized } from '../lib/errors.js';

export const ROLES = Object.freeze({ SUPER_ADMIN: 'super_admin', CURATOR: 'curator', VISITOR: 'visitor' });

// Reads the short-lived access token from its HTTP-only cookie (or a Bearer
// header for API clients) and attaches req.user. Does not reject anonymous requests.
export function readUser(req, _res, next) {
  const header = req.get('authorization');
  const token = req.cookies?.mq_access || (header?.startsWith('Bearer ') ? header.slice(7) : null);
  if (token) {
    try {
      const payload = jwt.verify(token, config.jwtAccessSecret, { algorithms: ['HS256'] });
      req.user = { id: Number(payload.sub), role: payload.role, name: payload.name };
    } catch {
      req.user = null;
    }
  }
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) return next(unauthorized());
  next();
}

// Backend role enforcement: authorize('curator', 'super_admin').
export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
}

// Curators may only manage museums they are assigned to; super admins manage all.
export async function assertMuseumAccess(user, museumId) {
  if (!user) throw unauthorized();
  if (user.role === ROLES.SUPER_ADMIN) return;
  if (user.role === ROLES.CURATOR) {
    const row = await db.one('SELECT 1 AS ok FROM museum_staff WHERE museum_id = $1 AND user_id = $2', [
      museumId,
      user.id,
    ]);
    if (row) return;
  }
  throw forbidden('You are not on the staff of this museum.');
}

export function museumAccess(paramName = 'museumId') {
  return async (req, _res, next) => {
    try {
      await assertMuseumAccess(req.user, Number(req.params[paramName]));
      next();
    } catch (err) {
      next(err);
    }
  };
}
