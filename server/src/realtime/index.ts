import { randomUUID } from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server, type Socket } from 'socket.io';
import { env } from '../config/env';
import { logger } from '../lib/logger';
import { canAccessMuseum, userFromAccessToken } from '../middleware/auth';
import { getLeaderboard } from '../modules/leaderboard/leaderboard.service';
import type { AuthUser } from '../types/express';

// Real-time updates (master doc 11.10 and 12.1). Every payload carries an `id`
// so clients can drop duplicates after a reconnect.

let io: Server | null = null;

export interface FeedItem {
  id: string;
  type: string;
  createdAt: Date | string;
  visitorName: string;
  artifactName: string | null;
  questTitle: string | null;
}

export type NotificationKind = 'BADGE_EARNED' | 'QUEST_COMPLETED' | 'REPORT_READY' | 'REPORT_FAILED';

export interface NotificationPayload {
  kind: NotificationKind;
  title: string;
  message: string;
  link?: string;
}

const UUID = '[0-9a-fA-F-]{36}';
const ROOM_PATTERNS = {
  global: /^leaderboard:global$/,
  museumBoard: new RegExp(`^leaderboard:museum:(${UUID})$`),
  staff: new RegExp(`^museum:(${UUID}):staff$`),
  user: new RegExp(`^user:(${UUID})$`),
  admin: /^admin$/,
};

/** Same rules as the REST middleware: public boards for anyone, staff rooms need museum access. */
export async function canJoinRoom(user: AuthUser | undefined, room: string): Promise<boolean> {
  if (ROOM_PATTERNS.global.test(room) || ROOM_PATTERNS.museumBoard.test(room)) return true;
  if (!user) return false;
  const staff = room.match(ROOM_PATTERNS.staff);
  if (staff) return canAccessMuseum(user, staff[1]);
  const own = room.match(ROOM_PATTERNS.user);
  if (own) return own[1] === user.id;
  if (ROOM_PATTERNS.admin.test(room)) return user.role === 'SUPER_ADMIN';
  return false;
}

type Ack = (result: { joined: string[]; denied: string[] }) => void;

function toRoomList(input: unknown): string[] {
  const list = Array.isArray(input) ? input : typeof input === 'string' ? [input] : [];
  return list.filter((r): r is string => typeof r === 'string' && r.length <= 120).slice(0, 20);
}

export function initRealtime(server: HttpServer): Server {
  io = new Server(server, {
    path: '/socket.io',
    cors: { origin: env.CORS_ORIGINS, credentials: true },
  });

  // Handshake: an access token in auth.token identifies the user. No token is an
  // anonymous connection (public leaderboards only). A bad or expired token is
  // rejected so the client refreshes and reconnects.
  io.use(async (socket, next) => {
    try {
      const token = (socket.handshake.auth as { token?: unknown } | undefined)?.token;
      if (typeof token === 'string' && token.length > 0) {
        const user = await userFromAccessToken(token);
        if (!user || !user.isActive) return next(new Error('UNAUTHORIZED'));
        socket.data.user = { id: user.id, role: user.role, displayName: user.displayName, email: user.email };
        socket.data.expiresAt = ((jwt.decode(token) as jwt.JwtPayload | null)?.exp ?? 0) * 1000;
      }
      next();
    } catch (err) {
      next(err as Error);
    }
  });

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as AuthUser | undefined;
    if (user) void socket.join(`user:${user.id}`);

    // The socket's identity is the token it connected with, so it ends when the token does.
    // The client then refreshes and reconnects, and its rooms are checked again.
    const expiresAt = socket.data.expiresAt as number | undefined;
    const expiry = user && expiresAt ? setTimeout(() => socket.disconnect(true), Math.max(0, expiresAt - Date.now())) : null;
    socket.on('disconnect', () => {
      if (expiry) clearTimeout(expiry);
    });

    // A small per-socket budget for room changes: 30 requests a minute.
    let budget = 30;
    const refill = setInterval(() => (budget = 30), 60_000);
    socket.on('disconnect', () => clearInterval(refill));
    const spend = () => budget-- > 0;

    socket.on('rooms:join', async (rooms: unknown, ack?: Ack) => {
      const joined: string[] = [];
      const denied: string[] = [];
      if (!spend()) {
        if (typeof ack === 'function') ack({ joined, denied: toRoomList(rooms) });
        return;
      }
      for (const room of toRoomList(rooms)) {
        try {
          if (await canJoinRoom(user, room)) {
            await socket.join(room);
            joined.push(room);
          } else {
            denied.push(room);
          }
        } catch {
          denied.push(room);
        }
      }
      if (typeof ack === 'function') ack({ joined, denied });
    });

    socket.on('rooms:leave', async (rooms: unknown, ack?: (r: { left: string[] }) => void) => {
      if (!spend()) return;
      const left = toRoomList(rooms);
      for (const room of left) await socket.leave(room);
      if (typeof ack === 'function') ack({ left });
    });
  });

  logger.info('Socket.IO ready on /socket.io');
  return io;
}

/**
 * Drops every open socket of these users. Used when an admin changes someone's role,
 * status or museums: the client reconnects with a fresh token and its rooms are
 * authorised again, so a removed curator stops receiving that museum's feed at once.
 */
export function disconnectUsers(userIds: string[]) {
  if (!io) return;
  for (const id of userIds) io.in(`user:${id}`).disconnectSockets(true);
}

export function closeRealtime() {
  io?.close();
  io = null;
}

function emit(room: string, event: string, payload: Record<string, unknown>) {
  if (!io) return;
  io.to(room).emit(event, { id: randomUUID(), ...payload });
}

/** Recomputes and pushes the museum and global top 10 after points change. */
export async function broadcastLeaderboards(museumId: string) {
  if (!io) return;
  try {
    const [museum, global] = await Promise.all([getLeaderboard(10, museumId), getLeaderboard(10)]);
    emit(`leaderboard:museum:${museumId}`, 'leaderboard:update', { scope: 'museum', museumId, entries: museum });
    emit('leaderboard:global', 'leaderboard:update', { scope: 'global', entries: global });
  } catch (err) {
    logger.error({ err }, 'Leaderboard broadcast failed');
  }
}

export function emitActivity(museumId: string, item: FeedItem) {
  if (!io) return;
  io.to(`museum:${museumId}:staff`).emit('activity:new', { id: item.id, museumId, item });
}

export function notifyUser(userId: string, n: NotificationPayload) {
  emit(`user:${userId}`, 'notification', { ...n });
}

export function emitReportEvent(
  event: 'report:ready' | 'report:failed',
  payload: { reportId: string; museumId: string; from: string; to: string },
) {
  emit(`museum:${payload.museumId}:staff`, event, payload);
}

export function emitJobUpdate(payload: { id: string; queue: string; state: string }) {
  if (!io) return;
  io.to('admin').emit('job:update', payload);
}
