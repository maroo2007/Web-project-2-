import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { api } from '../../lib/api';
import type { Page, QuestRow, VisitorRow } from '../../lib/types';
import { fmtDateTime, fmtNum } from '../../lib/format';
import { useDebounced, useUrlState } from '../../lib/useUrlState';
import { Pagination } from '../../components/Pagination';
import { SortHeader } from '../../components/SortHeader';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/States';
import { usePageTitle } from '../../lib/usePageTitle';

const PAGE_SIZE = 20;

export default function Activity() {
  usePageTitle('Visitor activity');
  const { museumId = '' } = useParams();
  const [f, setF] = useUrlState({ q: '', questId: '', status: '', from: '', to: '', sort: '-lastActivityAt', page: '1' });
  const [text, setText] = useState(f.q);
  const q = useDebounced(text);
  useEffect(() => {
    if (q !== f.q) setF({ q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const page = Math.max(1, Number(f.page) || 1);

  const quests = useQuery({
    queryKey: ['staff', museumId, 'quests', 'all'],
    queryFn: () => api<Page<QuestRow>>(`/staff/museums/${museumId}/quests`, { query: { pageSize: 50 } }),
  });
  const list = useQuery({
    queryKey: ['staff', museumId, 'visitors', f.q, f.questId, f.status, f.from, f.to, f.sort, page],
    queryFn: () =>
      api<Page<VisitorRow>>(`/staff/museums/${museumId}/visitors`, {
        query: { q: f.q, questId: f.questId, status: f.status, from: f.from, to: f.to, sort: f.sort, page, pageSize: PAGE_SIZE },
      }),
    placeholderData: keepPreviousData,
  });
  const sortProps = { sort: f.sort, onSort: (s: string) => setF({ sort: s }) };
  const anyFilter = f.q || f.questId || f.status || f.from || f.to;

  return (
    <>
      <div className="page-headline">
        <div>
          <h1>Visitor activity</h1>
          <p>Every visitor’s progress on this museum’s trails.</p>
        </div>
      </div>
      <div className="filters" role="search" aria-label="Filter visitors">
        <div className="field">
          <label className="field__label" htmlFor="vq">
            Visitor name
          </label>
          <input id="vq" type="search" className="input" value={text} placeholder="Search names" onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="vquest">
            Trail
          </label>
          <select id="vquest" className="select" value={f.questId} onChange={(e) => setF({ questId: e.target.value })}>
            <option value="">All trails</option>
            {quests.data?.data.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="vstatus">
            Status
          </label>
          <select id="vstatus" className="select" value={f.status} onChange={(e) => setF({ status: e.target.value })}>
            <option value="">Any status</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="vfrom">
            Last active from
          </label>
          <input id="vfrom" type="date" className="input" value={f.from} max={f.to || undefined} onChange={(e) => setF({ from: e.target.value })} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="vto">
            to
          </label>
          <input id="vto" type="date" className="input" value={f.to} min={f.from || undefined} onChange={(e) => setF({ to: e.target.value })} />
        </div>
      </div>

      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <LoadingBlock lines={10} />
      ) : list.data.data.length === 0 ? (
        <EmptyState
          title={anyFilter ? 'No visitors match these filters' : 'No visitors yet'}
          action={
            anyFilter ? (
              <button
                type="button"
                className="btn btn--quiet btn--sm"
                onClick={() => {
                  setText('');
                  setF({ q: '', questId: '', status: '', from: '', to: '' });
                }}
              >
                Clear filters
              </button>
            ) : undefined
          }
        >
          {anyFilter ? 'Widen the dates or clear a filter.' : 'Progress appears here once visitors start a trail.'}
        </EmptyState>
      ) : (
        <div tabIndex={0} className={`table-wrap ${list.isPlaceholderData ? 'is-stale' : ''}`}>
          <table className="table">
            <caption className="sr-only">Visitor progress, sorted by {f.sort.replace('-', '')}</caption>
            <thead>
              <tr>
                <SortHeader field="visitorName" label="Visitor" {...sortProps} />
                <th scope="col">Trail</th>
                <th scope="col">Status</th>
                <SortHeader field="solved" label="Steps" num {...sortProps} />
                <SortHeader field="points" label="Points" num {...sortProps} />
                <th scope="col" className="num">
                  Hints
                </th>
                <SortHeader field="startedAt" label="Started" {...sortProps} />
                <SortHeader field="lastActivityAt" label="Last activity" {...sortProps} />
              </tr>
            </thead>
            <tbody>
              {list.data.data.map((r) => (
                <tr key={r.progressId}>
                  <td>
                    <strong>{r.visitorName}</strong>
                  </td>
                  <td>{r.questTitle}</td>
                  <td>{r.status === 'COMPLETED' ? <span className="tag tag--ok">Completed</span> : <span className="tag">In progress</span>}</td>
                  <td className="num">
                    {r.solved}/{r.total}
                  </td>
                  <td className="num">{fmtNum(r.points)}</td>
                  <td className="num">{r.hintsUsed}</td>
                  <td className="nowrap">{fmtDateTime(r.startedAt)}</td>
                  <td className="nowrap">{fmtDateTime(r.lastActivityAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data ? (
        <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={PAGE_SIZE} onPage={(p) => setF({ page: String(p) })} label="Visitor pages" />
      ) : null}
    </>
  );
}
