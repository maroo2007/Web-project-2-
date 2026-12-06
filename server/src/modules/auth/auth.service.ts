import { randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Role } from '@prisma/client';
import { AppError, conflict, forbidden, unauthorized } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { cleanRequired } from '../../lib/sanitize';
import {
  REFRESH_TTL_MS,
  hashRefreshToken,
  newRefreshToken,
  signAccessToken,
} from '../../lib/tokens';
import { getUserDto, type UserDto } from '../users/userDto';

export const BCRYPT_COST = 12;

// Compared against when the email does not exist, so a login takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-0', 4);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export interface Session {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
}

async function issueRefreshToken(userId: string, familyId: string = randomUUID()) {
  const token = newRefreshToken();
  const row = await prisma.refreshToken.create({
    data: {
      userId,
      tokenHash: hashRefreshToken(token),
      familyId,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
    select: { id: true },
  });
  return { token, id: row.id };
}

async function startSession(userId: string, role: Role): Promise<Session> {
  const { token } = await issueRefreshToken(userId);
  const user = await getUserDto(userId);
  return { user: user!, accessToken: signAccessToken(userId, role), refreshToken: token };
}

export async function register(input: { displayName: string; email: string; password: string }): Promise<Session> {
  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (existing) throw conflict('An account with this email already exists', 'EMAIL_TAKEN');
  const user = await prisma.user.create({
    data: {
      displayName: cleanRequired(input.displayName, 'displayName', 2),
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: 'VISITOR', // sign-up always creates a visitor (master doc 3)
    },
    select: { id: true, role: true },
  });
  return startSession(user.id, user.role);
}

export async function login(input: { email: string; password: string }, ip?: string): Promise<Session> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, role: true, passwordHash: true, isActive: true },
  });
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) {
    logger.warn({ ip }, 'Failed sign-in attempt');
    throw unauthorized('Email or password is incorrect', 'INVALID_CREDENTIALS');
  }
  if (!user.isActive) throw forbidden('This account is deactivated', 'ACCOUNT_DEACTIVATED');
  return startSession(user.id, user.role);
}

/**
 * Refresh token rotation with reuse detection (master doc 13.1): the used token is
 * revoked and replaced by a new one in the same family. Presenting an already
 * revoked token revokes the whole family.
 */
export async function refresh(token: string): Promise<Session> {
  const row = await prisma.refreshToken.findUnique({
    where: { tokenHash: hashRefreshToken(token) },
    include: { user: { select: { id: true, role: true, isActive: true } } },
  });
  if (!row) throw unauthorized('Your session has expired, sign in again', 'REFRESH_INVALID');

  if (row.revokedAt) {
    await revokeFamily(row.familyId);
    logger.warn({ userId: row.userId, familyId: row.familyId }, 'Refresh token reuse detected; family revoked');
    throw unauthorized('Your session has expired, sign in again', 'REFRESH_REUSED');
  }
  if (row.expiresAt.getTime() <= Date.now()) {
    throw unauthorized('Your session has expired, sign in again', 'REFRESH_EXPIRED');
  }
  if (!row.user.isActive) {
    await revokeAllForUser(row.userId);
    throw unauthorized('This account is deactivated', 'ACCOUNT_DEACTIVATED');
  }

  const next = newRefreshToken();
  const nextHash = hashRefreshToken(next);
  const rotated = await prisma.$transaction(async (tx) => {
    // Only one concurrent request can win the rotation of a given token.
    const claimed = await tx.refreshToken.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (claimed.count !== 1) return null;
    const created = await tx.refreshToken.create({
      data: {
        userId: row.userId,
        tokenHash: nextHash,
        familyId: row.familyId,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
      select: { id: true },
    });
    await tx.refreshToken.update({ where: { id: row.id }, data: { replacedBy: created.id } });
    return created;
  });
  if (!rotated) {
    await revokeFamily(row.familyId);
    throw unauthorized('Your session has expired, sign in again', 'REFRESH_REUSED');
  }

  const user = await getUserDto(row.userId);
  return { user: user!, accessToken: signAccessToken(row.user.id, row.user.role), refreshToken: next };
}

export async function logout(token: string | undefined): Promise<void> {
  if (!token) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: hashRefreshToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeFamily(familyId: string) {
  await prisma.refreshToken.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeAllForUser(userId: string) {
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export class OriginError extends AppError {
  constructor() {
    super(403, 'ORIGIN_NOT_ALLOWED', 'This request came from a site that is not allowed');
  }
}
