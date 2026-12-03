import { useState } from 'react';
import { Link } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { MapPin, Search } from 'lucide-react';
import { api } from '../lib/api.js';
import { useDebounced } from '../lib/useDebounced.js';
import { Pagination } from '../components/Pagination.jsx';
import { EmptyState, ErrorState, InlineLoader } from '../components/States.jsx';

// Public museum directory with server-side search, filters and pagination.
export default function Museums() {
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounced(q, 300);
  const query = useQuery({
    queryKey: ['museums', 'directory', search, city, page],
    queryFn: () => api.get('/museums', { q: search, city, page, pageSize: 9 }),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="container">
      <header className="page-head">
        <h1>Museums</h1>
        <p className="muted">Pick a museum to see its quests. These are demo museums with real history in their riddles.</p>
      </header>
      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <div className="field grow">
          <label htmlFor="m-q">Search</label>
          <div className="input-icon">
            <Search aria-hidden="true" />
            <input id="m-q" className="input" type="search" placeholder="Museum or city" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="m-city">City</label>
          <select id="m-city" className="input" value={city} onChange={(e) => { setCity(e.target.value); setPage(1); }}>
            <option value="">All cities</option>
            <option>Giza</option>
            <option>Alexandria</option>
            <option>Aswan</option>
          </select>
        </div>
      </form>

      {query.isLoading && <InlineLoader label="Loading museums" />}
      {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}
      {query.data && query.data.data.length === 0 && (
        <EmptyState title="No museums match">Try a different name or clear the city filter.</EmptyState>
      )}
      {query.data && query.data.data.length > 0 && (
        <ul className="museum-list" aria-busy={query.isFetching}>
          {query.data.data.map((m) => (
            <li key={m.id}>
              <Link to={`/museums/${m.slug}`}>
                <h2>{m.name}</h2>
                <span className="meta">
                  <MapPin aria-hidden="true" /> {m.city}, {m.country}
                </span>
                <p>{m.description}</p>
                <span className="meta tabular">
                  {m.questCount} {m.questCount === 1 ? 'quest' : 'quests'} · {m.artifactCount} artifacts
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pagination pagination={query.data?.pagination} onPage={setPage} label="museums" />
    </div>
  );
}
