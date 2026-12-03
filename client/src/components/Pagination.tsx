import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  page: number;
  totalPages: number;
  total?: number;
  pageSize?: number;
  onPage: (page: number) => void;
  label?: string;
}

/** Page numbers with gaps: 1 … 4 5 6 … 12 */
export function pageList(page: number, totalPages: number): (number | 'gap')[] {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
  const out: (number | 'gap')[] = [1];
  const from = Math.max(2, page - 1);
  const to = Math.min(totalPages - 1, page + 1);
  if (from > 2) out.push('gap');
  for (let p = from; p <= to; p++) out.push(p);
  if (to < totalPages - 1) out.push('gap');
  out.push(totalPages);
  return out;
}

export function Pagination({ page, totalPages, total, pageSize, onPage, label = 'Pages' }: Props) {
  if (totalPages <= 1 && !total) return null;
  const first = total ? (page - 1) * (pageSize ?? 0) + 1 : 0;
  const last = total ? Math.min(total, page * (pageSize ?? 0)) : 0;
  return (
    <nav className="pagination" aria-label={label}>
      {total != null && pageSize ? (
        <p className="pagination__info">
          {total === 0 ? 'No results' : `Showing ${first}–${last} of ${total}`}
        </p>
      ) : (
        <span />
      )}
      {totalPages > 1 ? (
        <ul className="pagination__pages">
          <li>
            <button type="button" className="page-btn" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
              <ChevronLeft aria-hidden="true" />
            </button>
          </li>
          {pageList(page, totalPages).map((p, i) =>
            p === 'gap' ? (
              <li key={`g${i}`} aria-hidden="true" className="page-btn" style={{ border: 0, background: 'none' }}>
                …
              </li>
            ) : (
              <li key={p}>
                <button
                  type="button"
                  className="page-btn"
                  aria-current={p === page ? 'page' : undefined}
                  aria-label={`Page ${p}`}
                  onClick={() => onPage(p)}
                >
                  {p}
                </button>
              </li>
            ),
          )}
          <li>
            <button type="button" className="page-btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)} aria-label="Next page">
              <ChevronRight aria-hidden="true" />
            </button>
          </li>
        </ul>
      ) : null}
    </nav>
  );
}
