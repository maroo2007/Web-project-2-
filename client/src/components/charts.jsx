import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { shortDay } from '../lib/format.js';

// Shared chart styling: series in the world's gold and faience on the night ground.
export const SERIES = { scans: '#e3b85c', solved: '#2bb3a3', started: '#5f78b8' };
const axis = { stroke: '#9aa8c9', fontSize: 12, tickLine: false, axisLine: { stroke: '#24407a' } };
const tooltip = {
  contentStyle: { background: '#040b1e', border: '1px solid #24407a', borderRadius: 6, color: '#f6eedc' },
  labelStyle: { color: '#c4cde3', fontWeight: 700 },
  cursor: { fill: 'rgba(227,184,92,0.08)', stroke: '#24407a' },
};

export function DailyChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="g-scans" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SERIES.scans} stopOpacity={0.35} />
            <stop offset="100%" stopColor={SERIES.scans} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#132a5a" vertical={false} />
        <XAxis dataKey="day" tickFormatter={shortDay} {...axis} minTickGap={18} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip {...tooltip} labelFormatter={shortDay} />
        <Legend wrapperStyle={{ fontSize: 13, color: '#c4cde3' }} />
        <Area type="monotone" dataKey="scans" name="Scans" stroke={SERIES.scans} strokeWidth={2} fill="url(#g-scans)" />
        <Area type="monotone" dataKey="solved" name="Riddles solved" stroke={SERIES.solved} strokeWidth={2} fill="none" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ArtifactBars({ data }) {
  return (
    <ResponsiveContainer width="100%" height={Math.max(180, data.length * 34)}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="#132a5a" horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...axis} />
        <YAxis type="category" dataKey="code" width={74} {...axis} />
        <Tooltip {...tooltip} formatter={(v) => [v, 'Scans']} labelFormatter={(code) => data.find((d) => d.code === code)?.name ?? code} />
        <Bar dataKey="scans" fill={SERIES.scans} radius={[0, 3, 3, 0]} barSize={16} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function FunnelBars({ data }) {
  const rows = data.map((d) => ({ ...d, label: `${d.position}. ${d.title}` }));
  return (
    <ResponsiveContainer width="100%" height={Math.max(200, rows.length * 44)}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barGap={2}>
        <CartesianGrid stroke="#132a5a" horizontal={false} />
        <XAxis type="number" allowDecimals={false} {...axis} />
        <YAxis type="category" dataKey="label" width={150} {...axis} />
        <Tooltip {...tooltip} />
        <Legend wrapperStyle={{ fontSize: 13, color: '#c4cde3' }} />
        <Bar dataKey="started" name="Opened" fill={SERIES.started} radius={[0, 3, 3, 0]} barSize={12} />
        <Bar dataKey="solved" name="Solved" fill={SERIES.solved} radius={[0, 3, 3, 0]} barSize={12} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SignupChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <CartesianGrid stroke="#132a5a" vertical={false} />
        <XAxis dataKey="day" tickFormatter={shortDay} {...axis} minTickGap={22} />
        <YAxis allowDecimals={false} {...axis} />
        <Tooltip {...tooltip} labelFormatter={shortDay} formatter={(v) => [v, 'Sign-ups']} />
        <Bar dataKey="signups" fill={SERIES.solved} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
