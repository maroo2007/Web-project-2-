import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { db } from '../db.js';
import { unauthorized } from '../lib/errors.js';

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

export function signAccessToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role, name: user.display_name }, config.jwtAccessSecret, {
    algorithm: 'HS256',
    expiresIn: config.accessTokenTtlSec,
  });
}

async function storeRefreshToken(q, userId, familyId) {
  const raw = crypto.randomBytes(48).toString('base64url');
  const row = await q.query(
    `INSERT INTO refresh_tokens (user_id, family_id, token_hash, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(secs => $4)) RETURNING id`,
    [userId, familyId, sha256(raw), config.refreshTokenTtlSec],
  );
  return { raw, id: row.rows[0].id };
}

export async function issueSession(user) {
  const { raw } = await storeRefreshToken(db, user.id, crypto.randomUUID());
  return { access: signAccessToken(user), refresh: raw };
}

// Rotation: each refresh token works once. Presenting an already-used token
// means it was copied, so the whole token family is revoked.
export async function rotateRefreshToken(raw) {
  if (!raw) throw unauthorized('Your session has ended. Sign in again.');
  const outcome = await db.tx(async (tx) => {
    const { rows } = await tx.query(
      `SELECT t.id, t.family_id, t.revoked_at, t.expires_at < now() AS expired,
              u.id AS user_id, u.role, u.display_name, u.is_active
       FROM refresh_tokens t JOIN users u ON u.id = t.user_id
       WHERE t.token_hash = $1 FOR UPDATE OF t`,
      [sha256(raw)],
    );
    const token = rows[0];
    if (!token) return { error: 'ended' };
    if (token.revoked_at) {
      // Commit the family revocation (no throw inside the transaction, or it would roll back).
      await tx.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [
        token.family_id,
      ]);
      return { error: 'reused' };
    }
    if (token.expired || !token.is_active) return { error: 'ended' };

    const next = await storeRefreshToken(tx, token.user_id, token.family_id);
    await tx.query('UPDATE refresh_tokens SET revoked_at = now(), replaced_by = $2 WHERE id = $1', [
      token.id,
      next.id,
    ]);
    const user = { id: token.user_id, role: token.role, display_name: token.display_name };
    return { user, access: signAccessToken(user), refresh: next.raw };
  });
  if (outcome.error === 'reused') throw unauthorized('This session was used somewhere else, so we signed you out for safety.');
  if (outcome.error) throw unauthorized('Your session has ended. Sign in again.');
  return outcome;
}

export async function revokeRefreshToken(raw) {
  if (!raw) return;
  const row = await db.one('SELECT family_id FROM refresh_tokens WHERE token_hash = $1', [sha256(raw)]);
  if (row) {
    await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [
      row.family_id,
    ]);
  }
}

const baseCookie = () => ({ httpOnly: true, secure: config.isProd, sameSite: 'strict' });

export function setSessionCookies(res, { access, refresh }) {
  res.cookie('mq_access', access, { ...baseCookie(), path: '/api', maxAge: config.accessTokenTtlSec * 1000 });
  res.cookie('mq_refresh', refresh, {
    ...baseCookie(),
    path: '/api/v1/auth',
    maxAge: config.refreshTokenTtlSec * 1000,
  });
  // Readable hint (no secret in it) so the browser only tries a silent refresh when a session exists.
  res.cookie('mq_session', '1', { secure: config.isProd, sameSite: 'strict', path: '/', maxAge: config.refreshTokenTtlSec * 1000 });
}

export function clearSessionCookies(res) {
  res.clearCookie('mq_access', { ...baseCookie(), path: '/api' });
  res.clearCookie('mq_refresh', { ...baseCookie(), path: '/api/v1/auth' });
  res.clearCookie('mq_session', { secure: config.isProd, sameSite: 'strict', path: '/' });
}
