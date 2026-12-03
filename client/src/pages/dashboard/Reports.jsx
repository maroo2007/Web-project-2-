import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileBarChart } from 'lucide-react';
import { api } from '../../lib/api.js';
import { daysAgo, formatDate, formatDateTime } from '../../lib/format.js';
import { useLiveTopic } from '../../lib/realtime.js';
import { rules } from '../../lib/validators.js';
import { NeedsMuseum, StaffHeader } from '../../components/StaffHeader.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorState, InlineLoader } from '../../components/States.jsx';

function ReportList({ museum }) {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [from, setFrom] = useState(daysAgo(7));
  const [to, setTo] = useState(daysAgo(0));
  const [message, setMessage] = useState('');
  const rangeError = rules.dateRange(from, to);
  const key = ['staff', 'reports', museum.id];
  const reports = useQuery({
    queryKey: [...key, page],
    queryFn: () => api.get(`/museums/${museum.id}/reports`, { page, pageSize: 5 }),
    placeholderData: keepPreviousData,
    // While a job is queued, check back every few seconds as a fallback to the live push.
    refetchInterval: (q) => (q.state.data?.pending?.length ? 4000 : false),
  });
  const request = useMutation({
    mutationFn: () => api.post(`/museums/${museum.id}/reports`, { from, to }),
    onSuccess: () => {
      setMessage('Report queued. It is generated in the background and appears below when ready.');
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (err) => setMessage(err.message),
  });
  useLiveTopic(`museum:${museum.id}`, (event) => event === 'report_ready' && qc.invalidateQueries({ queryKey: key }));

  return (
    <>
      <form
        className="panel editor"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!rangeError) request.mutate();
        }}
        aria-label="Generate a report"
      >
        <h2 className="h4">Generate a report</h2>
        <p className="muted small">A report for yesterday is also generated automatically every morning.</p>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="r-from">From</label>
            <input id="r-from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="r-to">To</label>
            <input id="r-to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} aria-invalid={rangeError ? 'true' : undefined} aria-describedby={rangeError ? 'r-err' : undefined} />
            {rangeError && <span id="r-err" className="error" role="alert">{rangeError}</span>}
          </div>
        </div>
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={request.isPending || Boolean(rangeError)}>
            <FileBarChart aria-hidden="true" /> {request.isPending ? 'Queueing…' : 'Generate report'}
          </button>
          {message && <span className="muted" role="status">{message}</span>}
        </div>
      </form>

      {reports.data?.pending?.length > 0 && (
        <p className="callout" role="status">
          <span className="dot-pulse" aria-hidden="true" /> {reports.data.pending.length} report{reports.data.pending.length > 1 ? 's' : ''} generating…
        </p>
      )}
      {reports.isLoading && <InlineLoader label="Loading reports" />}
      {reports.isError && <ErrorState error={reports.error} onRetry={reports.refetch} />}
      {reports.data?.data.length === 0 && <EmptyState title="No reports yet">Generate one above, or wait for tomorrow morning's.</EmptyState>}
      <ul className="report-list">
        {reports.data?.data.map((r) => (
          <li key={r.id} className="panel">
            <header>
              <h3 className="h4">
                {formatDate(r.periodStart)}
                {r.periodEnd !== r.periodStart && ` – ${formatDate(r.periodEnd)}`}
              </h3>
              <span className="muted small">Generated {formatDateTime(r.generatedAt)}</span>
            </header>
            <dl className="report-totals">
              <div><dt>Scans</dt><dd className="tabular">{r.data.totals.scans}</dd></div>
              <div><dt>Visitors</dt><dd className="tabular">{r.data.totals.visitors}</dd></div>
              <div><dt>Solved</dt><dd className="tabular">{r.data.totals.solved}</dd></div>
              <div><dt>Hints used</dt><dd className="tabular">{r.data.totals.hints}</dd></div>
            </dl>
            <div className="report-cols">
              <div>
                <h4>Most scanned</h4>
                {r.data.topArtifacts.length ? (
                  <ol>{r.data.topArtifacts.map((a) => <li key={a.code}>{a.name} <span className="muted tabular">({a.scans})</span></li>)}</ol>
                ) : <p className="muted small">No scans in this period.</p>}
              </div>
              <div>
                <h4>Hardest riddles</h4>
                {r.data.hardest.length ? (
                  <ol>{r.data.hardest.map((h) => <li key={h.title}>{h.title} <span className="muted tabular">({h.attempts} attempts, {h.solved} solved)</span></li>)}</ol>
                ) : <p className="muted small">No attempts in this period.</p>}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Pagination pagination={reports.data?.pagination} onPage={setPage} label="reports" />
    </>
  );
}

export default function Reports() {
  return (
    <div className="container wide">
      <StaffHeader title="Reports" />
      <NeedsMuseum>{(museum) => <ReportList key={museum.id} museum={museum} />}</NeedsMuseum>
    </div>
  );
}
