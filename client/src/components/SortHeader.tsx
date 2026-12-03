import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

/** A column header that toggles `field` / `-field` in the sort parameter. */
export function SortHeader({ field, label, sort, onSort, num }: { field: string; label: string; sort: string; onSort: (s: string) => void; num?: boolean }) {
  const active = sort === field || sort === `-${field}`;
  const desc = sort === `-${field}`;
  return (
    <th scope="col" className={num ? 'num' : undefined} aria-sort={active ? (desc ? 'descending' : 'ascending') : 'none'}>
      <button type="button" className="sort-btn" aria-pressed={active} onClick={() => onSort(active && !desc ? `-${field}` : field)}>
        {label}
        {active ? desc ? <ArrowDown aria-hidden="true" /> : <ArrowUp aria-hidden="true" /> : <ArrowUpDown aria-hidden="true" />}
      </button>
    </th>
  );
}
