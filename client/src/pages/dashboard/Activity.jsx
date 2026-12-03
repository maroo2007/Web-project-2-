import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { useDebounced } from '../../lib/useDebounced.js';
import { rules } from '../../lib/validators.js';
import { NeedsMuseum, StaffHeader } from '../../components/StaffHeader.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorState, InlineLoader } from '../../components/States.jsx';

const EMPTY = { q: '', questId: '', status: '', via: '', from: '', to: '', sort: 'recent' };

function ActivityTable({ museum }) {
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const q = useDebounced(filters.q, 300);
  const rangeError = rules.dateRange(filters.from, filters.to);
  const quests = useQuery({ queryKey: ['staff', 'quests', museum.id], queryFn: () => api.get(`/museums/${museum.id}/quests`) });
  const params = { ...filters, q, page, pageSize: 15 };
  const query = useQuery({
    queryKey: ['staff', 'activity', museum.id, params],
    queryFn: () => api.get(`/dashboard/museums/${museum.id}/activity`, params),
    placeholderData: keepPreviousData,
    enabled: !rangeError,
  });
  const set = (k) => (e) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    setPage(1);
  };
  const active = Object.entries(filters).filter(([k, v]) => v && k !== 'sort').length;

  return (
    <>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()} aria-label="Filter activity">
        <div className="field grow">
          <label htmlFor="a-q">Visitor</label>
          <div className="input-icon">
            <Search aria-hidden="true" />
            <input id="a-q" type="search" className="input" placeholder="Search by name" value={filters.q} onChange={set('q')} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="a-quest">Quest</label>
          <select id="a-quest" className="input" value={filters.questId} onChange={set('questId')}>
            <option value="">All quests</option>
            {quests.data?.data.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="a-status">Status</label>
          <select id="a-status" className="input" value={filters.status} onChange={set('status')}>
            <option value="">Any</option>
            <option value="solved">Solved</option>
            <option value="in_progress">In progress</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="a-via">Opened by</label>
          <select id="a-via" className="input" value={filters.via} onChange={set('via')}>
            <option value="">Any</option>
            <option value="qr">QR scan</option>
            <option value="code">Typed code</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="a-from">From</label>
          <input id="a-from" type="date" className="input" value={filters.from} onChange={set('from')} />
        </div>
        <div className="field">
          <label htmlFor="a-to">To</label>
          <input id="a-to" type="date" className="input" value={filters.to} onChange={set('to')} aria-invalid={rangeError ? 'true' : undefined} aria-describedby={rangeError ? 'a-range' : undefined} />
        </div>
        <div className="field">
          <label htmlFor="a-sort">Sort by</label>
          <select id="a-sort" className="input" value={filters.sort} onChange={set('sort')}>
            <option value="recent">Most recent</option>
            <option value="attempts">Most attempts</option>
            <option value="points">Most points</option>
          </select>
        </div>
        {active > 0 && (
          <button type="button" className="btn btn-ghost btn-sm filters-clear" onClick={() => { setFilters(EMPTY); setPage(1); }}>
            <X aria-hidden="true" /> Clear {active} {active === 1 ? 'filter' : 'filters'}
          </button>
        )}
        {rangeError && <p id="a-range" className="form-error filters-error" role="alert">{rangeError}</p>}
      </form>

      {query.isLoading && <InlineLoader label="Loading activity" />}
      {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}
      {query.data && query.data.data.length === 0 && <EmptyState title="No activity matches">Loosen a filter or widen the dates.</EmptyState>}
      {query.data && query.data.data.length > 0 && (
        <div className="table-wrap panel" aria-busy={query.isFetching}>
          <table className="data-table">
            <caption className="visually-hidden">Visitor progress on each riddle</caption>
            <thead>
              <tr>
                <th scope="col">Visitor</th>
                <th scope="col">Quest · step</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Attempts</th>
                <th scope="col" className="num">Hints</th>
                <th scope="col">Opened by</th>
                <th scope="col" className="num">Points</th>
                <th scope="col">Last activity</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((r, i) => (
                <tr key={`${r.visitor}-${r.challenge}-${i}`}>
                  <td>{r.visitor}</td>
                  <td>
                    {r.quest} · {r.position}. {r.challenge}
                  </td>
                  <td>
                    <span className={`tag ${r.completedAt ? 'tag-ok' : 'tag-warn'}`}>{r.completedAt ? 'Solved' : 'In progress'}</span>
                  </td>
                  <td className="num tabular">{r.attempts}</td>
                  <td className="num tabular">{r.hintsUsed}</td>
                  <td>{r.via === 'qr' ? 'QR scan' : r.via === 'code' ? 'Typed code' : '—'}</td>
                  <td className="num tabular">{r.points}</td>
                  <td className="tabular">{formatDateTime(r.completedAt || r.startedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pagination={query.data?.pagination} onPage={setPage} label="rows" />
    </>
  );
}

export default function Activity() {
  return (
    <div className="container wide">
      <StaffHeader title="Visitor activity" />
      <NeedsMuseum>{(museum) => <ActivityTable key={museum.id} museum={museum} />}</NeedsMuseum>
    </div>
  );
}
