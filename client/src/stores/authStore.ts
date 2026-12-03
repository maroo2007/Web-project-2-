import { create } from 'zustand';
import type { Role } from '@musequest/shared';

export interface SessionUser {
  id: string;
  displayName: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  museums: { id: string; name: string; slug: string }[];
}

type Status = 'booting' | 'ready';

interface AuthState {
  user: SessionUser | null;
  /** The access token lives only in memory; the refresh token is an httpOnly cookie. */
  accessToken: string | null;
  status: Status;
  setSession: (user: SessionUser, accessToken: string) => void;
  setToken: (accessToken: string) => void;
  clear: () => void;
  markReady: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  status: 'booting',
  setSession: (user, accessToken) => set({ user, accessToken, status: 'ready' }),
  setToken: (accessToken) => set({ accessToken }),
  clear: () => set({ user: null, accessToken: null, status: 'ready' }),
  markReady: () => set({ status: 'ready' }),
}));

export function homeFor(role: Role | undefined): string {
  if (role === 'SUPER_ADMIN') return '/admin';
  if (role === 'CURATOR') return '/staff';
  if (role === 'VISITOR') return '/me';
  return '/';
}
