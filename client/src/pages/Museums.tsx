import { useEffect, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { api } from '../lib/api';
import type { Museum, Page } from '../lib/types';
import { useDebounced, useUrlState } from '../lib/useUrlState';
import { MuseumTile, MuseumTileSkeleton } from '../features/museums/MuseumTile';
import { Pagination } from '../components/Pagination';
import { EmptyState, ErrorState } from '../components/States';
import { usePageTitle } from '../lib/usePageTitle';

const PAGE_SIZE = 12;

export default function Museums() {
  usePageTitle('Museums');
  const [f, setF] = useUrlState({ q: '', city: '', sort: 'name', page: '1' });
  const [text, setText] = useState(f.q);
  const q = useDebounced(text, 300);
  // push the debounced text to the URL only when the text itself changed
  useEffect(() => {
    if (q !== f.q) setF({ q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  // the URL changed from outside the box (clear filters, back button)
  useEffect(() => {
    if (f.q !== q) setText(f.q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.q]);

  const cities = useQuery({ queryKey: ['museums', 'cities'], queryFn: () => api<{ data: string[] }>('/museums/cities'), staleTime: 5 * 60_000 });
  const page = Math.max(1, Number(f.page) || 1);
  const list = useQuery({
    queryKey: ['museums', 'list', f.q, f.city, f.sort, page],
    queryFn: () => api<Page<Museum>>('/museums', { query: { q: f.q, city: f.city, sort: f.sort, page, pageSize: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <section className="banner" aria-labelledby="museums-title">
        <div className="banner__bg" aria-hidden="true">
          <img src="/images/museums/egyptian-museum-tahrir.jpg" alt="" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />
        </div>
        <div className="wrap banner__inner">
          <h1 id="museums-title">Museums</h1>
          <p>Every museum on MuseQuest, with the trails it has published. Search by name or narrow it to one city.</p>
          <form
            className="banner__search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setF({ q: text });
            }}
          >
            <label htmlFor="museum-search" className="sr-only">
              Search museums by name
            </label>
            <input id="museum-search" className="input" type="search" placeholder="Search by name" value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn">
              <Search aria-hidden="true" /> Search
            </button>
          </form>
        </div>
      </section>

      <div className="wrap page-pad">
        <div className="dir-bar">
          <div className="field">
            <label className="field__label" htmlFor="city">
              City
            </label>
            <select id="city" className="select" value={f.city} onChange={(e) => setF({ city: e.target.value })}>
              <option value="">All cities</option>
              {cities.data?.data.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="sort">
              Sort by
            </label>
            <select id="sort" className="select" value={f.sort} onChange={(e) => setF({ sort: e.target.value })}>
              <option value="name">Name, A to Z</option>
              <option value="-createdAt">Newest first</option>
            </select>
          </div>
          <p className="dir-bar__count" aria-live="polite">
            {list.data ? `${list.data.meta.total} ${list.data.meta.total === 1 ? 'museum' : 'museums'}` : ''}
          </p>
        </div>

        {list.isError ? (
          <ErrorState error={list.error} onRetry={() => list.refetch()} />
        ) : list.isPending ? (
          <div className="tile-grid">
            {Array.from({ length: 3 }, (_, i) => (
              <MuseumTileSkeleton key={i} />
            ))}
          </div>
        ) : list.data.data.length === 0 ? (
          <EmptyState
            title="No museums match"
            action={
              <button type="button" className="btn btn--quiet btn--sm" onClick={() => setF({ q: '', city: '' })}>
                Clear filters
              </button>
            }
          >
            Try a shorter name or another city.
          </EmptyState>
        ) : (
          <div className={`tile-grid ${list.isPlaceholderData ? 'is-stale' : ''}`}>
            {list.data.data.map((m) => (
              <MuseumTile key={m.id} museum={m} />
            ))}
          </div>
        )}
        {list.data ? (
          <Pagination
            page={page}
            totalPages={list.data.meta.totalPages}
            total={list.data.meta.total}
            pageSize={PAGE_SIZE}
            onPage={(p) => {
              setF({ page: String(p) });
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            label="Museum pages"
          />
        ) : null}
      </div>
    </>
  );
}
