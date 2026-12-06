import { useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AnimatePresence, motion } from 'framer-motion';
import { Radio } from 'lucide-react';
import { api } from '../../lib/api';
import type { FeedItem, Overview as OverviewData, Page, QuestRow } from '../../lib/types';
import { daysAgo, EVENT_LABEL, fmtDay, fmtNum, fmtPct, timeAgo } from '../../lib/format';
import { useLive } from '../../lib/socket';
import { useUrlState } from '../../lib/useUrlState';
import { ChartCard, CHART } from '../../components/ChartCard';
import { ErrorState, LoadingBlock } from '../../components/States';
import { usePageTitle } from '../../lib/usePageTitle';

export function StatCards({ cards }: { cards: OverviewData['cards'] }) {
  const items = [
    { label: 'Riddle opens', value: fmtNum(cards.riddleOpens) },
    { label: 'Correct answers', value: fmtNum(cards.correctAnswers) },
    { label: 'Active visitors', value: fmtNum(cards.activeVisitors) },
    { label: 'Trails completed', value: fmtNum(cards.trailsCompleted) },
    { label: 'Completion rate', value: fmtPct(cards.completionRate), note: 'of trails started in range' },
  ];
  return (
    <dl className="stats">
      {items.map((s) => (
        <div key={s.label} className="stat">
          <dt className="stat__label">{s.label}</dt>
          <dd className="stat__value" style={{ margin: 0 }}>
            {s.value}
          </dd>
          {s.note ? <dd className="stat__note" style={{ margin: 0 }}>{s.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

/** The same charts render on the dashboard and inside a ready report. */
export function OverviewCharts({ data }: { data: OverviewData }) {
  const funnel = [
    { stage: 'Started', visitors: data.funnel.started },
    { stage: 'Halfway', visitors: data.funnel.halfway },
    { stage: 'Completed', visitors: data.funnel.completed },
  ];
  const stuck = data.stuckSteps.map((s) => ({
    ...s,
    label: `${s.position}. ${s.artifactName}`,
    hintPct: Math.round(s.hintRate * 100),
  }));
  return (
    <div className="dash-grid">
      <div className="dash-grid__wide">
        <ChartCard
          title="Riddle opens and solved steps per day"
          rows={data.opensAndSolvesPerDay}
          columns={[
            { key: 'date', label: 'Day', format: (v) => fmtDay(String(v)) },
            { key: 'opens', label: 'Riddle opens', num: true },
            { key: 'solves', label: 'Solved steps', num: true },
          ]}
        >
          <ResponsiveContainer>
            <LineChart data={data.opensAndSolvesPerDay} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="date" tickFormatter={fmtDay} tick={CHART.tick} tickLine={false} axisLine={{ stroke: CHART.sand }} minTickGap={24} />
              <YAxis tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip labelFormatter={(v) => fmtDay(String(v))} contentStyle={{ borderRadius: 0, borderColor: CHART.sand }} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Line type="monotone" dataKey="opens" name="Riddle opens" stroke={CHART.ink} strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="solves" name="Solved steps" stroke={CHART.sun} strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
      <ChartCard
        title="Most opened riddles"
        description="The 10 artifacts visitors opened most."
        rows={data.topArtifacts}
        columns={[
          { key: 'name', label: 'Artifact' },
          { key: 'opens', label: 'Opens', num: true },
        ]}
        height={320}
      >
        <ResponsiveContainer>
          <BarChart data={data.topArtifacts} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
            <CartesianGrid stroke={CHART.grid} horizontal={false} />
            <XAxis type="number" tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={130} tick={CHART.tick} tickLine={false} axisLine={false} />
            <Tooltip cursor={{ fill: '#FCF5F3' }} contentStyle={{ borderRadius: 0, borderColor: CHART.sand }} />
            <Bar dataKey="opens" name="Opens" fill={CHART.sun} barSize={14} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <ChartCard
        title="Completion funnel"
        description="Visitors who started a trail, reached its halfway step, and finished it."
        rows={funnel}
        columns={[
          { key: 'stage', label: 'Stage' },
          { key: 'visitors', label: 'Visitors', num: true },
        ]}
        height={320}
      >
        <ResponsiveContainer>
          <BarChart data={funnel} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid stroke={CHART.grid} vertical={false} />
            <XAxis dataKey="stage" tick={CHART.tick} tickLine={false} axisLine={{ stroke: CHART.sand }} />
            <YAxis tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip cursor={{ fill: '#FCF5F3' }} contentStyle={{ borderRadius: 0, borderColor: CHART.sand }} />
            <Bar dataKey="visitors" name="Visitors" fill={CHART.ink} barSize={56} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
      <div className="dash-grid__wide">
        <ChartCard
          title="Where visitors get stuck"
          description="Steps with the most wrong answers, with how often the hint was used and how many people opened the step but never solved it."
          rows={stuck}
          columns={[
            { key: 'label', label: 'Step' },
            { key: 'questTitle', label: 'Trail' },
            { key: 'wrong', label: 'Wrong answers', num: true },
            { key: 'hintPct', label: 'Hint rate', num: true, format: (v) => `${v}%` },
            { key: 'dropOff', label: 'Gave up', num: true },
          ]}
          height={320}
        >
          <ResponsiveContainer>
            <BarChart data={stuck} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid stroke={CHART.grid} vertical={false} />
              <XAxis dataKey="label" tick={{ ...CHART.tick, fontSize: 11 }} tickLine={false} axisLine={{ stroke: CHART.sand }} interval={0} angle={-18} textAnchor="end" height={64} />
              <YAxis tick={CHART.tick} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip cursor={{ fill: '#FCF5F3' }} contentStyle={{ borderRadius: 0, borderColor: CHART.sand }} />
              <Legend wrapperStyle={{ fontSize: 13 }} />
              <Bar dataKey="wrong" name="Wrong answers" fill={CHART.sun} />
              <Bar dataKey="dropOff" name="Gave up" fill={CHART.ink} />
              <Bar dataKey="hintPct" name="Hint rate %" fill={CHART.sand} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
}

function LiveFeed({ museumId }: { museumId: string }) {
  const qc = useQueryClient();
  const key = ['staff', museumId, 'feed'];
  const q = useQuery({ queryKey: key, queryFn: () => api<{ data: FeedItem[] }>(`/staff/museums/${museumId}/activity-feed`, { query: { limit: 20 } }) });
  const [fresh, setFresh] = useState<string | null>(null);
  useLive([`museum:${museumId}:staff`], {
    'activity:new': (p: { museumId: string; item: FeedItem }) => {
      if (p.museumId !== museumId) return;
      qc.setQueryData<{ data: FeedItem[] }>(key, (old) => ({
        data: [p.item, ...(old?.data ?? []).filter((x) => x.id !== p.item.id)].slice(0, 20),
      }));
      setFresh(p.item.id);
    },
  });
  return (
    <section className="panel feed" aria-labelledby="feed-title">
      <div className="panel__head">
        <h3 id="feed-title">Live activity</h3>
        <span className="live-dot">
          <Radio aria-hidden="true" /> Live
        </span>
      </div>
      {q.isError ? (
        <div className="panel__body">
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </div>
      ) : q.isPending ? (
        <div className="panel__body">
          <LoadingBlock lines={6} />
        </div>
      ) : q.data.data.length === 0 ? (
        <p className="panel__body muted">No activity yet. Events appear here as visitors play.</p>
      ) : (
        <ol className="feed__list" aria-live="polite" aria-label="Latest visitor activity" tabIndex={0}>
          <AnimatePresence initial={false}>
            {q.data.data.map((e) => (
              <motion.li
                key={e.id}
                layout
                initial={{ opacity: 0, backgroundColor: '#fdebd9' }}
                animate={{ opacity: 1, backgroundColor: e.id === fresh ? ['#fdebd9', '#ffffff'] : '#ffffff' }}
                transition={{ duration: 1.4 }}
                className={`feed__item feed__item--${e.type.toLowerCase()}`}
              >
                <span className="feed__mark" aria-hidden="true" />
                <span className="feed__text">
                  <strong>{e.visitorName}</strong> {EVENT_LABEL[e.type] ?? e.type}
                  {e.artifactName ? <> · {e.artifactName}</> : null}
                  {e.type === 'QUEST_COMPLETED' && e.questTitle ? <> · {e.questTitle}</> : null}
                </span>
                <time dateTime={e.createdAt}>{timeAgo(e.createdAt)}</time>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      )}
    </section>
  );
}

export default function Overview() {
  usePageTitle('Overview');
  const { museumId = '' } = useParams();
  const [f, setF] = useUrlState({ range: '30', from: '', to: '', questId: '' });
  const from = f.range === 'custom' ? f.from || daysAgo(30) : daysAgo(Number(f.range) - 1);
  const to = f.range === 'custom' ? f.to || daysAgo(0) : daysAgo(0);
  const quests = useQuery({
    queryKey: ['staff', museumId, 'quests', 'all'],
    queryFn: () => api<Page<QuestRow>>(`/staff/museums/${museumId}/quests`, { query: { pageSize: 50 } }),
  });
  const q = useQuery({
    queryKey: ['staff', museumId, 'overview', from, to, f.questId],
    queryFn: () => api<OverviewData>(`/staff/museums/${museumId}/overview`, { query: { from, to, questId: f.questId } }),
    placeholderData: keepPreviousData,
  });
  const badRange = f.range === 'custom' && from > to;

  return (
    <>
      <div className="page-headline">
        <div>
          <h1>Overview</h1>
          <p>What visitors opened, solved and struggled with in this museum.</p>
        </div>
      </div>
      <div className="filters" role="group" aria-label="Dashboard filters">
        <div className="field">
          <label className="field__label" htmlFor="range">
            Date range
          </label>
          <select id="range" className="select" value={f.range} onChange={(e) => setF({ range: e.target.value })}>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="custom">Custom dates</option>
          </select>
        </div>
        {f.range === 'custom' ? (
          <>
            <div className="field">
              <label className="field__label" htmlFor="from">
                From
              </label>
              <input id="from" type="date" className="input" value={from} max={to} onChange={(e) => setF({ from: e.target.value, range: 'custom' })} />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="to">
                To
              </label>
              <input
                id="to"
                type="date"
                className="input"
                value={to}
                min={from}
                aria-invalid={badRange || undefined}
                onChange={(e) => setF({ to: e.target.value, range: 'custom' })}
              />
            </div>
          </>
        ) : null}
        <div className="field">
          <label className="field__label" htmlFor="quest">
            Trail
          </label>
          <select id="quest" className="select" value={f.questId} onChange={(e) => setF({ questId: e.target.value })}>
            <option value="">All trails</option>
            {quests.data?.data.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      {badRange ? (
        <p className="field__error" role="alert" style={{ marginBottom: 'var(--s-4)' }}>
          The start date must be on or before the end date.
        </p>
      ) : null}

      <div className="dash-layout">
        <div className={`dash-main ${q.isPlaceholderData ? 'is-stale' : ''}`}>
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : !q.data ? (
            <LoadingBlock lines={10} label="Loading dashboard" />
          ) : (
            <>
              <StatCards cards={q.data.cards} />
              <OverviewCharts data={q.data} />
            </>
          )}
        </div>
        <LiveFeed museumId={museumId} />
      </div>
    </>
  );
}
