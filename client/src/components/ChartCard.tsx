import { useState, type ReactNode } from 'react';

interface Column<T> {
  key: keyof T & string;
  label: string;
  format?: (v: T[keyof T], row: T) => ReactNode;
  num?: boolean;
}

interface Props<T> {
  title: string;
  description?: string;
  rows: T[];
  columns: Column<T>[];
  children: ReactNode;
  emptyText?: string;
  height?: number;
}

/** Every chart has a title and a "Table" view with the same numbers (screen readers, printing). */
export function ChartCard<T extends object>({ title, description, rows, columns, children, emptyText = 'No data for this range yet.', height = 280 }: Props<T>) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return (
    <section className="panel chart-card" aria-labelledby={id}>
      <div className="panel__head">
        <div>
          <h3 id={id}>{title}</h3>
          {description ? <p>{description}</p> : null}
        </div>
        <div className="seg" role="group" aria-label={`${title} view`}>
          <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>
            Chart
          </button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>
            Table
          </button>
        </div>
      </div>
      <div className="panel__body">
        {rows.length === 0 ? (
          <p className="muted">{emptyText}</p>
        ) : view === 'chart' ? (
          <div className="chart-box" style={{ height }} aria-hidden="true">
            {children}
          </div>
        ) : (
          <div className="table-wrap" tabIndex={0} style={{ maxHeight: height + 40, overflow: 'auto' }}>
            <table className="table">
              <caption className="sr-only">{title}</caption>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} scope="col" className={c.num ? 'num' : undefined}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    {columns.map((c) => (
                      <td key={c.key} className={c.num ? 'num' : undefined}>
                        {c.format ? c.format(r[c.key], r) : String(r[c.key] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && view === 'chart' ? <p className="sr-only">Switch to the table view to read the numbers.</p> : null}
      </div>
    </section>
  );
}

export const CHART = {
  sun: '#EA7200',
  ink: '#4D4033',
  sand: '#EADCCD',
  grid: '#EFE5DB',
  soft: '#6E5E4F',
  ok: '#1E7A4A',
  bad: '#B3261E',
  tick: { fill: '#6E5E4F', fontSize: 12 },
};
