import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready
  const queryClient = useQueryClient();

  const loadMe = useCallback(async () => {
    try {
      const { user: me } = await api.get('/auth/me');
      setUser(me ?? null);
      return me ?? null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setStatus('ready');
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = useCallback(
    async (email, password) => {
      await api.post('/auth/login', { email, password });
      return loadMe();
    },
    [loadMe],
  );

  const register = useCallback(
    async (fields) => {
      await api.post('/auth/register', fields);
      return loadMe();
    },
    [loadMe],
  );

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(() => ({ user, status, login, register, logout, reload: loadMe }), [user, status, login, register, logout, loadMe]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export const homeFor = (user) =>
  !user ? '/' : user.role === 'super_admin' ? '/admin' : user.role === 'curator' ? '/dashboard' : '/play';

export { AuthContext };
