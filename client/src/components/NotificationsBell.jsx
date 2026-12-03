import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api.js';
import { useLiveTopic } from '../lib/realtime.js';
import { useMuseum } from '../lib/museum.jsx';
import { timeAgo } from '../lib/format.js';

export function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { museum } = useMuseum();
  const box = useRef(null);
  const { data } = useQuery({ queryKey: ['notifications'], queryFn: () => api.get('/notifications'), refetchInterval: 120_000 });
  const readAll = useMutation({ mutationFn: () => api.post('/notifications/read-all'), onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }) });

  // Curators hear about quest completions and finished reports instantly.
  useLiveTopic(museum ? `museum:${museum.id}` : null, (event) => {
    if (event === 'quest_completed' || event === 'report_ready') qc.invalidateQueries({ queryKey: ['notifications'] });
  });

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    const onClick = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const unread = data?.unread ?? 0;
  return (
    <div className="bell" ref={box}>
      <button type="button" className="btn btn-ghost bell-btn" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen((o) => !o)}>
        <Bell aria-hidden="true" />
        <span className="visually-hidden">Notifications{unread ? `, ${unread} unread` : ''}</span>
        {unread > 0 && (
          <span className="bell-count tabular" aria-hidden="true">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="bell-panel" role="region" aria-label="Notifications">
          <div className="bell-head">
            <strong>Notifications</strong>
            {unread > 0 && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => readAll.mutate()}>
                Mark all read
              </button>
            )}
          </div>
          {data?.data.length ? (
            <ul>
              {data.data.map((n) => (
                <li key={n.id} className={n.readAt ? '' : 'unread'}>
                  {n.link ? <Link to={n.link} onClick={() => setOpen(false)}>{n.title}</Link> : <span>{n.title}</span>}
                  {n.body && <p>{n.body}</p>}
                  <time dateTime={n.createdAt}>{timeAgo(n.createdAt)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted bell-empty">Nothing new. Quest completions and reports will show up here.</p>
          )}
        </div>
      )}
    </div>
  );
}
