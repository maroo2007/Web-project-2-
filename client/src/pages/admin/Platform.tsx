import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { RotateCw } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import type { AdminStats, JobsView } from '../../lib/types';
import { fmtDateTime, fmtDay, fmtNum } from '../../lib/format';
import { useLive } from '../../lib/socket';
import { ChartCard, CHART } from '../../components/ChartCard';
import { ErrorState, LoadingBlock } from '../../components/States';
import { toast } from '../../stores/uiStore';
import { usePageTitle } from '../../lib/usePageTitle';

const STATE_TAG: Record<string, string> = {
  created: 'tag',
  retry: 'tag tag--sun',
  active: 'tag tag--sun',
  completed: 'tag tag--ok',
  failed: 'tag tag--bad',
  cancelled: 'tag tag--muted',
};

function Jobs() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin', 'jobs'], queryFn: () => api<JobsView>('/admin/jobs'), refetchInterval: 30_000 });
  useLive(['admin'], { 'job:update': () => qc.invalidateQueries({ queryKey: ['admin', 'jobs'] }) });
  const retry = useMutation({
    mutationFn: (id: string) => api(`/admin/jobs/${id}/retry`, { method: 'POST' }),
    onSuccess: () => {
      toast({ title: 'Job queued again', tone: 'ok' });
      qc.invalidateQueries({ queryKey: ['admin', 'jobs'] });
    },
    onError: (e) => toast({ title: 'Retry failed', message: errorMessage(e), tone: 'bad' }),
  });
  return (
    <section className="panel" aria-labelledby="jobs-title">
      <div className="panel__head">
        <div>
          <h2 id="jobs-title">Background jobs</h2>
          <p>Daily reports at 07:00 Cairo time and reports requested by curators. Updates live.</p>
        </div>
      </div>
      <div className="panel__body">
        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !q.data ? (
          <LoadingBlock lines={5} />
        ) : (
          <>
            <div className="table-wrap" tabIndex={0} style={{ marginBottom: 'var(--s-5)' }}>
              <table className="table">
                <caption className="sr-only">Jobs per queue and state</caption>
                <thead>
                  <tr>
                    <th scope="col">Queue</th>
                    <th scope="col" className="num">Waiting</th>
                    <th scope="col" className="num">Running</th>
                    <th scope="col" className="num">Retrying</th>
                    <th scope="col" className="num">Done</th>
                    <th scope="col" className="num">Failed</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.queues.map((r) => (
                    <tr key={r.name}>
                      <td>
                        <code>{r.name}</code>
                      </td>
                      <td className="num">{r.created}</td>
                      <td className="num">{r.active}</td>
                      <td className="num">{r.retry}</td>
                      <td className="num">{r.completed}</td>
                      <td className="num">{r.failed ? <strong style={{ color: 'var(--bad)' }}>{r.failed}</strong> : 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <h3 style={{ marginBottom: 'var(--s-3)' }}>Last 10 jobs</h3>
            {q.data.recent.length === 0 ? (
              <p className="muted">No jobs have run yet.</p>
            ) : (
              <div className="table-wrap" tabIndex={0}>
                <table className="table">
                  <caption className="sr-only">Last 10 jobs</caption>
                  <thead>
                    <tr>
                      <th scope="col">Queue</th>
                      <th scope="col">State</th>
                      <th scope="col">Created</th>
                      <th scope="col" className="num">Duration</th>
                      <th scope="col">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.recent.map((j) => (
                      <tr key={j.id}>
                        <td>
                          <code>{j.name}</code>
                        </td>
                        <td>
                          <span className={STATE_TAG[j.state] ?? 'tag'}>{j.state}</span>
                        </td>
                        <td className="nowrap">{fmtDateTime(j.createdOn)}</td>
                        <td className="num">{j.durationMs != null ? `${(j.durationMs / 1000).toFixed(1)} s` : '—'}</td>
                        <td>
                          {j.state === 'failed' ? (
                            <button type="button" className="btn btn--quiet btn--sm" onClick={() => retry.mutate(j.id)} disabled={retry.isPending}>
                              <RotateCw aria-hidden="true" /> Retry
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default function Platform() {
  usePageTitle('Platform');
  const q = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => api<AdminStats>('/admin/stats') });
  const t = q.data?.totals;
  return (
    <>
      <div className="page-headline">
        <div>
          <h1>Platform</h1>
          <p>Totals across every museum, sign-ups, solved steps and the job queue.</p>
        </div>
      </div>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.data || !t ? (
        <LoadingBlock lines={8} />
      ) : (
        <>
          <dl className="stats">
            {[
              ['Museums', t.museums],
              ['Visitors', t.visitors],
              ['Curators', t.curators],
              ['Trails published', t.questsPublished],
              ['Steps solved', t.stepsSolved],
              ['Trails completed', t.questsCompleted],
            ].map(([label, v]) => (
              <div className="stat" key={label as string}>
                <dt className="stat__label">{label}</dt>
                <dd className="stat__value" style={{ margin: 0 }}>
                  {fmtNum(v as number)}
                </dd>
              </div>
            ))}
          </dl>
          <div className="dash-grid">
            <ChartCard
              title="New sign-ups per day"
              description="Last 30 days."
              rows={q.data.signupsPerDay}
              columns={[
                { key: 'date', label: 'Day', format: (v) => fmtDay(String(v)) },
                { key: 'count', label: 'Sign-ups', num: true },
              ]}
            >
              <ResponsiveContainer>
                <AreaChart data={q.data.signupsPerDay} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="date" tickFormatter={fmtDay} tick={CHART.tick} tickLine={false} axisLine={{ stroke: CHART.sand }} minTickGap={24} />
                  <YAxis tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip labelFormatter={(v) => fmtDay(String(v))} contentStyle={{ borderRadius: 0, borderColor: CHART.sand }} />
                  <Area type="monotone" dataKey="count" name="Sign-ups" stroke={CHART.sun} fill="#FDEBD9" strokeWidth={2.5} />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
            <ChartCard
              title="Steps solved per day"
              description="Across all museums, last 30 days."
              rows={q.data.solvesPerDay}
              columns={[
                { key: 'date', label: 'Day', format: (v) => fmtDay(String(v)) },
                { key: 'count', label: 'Steps solved', num: true },
              ]}
            >
              <ResponsiveContainer>
                <BarChart data={q.data.solvesPerDay} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke={CHART.grid} vertical={false} />
                  <XAxis dataKey="date" tickFormatter={fmtDay} tick={CHART.tick} tickLine={false} axisLine={{ stroke: CHART.sand }} minTickGap={24} />
                  <YAxis tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip labelFormatter={(v) => fmtDay(String(v))} cursor={{ fill: '#FCF5F3' }} contentStyle={{ borderRadius: 0, borderColor: CHART.sand }} />
                  <Bar dataKey="count" name="Steps solved" fill={CHART.ink} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}
      <div style={{ marginTop: 'var(--s-6)' }}>
        <Jobs />
      </div>
    </>
  );
}
