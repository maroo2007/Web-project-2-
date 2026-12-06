import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { reportRequestSchema, type ReportRequestInput } from '@musequest/shared';
import { Download, FileBarChart, Loader2 } from 'lucide-react';
import { api, download, errorMessage } from '../../lib/api';
import type { Page, ReportDetail, ReportRow } from '../../lib/types';
import { daysAgo, fmtDate, fmtDateTime } from '../../lib/format';
import { useLive } from '../../lib/socket';
import { useUrlState } from '../../lib/useUrlState';
import { TextField } from '../../components/Field';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/States';
import { toast } from '../../stores/uiStore';
import { OverviewCharts, StatCards } from './Overview';
import { usePageTitle } from '../../lib/usePageTitle';

const STATUS_TAG: Record<ReportRow['status'], string> = {
  QUEUED: 'tag',
  RUNNING: 'tag tag--sun',
  READY: 'tag tag--ok',
  FAILED: 'tag tag--bad',
};
const STATUS_LABEL: Record<ReportRow['status'], string> = { QUEUED: 'Queued', RUNNING: 'Building', READY: 'Ready', FAILED: 'Failed' };

function RequestForm({ museumId }: { museumId: string }) {
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
  } = useForm<ReportRequestInput>({ resolver: zodResolver(reportRequestSchema), mode: 'onChange', defaultValues: { from: daysAgo(30), to: daysAgo(1) } });
  const submit = handleSubmit(async (v) => {
    setErr(null);
    try {
      await api(`/staff/museums/${museumId}/reports`, { method: 'POST', body: v });
      qc.invalidateQueries({ queryKey: ['staff', museumId, 'reports'] });
      toast({ title: 'Report requested', message: 'It is being built in the background. You will be told here when it is ready.' });
    } catch (e) {
      setErr(errorMessage(e));
    }
  });
  return (
    <form className="panel report-form" onSubmit={submit} noValidate aria-labelledby="req-title">
      <div className="panel__head">
        <h2 id="req-title">Request a report</h2>
      </div>
      <div className="panel__body form-grid">
        {err ? <div className="notice notice--bad" role="alert">{err}</div> : null}
        <div className="form-row">
          <TextField label="From" type="date" required registration={register('from')} error={errors.from?.message} />
          <TextField label="To" type="date" required registration={register('to')} error={errors.to?.message} />
        </div>
        <p className="field__hint">Up to 366 days. A daily report for yesterday is also built every morning at 07:00 Cairo time.</p>
        <div>
          <button type="submit" className="btn" disabled={isSubmitting || !isValid}>
            <FileBarChart aria-hidden="true" /> {isSubmitting ? 'Requesting…' : 'Build report'}
          </button>
        </div>
      </div>
    </form>
  );
}

function ReportView({ id }: { id: string }) {
  const q = useQuery({ queryKey: ['staff', 'report', id], queryFn: () => api<{ report: ReportDetail }>(`/staff/reports/${id}`) });
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <LoadingBlock lines={8} />;
  const r = q.data.report;
  return (
    <div className="report-view">
      <div className="report-view__head">
        <p>
          <strong>
            {fmtDate(r.rangeFrom)} to {fmtDate(r.rangeTo)}
          </strong>{' '}
          · {r.type === 'DAILY' ? 'Daily report' : `Requested by ${r.requestedBy?.displayName ?? 'staff'}`}
        </p>
        {r.status === 'READY' ? (
          <button
            type="button"
            className="btn btn--sm"
            onClick={() => download(`/staff/reports/${r.id}/download`, `musequest-report-${r.rangeFrom.slice(0, 10)}-${r.rangeTo.slice(0, 10)}.csv`).catch((e) => toast({ title: 'Download failed', message: errorMessage(e), tone: 'bad' }))}
          >
            <Download aria-hidden="true" /> Download CSV
          </button>
        ) : null}
      </div>
      {r.status === 'FAILED' ? (
        <div className="notice notice--bad">{r.error ?? 'The report could not be built.'}</div>
      ) : r.status !== 'READY' || !r.result ? (
        <div className="notice">
          <Loader2 aria-hidden="true" className="spin" /> This report is still being built.
        </div>
      ) : (
        <>
          <StatCards cards={r.result.cards} />
          <OverviewCharts data={r.result} />
        </>
      )}
    </div>
  );
}

export default function Reports() {
  usePageTitle('Reports');
  const { museumId = '' } = useParams();
  const qc = useQueryClient();
  const [f, setF] = useUrlState({ type: '', page: '1', open: '' });
  const page = Math.max(1, Number(f.page) || 1);
  const list = useQuery({
    queryKey: ['staff', museumId, 'reports', f.type, page],
    queryFn: () => api<Page<ReportRow>>(`/staff/museums/${museumId}/reports`, { query: { type: f.type, page, pageSize: 10 } }),
    placeholderData: keepPreviousData,
  });
  const onDone = (failed: boolean) => (p: { reportId: string; museumId: string; from: string; to: string }) => {
    if (p.museumId !== museumId) return;
    qc.invalidateQueries({ queryKey: ['staff', museumId, 'reports'] });
    qc.invalidateQueries({ queryKey: ['staff', 'report', p.reportId] });
    toast({
      title: failed ? 'A report failed' : 'Report ready',
      message: `${fmtDate(p.from)} to ${fmtDate(p.to)}`,
      tone: failed ? 'bad' : 'ok',
    });
  };
  useLive([`museum:${museumId}:staff`], { 'report:ready': onDone(false), 'report:failed': onDone(true) });

  return (
    <>
      <div className="page-headline">
        <div>
          <h1>Reports</h1>
          <p>Engagement for any date range: the dashboard numbers, top artifacts, hardest steps and completion rate.</p>
        </div>
      </div>
      <div className="reports-layout">
        <RequestForm museumId={museumId} />
        <section aria-labelledby="list-title">
          <div className="reports-list-head">
            <h2 id="list-title">All reports</h2>
            <div className="field" style={{ minWidth: 180 }}>
              <label className="field__label" htmlFor="rtype">
                Type
              </label>
              <select id="rtype" className="select" value={f.type} onChange={(e) => setF({ type: e.target.value })}>
                <option value="">All</option>
                <option value="DAILY">Daily</option>
                <option value="CUSTOM">Requested</option>
              </select>
            </div>
          </div>
          {list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : !list.data ? (
            <LoadingBlock lines={6} />
          ) : list.data.data.length === 0 ? (
            <EmptyState title="No reports yet">Request one on the left, or wait for tomorrow morning’s daily report.</EmptyState>
          ) : (
            <ul className="report-list">
              {list.data.data.map((r) => (
                <li key={r.id}>
                  <div>
                    <strong>
                      {fmtDate(r.rangeFrom)}
                      {r.rangeFrom.slice(0, 10) !== r.rangeTo.slice(0, 10) ? ` to ${fmtDate(r.rangeTo)}` : ''}
                    </strong>
                    <span className="muted">
                      {r.type === 'DAILY' ? 'Daily' : `Requested by ${r.requestedBy?.displayName ?? 'staff'}`} · {fmtDateTime(r.createdAt)}
                    </span>
                  </div>
                  <span className={STATUS_TAG[r.status]}>
                    {r.status === 'RUNNING' || r.status === 'QUEUED' ? <Loader2 aria-hidden="true" className="spin" /> : null}
                    {STATUS_LABEL[r.status]}
                  </span>
                  <button type="button" className="btn btn--quiet btn--sm" onClick={() => setF({ open: r.id, page: f.page })}>
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
          {list.data ? <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={10} onPage={(p) => setF({ page: String(p) })} label="Report pages" /> : null}
        </section>
      </div>
      <Modal open={!!f.open} title="Engagement report" onClose={() => setF({ open: '', page: f.page })} wide>
        {f.open ? <ReportView id={f.open} /> : null}
      </Modal>
    </>
  );
}
