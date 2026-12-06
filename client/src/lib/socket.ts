import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { SOCKET_URL } from './env';
import { useAuthStore } from '../stores/authStore';
import { refreshSession } from './api';

let socket: Socket | null = null;
let tokenUsed: string | null = null;
const roomCounts = new Map<string, number>();
const seen = new Set<string>();

function joinAll(s: Socket) {
  const rooms = [...roomCounts.keys()];
  if (rooms.length) s.emit('rooms:join', rooms, () => undefined);
}

function connect(): Socket {
  const token = useAuthStore.getState().accessToken;
  if (socket && tokenUsed === token) return socket;
  if (socket) socket.disconnect();
  tokenUsed = token;
  socket = io(SOCKET_URL || undefined, {
    path: '/socket.io',
    auth: token ? { token } : {},
    withCredentials: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
  });
  socket.on('connect', () => joinAll(socket!));
  // The server closes a signed-in socket when its token runs out or the user's role or
  // museums change. Refreshing gives a new token, and the auth store listener below
  // reconnects with it (or as a guest if the session has ended).
  socket.on('disconnect', async (reason) => {
    if (reason === 'io server disconnect' && tokenUsed) await refreshSession();
  });
  socket.on('connect_error', async (err) => {
    // Expired access token: refresh, then reconnect with the new one.
    if (/expired|jwt|unauthor/i.test(err.message)) {
      const fresh = await refreshSession();
      if (fresh) connect();
    }
  });
  return socket;
}

// Reconnect with the new identity whenever the token changes (sign in, refresh, sign out).
useAuthStore.subscribe((s, prev) => {
  if (s.accessToken !== prev.accessToken && socket) connect();
});

/** Duplicate events (same id) arriving after a reconnect are ignored. */
function fresh(payload: unknown): boolean {
  const id = (payload as { id?: string } | null)?.id;
  if (!id) return true;
  if (seen.has(id)) return false;
  seen.add(id);
  if (seen.size > 500) seen.delete(seen.values().next().value as string);
  return true;
}

type Handlers = Record<string, (payload: never) => void>;

/**
 * Join socket rooms while a component is mounted and listen for events.
 * Pages keep working without it: queries still refetch on focus.
 */
export function useLive(rooms: (string | null | undefined)[], handlers: Handlers) {
  const ref = useRef(handlers);
  ref.current = handlers;
  const key = rooms.filter(Boolean).join('|');
  const token = useAuthStore((s) => s.accessToken);

  useEffect(() => {
    const list = key ? key.split('|') : [];
    if (!list.length) return;
    const s = connect();
    for (const r of list) roomCounts.set(r, (roomCounts.get(r) ?? 0) + 1);
    if (s.connected) s.emit('rooms:join', list, () => undefined);
    const names = Object.keys(ref.current);
    const bound = names.map((name) => {
      const fn = (p: unknown) => {
        if (fresh(p)) (ref.current[name] as (x: unknown) => void)?.(p);
      };
      s.on(name, fn);
      return [name, fn] as const;
    });
    return () => {
      for (const [name, fn] of bound) s.off(name, fn);
      const leave: string[] = [];
      for (const r of list) {
        const n = (roomCounts.get(r) ?? 1) - 1;
        if (n <= 0) {
          roomCounts.delete(r);
          leave.push(r);
        } else roomCounts.set(r, n);
      }
      if (leave.length && s.connected) s.emit('rooms:leave', leave);
    };
  }, [key, token]);
}
