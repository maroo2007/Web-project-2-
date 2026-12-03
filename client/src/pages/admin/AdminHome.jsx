import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../lib/api.js';
import { formatDateTime } from '../../lib/format.js';
import { SERIES, SignupChart } from '../../components/charts.jsx';
import { ErrorState, PageLoader } from '../../components/States.jsx';

const JOB_LABEL = { museum_report: 'Museum report', daily_reports: 'Daily report run' };

export default function AdminHome() {
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['admin', 'platform'], queryFn: () => api.get('/dashboard/platform') });
  if (isLoading) return <PageLoader label="Loading the platform" />;
  if (isError) return <div className="container"><ErrorState error={error} onRetry={refetch} /></div>;
  const t = data.totals;
  return (
    <div className="container wide">
      <header className="page-head">
        <h1>Platform</h1>
        <p className="muted">Everything across every museum on MuseQuest, last 30 days.</p>
      </header>
      <div className="dash-grid">
        <dl className="kpis panel">
          <div><dt>Active museums</dt><dd className="tabular">{t.museums}</dd></div>
          <div><dt>Visitors</dt><dd className="tabular">{t.visitors}</dd></div>
          <div><dt>Curators</dt><dd className="tabular">{t.curators}</dd></div>
          <div><dt>Scans</dt><dd className="tabular">{t.scans30d}</dd></div>
          <div><dt>Riddles solved</dt><dd className="tabular">{t.solved30d}</dd></div>
        </dl>
        <section className="panel span-2" aria-labelledby="p-signups">
          <h2 id="p-signups" className="h4">New accounts per day</h2>
          <SignupChart data={data.signups} />
        </section>
        <section className="panel" aria-labelledby="p-museums">
          <h2 id="p-museums" className="h4">Scans by museum</h2>
          <ResponsiveContainer width="100%" height={Math.max(160, data.byMuseum.length * 44)}>
            <BarChart data={data.byMuseum} layout="vertical" margin={{ left: 0, right: 16 }}>
              <CartesianGrid stroke="#132a5a" horizontal={false} />
              <XAxis type="number" allowDecimals={false} stroke="#9aa8c9" fontSize={12} tickLine={false} />
              <YAxis type="category" dataKey="name" width={150} stroke="#9aa8c9" fontSize={12} tickLine={false} />
              <Tooltip contentStyle={{ background: '#040b1e', border: '1px solid #24407a', color: '#f6eedc' }} cursor={{ fill: 'rgba(227,184,92,0.08)' }} />
              <Bar dataKey="scans" fill={SERIES.scans} radius={[0, 3, 3, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </section>
        <section className="panel span-3" aria-labelledby="p-jobs">
          <h2 id="p-jobs" className="h4">Background jobs</h2>
          {data.jobs.length === 0 ? (
            <p className="muted">No jobs have run yet. The daily report run starts at 05:00 UTC.</p>
          ) : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th scope="col">Job</th><th scope="col">Status</th><th scope="col" className="num">Attempts</th><th scope="col">Queued</th><th scope="col">Finished</th><th scope="col">Error</th></tr>
                </thead>
                <tbody>
                  {data.jobs.map((j) => (
                    <tr key={j.id}>
                      <td>{JOB_LABEL[j.type] ?? j.type} <span className="muted tabular">#{j.id}</span></td>
                      <td><span className={`tag ${j.status === 'done' ? 'tag-ok' : j.status === 'failed' ? 'tag-bad' : 'tag-warn'}`}>{j.status}</span></td>
                      <td className="num tabular">{j.attempts}</td>
                      <td className="tabular">{formatDateTime(j.createdAt)}</td>
                      <td className="tabular">{formatDateTime(j.finishedAt)}</td>
                      <td className="small">{j.lastError || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
