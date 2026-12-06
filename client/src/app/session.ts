import type { LoginInput, RegisterInput } from '@musequest/shared';
import { api, refreshSession, sessionHint } from '../lib/api';
import { useAuthStore, type SessionUser } from '../stores/authStore';
import { queryClient } from './queryClient';

interface AuthResponse {
  user: SessionUser;
  accessToken: string;
}

/** On page load the httpOnly refresh cookie restores the session. */
export async function bootSession() {
  if (sessionHint.get()) await refreshSession();
  useAuthStore.getState().markReady();
}

export async function signIn(input: LoginInput) {
  const res = await api<AuthResponse>('/auth/login', { method: 'POST', body: input, noRefresh: true });
  queryClient.clear();
  sessionHint.set(true);
  useAuthStore.getState().setSession(res.user, res.accessToken);
  return res.user;
}

export async function signUp(input: RegisterInput) {
  const res = await api<AuthResponse>('/auth/register', { method: 'POST', body: input, noRefresh: true });
  queryClient.clear();
  sessionHint.set(true);
  useAuthStore.getState().setSession(res.user, res.accessToken);
  return res.user;
}

export async function signOut() {
  try {
    await api('/auth/logout', { method: 'POST', noRefresh: true });
  } catch {
    // the server may be asleep or the session already gone: sign out locally anyway
  } finally {
    sessionHint.set(false);
    useAuthStore.getState().clear();
    queryClient.clear();
  }
}
