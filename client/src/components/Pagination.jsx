import { ChevronLeft, ChevronRight } from 'lucide-react';

// Server-side pagination control: the parent owns `page` and refetches.
export function Pagination({ pagination, onPage, label = 'results' }) {
  if (!pagination) return null;
  const { page, totalPages, total, pageSize } = pagination;
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);
  return (
    <nav className="pagination" aria-label="Pagination">
      <span className="pagination-summary tabular" aria-live="polite">
        {total === 0 ? `No ${label}` : `${first}–${last} of ${total} ${label}`}
      </span>
      <div className="pagination-controls">
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft aria-hidden="true" /> Previous
        </button>
        <span className="tabular pagination-page">
          Page {page} of {totalPages}
        </span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPage(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          Next <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
