import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/AuthContext.jsx';
import { api } from './api.js';

// Which museum a staff member is working on. Curators choose among the museums
// they are assigned to; super admins can open any museum.
const MuseumContext = createContext({ museums: [], museum: null, setMuseumId: () => {} });

export function MuseumProvider({ children }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin';
  const all = useQuery({
    queryKey: ['museums', 'all-admin'],
    queryFn: () => api.get('/museums', { pageSize: 100, includeInactive: 'true' }),
    enabled: isAdmin,
  });
  const museums = useMemo(() => (isAdmin ? (all.data?.data ?? []) : (user?.museums ?? [])), [isAdmin, all.data, user]);
  const [museumId, setMuseumId] = useState(() => {
    try {
      return Number(localStorage.getItem('mq.museum')) || null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (museums.length && !museums.some((m) => m.id === museumId)) setMuseumId(museums[0].id);
  }, [museums, museumId]);
  useEffect(() => {
    try {
      if (museumId) localStorage.setItem('mq.museum', String(museumId));
    } catch {
      /* storage unavailable: keep the choice for this visit only */
    }
  }, [museumId]);

  const value = useMemo(() => ({ museums, museum: museums.find((m) => m.id === museumId) ?? null, setMuseumId }), [museums, museumId]);
  return <MuseumContext.Provider value={value}>{children}</MuseumContext.Provider>;
}

export const useMuseum = () => useContext(MuseumContext);
