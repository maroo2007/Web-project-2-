import type { Role } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { forbidden, notFound, unauthorized } from '../lib/errors';
import { prisma } from '../lib/prisma';
import { verifyAccessToken } from '../lib/tokens';

function bearer(req: Request): string | null {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) return null;
  return h.slice(7).trim() || null;
}

export async function userFromAccessToken(token: string) {
  const payload = verifyAccessToken(token);
  if (!payload) return null;
  return prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, role: true, displayName: true, email: true, isActive: true },
  });
}

/** Verifies the JWT, loads the user and rejects inactive accounts (master doc 13.2). */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = bearer(req);
  if (!token) throw unauthorized();
  const user = await userFromAccessToken(token);
  if (!user) throw unauthorized('Your session has expired, sign in again', 'TOKEN_INVALID');
  if (!user.isActive) throw unauthorized('This account is deactivated', 'ACCOUNT_DEACTIVATED');
  req.user = { id: user.id, role: user.role, displayName: user.displayName, email: user.email };
  next();
};

/** Like authenticate, but a missing or invalid token just means "anonymous". */
export const optionalAuth: RequestHandler = async (req, _res, next) => {
  const token = bearer(req);
  if (token) {
    const user = await userFromAccessToken(token);
    if (user && user.isActive) {
      req.user = { id: user.id, role: user.role, displayName: user.displayName, email: user.email };
    }
  }
  next();
};

export function requireRole(...roles: Role[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) throw forbidden("You don't have access to this", 'FORBIDDEN_ROLE');
    next();
  };
}

export async function canAccessMuseum(user: { id: string; role: Role }, museumId: string): Promise<boolean> {
  if (user.role === 'SUPER_ADMIN') return true;
  if (user.role !== 'CURATOR') return false;
  const link = await prisma.museumCurator.findUnique({
    where: { museumId_userId: { museumId, userId: user.id } },
    select: { museumId: true },
  });
  return Boolean(link);
}

type Resolver = (req: Request) => Promise<string | null>;

/**
 * Resolves the museum a staff route touches (from :museumId, :artifactId,
 * :questId or :reportId) and checks the curator runs it. Unknown ids are 404,
 * other museums are 403 (prevents insecure direct object references).
 */
export function requireMuseumAccess(resolve: Resolver): RequestHandler {
  return async (req, _res, next) => {
    if (!req.user) throw unauthorized();
    const museumId = await resolve(req);
    if (!museumId) throw notFound();
    if (!(await canAccessMuseum(req.user, museumId))) {
      throw forbidden("You don't have access to this museum", 'FORBIDDEN_MUSEUM');
    }
    req.museumId = museumId;
    next();
  };
}

const param = (req: Request, name: string) => String(req.params[name] ?? '');

export const museumFromParam: Resolver = async (req) =>
  (await prisma.museum.findUnique({ where: { id: param(req, 'museumId') }, select: { id: true } }))?.id ?? null;

export const museumFromArtifact: Resolver = async (req) =>
  (await prisma.artifact.findUnique({ where: { id: param(req, 'artifactId') }, select: { museumId: true } }))
    ?.museumId ?? null;

export const museumFromQuest: Resolver = async (req) =>
  (await prisma.quest.findUnique({ where: { id: param(req, 'questId') }, select: { museumId: true } }))?.museumId ??
  null;

export const museumFromReport: Resolver = async (req) =>
  (await prisma.report.findUnique({ where: { id: param(req, 'reportId') }, select: { museumId: true } }))
    ?.museumId ?? null;
