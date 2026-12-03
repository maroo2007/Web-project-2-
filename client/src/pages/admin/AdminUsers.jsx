import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { formatDate } from '../../lib/format.js';
import { useDebounced } from '../../lib/useDebounced.js';
import { useForm } from '../../lib/useForm.js';
import { rules } from '../../lib/validators.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { Field } from '../../components/Field.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorState, InlineLoader } from '../../components/States.jsx';

const ROLE = { super_admin: 'Super admin', curator: 'Curator', visitor: 'Visitor' };
const validators = { displayName: rules.displayName, email: rules.email, password: rules.password };

function NewStaff({ onDone }) {
  const qc = useQueryClient();
  const museums = useQuery({ queryKey: ['museums', 'all-admin'], queryFn: () => api.get('/museums', { pageSize: 100, includeInactive: 'true' }) });
  const form = useForm({ displayName: '', email: '', password: '', role: 'curator', museumIds: [] }, validators);
  const [error, setError] = useState('');
  const submit = form.handleSubmit(async (v) => {
    try {
      await api.post('/users', v);
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      onDone();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  });
  return (
    <form className="panel editor" onSubmit={(e) => submit(e).catch(() => {})} noValidate aria-label="New staff account">
      <h2 className="h4">New staff account</h2>
      <div className="form-grid">
        <Field label="Display name" inputProps={form.field('displayName')} error={form.visibleError('displayName')} />
        <Field label="Email" inputProps={{ ...form.field('email'), type: 'email' }} error={form.visibleError('email')} />
        <Field label="Temporary password" help="Share it privately; they can sign in right away." inputProps={{ ...form.field('password'), type: 'password', autoComplete: 'new-password' }} error={form.visibleError('password')} />
        <Field as="select" label="Role" inputProps={form.field('role')}>
          <option value="curator">Curator</option>
          <option value="super_admin">Super admin</option>
        </Field>
      </div>
      {form.values.role === 'curator' && (
        <fieldset className="requires">
          <legend>Museums they curate</legend>
          {museums.data?.data.map((m) => (
            <label key={m.id} className="check">
              <input
                type="checkbox"
                checked={form.values.museumIds.includes(m.id)}
                onChange={(e) => form.set('museumIds', e.target.checked ? [...form.values.museumIds, m.id] : form.values.museumIds.filter((x) => x !== m.id))}
              />
              {m.name}
            </label>
          ))}
        </fieldset>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn btn-primary" type="submit">Create account</button>
        <button className="btn btn-ghost" type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

export default function AdminUsers() {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ q: '', role: '', status: '', sort: 'newest' });
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [rowError, setRowError] = useState('');
  const q = useDebounced(filters.q);
  const params = { ...filters, q, page, pageSize: 12 };
  const users = useQuery({ queryKey: ['admin', 'users', params], queryFn: () => api.get('/users', params), placeholderData: keepPreviousData });
  const update = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/users/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
    onError: (err) => setRowError(err.message),
  });
  const set = (k) => (e) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    setPage(1);
  };
  const active = ['q', 'role', 'status'].filter((k) => filters[k]).length;

  return (
    <div className="container wide">
      <header className="page-head staff-head">
        <div>
          <h1>Users</h1>
          <p className="muted">Change roles, deactivate accounts and create staff logins.</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" /> New staff account
          </button>
        </div>
      </header>
      {creating && <NewStaff onDone={() => setCreating(false)} />}

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()} aria-label="Filter users">
        <div className="field grow">
          <label htmlFor="u-q">Search</label>
          <div className="input-icon">
            <Search aria-hidden="true" />
            <input id="u-q" type="search" className="input" placeholder="Name or email" value={filters.q} onChange={set('q')} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="u-role">Role</label>
          <select id="u-role" className="input" value={filters.role} onChange={set('role')}>
            <option value="">All roles</option>
            <option value="visitor">Visitor</option>
            <option value="curator">Curator</option>
            <option value="super_admin">Super admin</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="u-status">Status</label>
          <select id="u-status" className="input" value={filters.status} onChange={set('status')}>
            <option value="">Any</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="u-sort">Sort by</label>
          <select id="u-sort" className="input" value={filters.sort} onChange={set('sort')}>
            <option value="newest">Newest</option>
            <option value="name">Name</option>
            <option value="last_login">Last sign-in</option>
          </select>
        </div>
        {active > 0 && (
          <button type="button" className="btn btn-ghost btn-sm filters-clear" onClick={() => { setFilters({ q: '', role: '', status: '', sort: filters.sort }); setPage(1); }}>
            <X aria-hidden="true" /> Clear filters
          </button>
        )}
      </form>

      {rowError && <p className="form-error" role="alert">{rowError}</p>}
      {users.isLoading && <InlineLoader label="Loading users" />}
      {users.isError && <ErrorState error={users.error} onRetry={users.refetch} />}
      {users.data?.data.length === 0 && <EmptyState title="No users match">Try a different search or role.</EmptyState>}
      {users.data?.data.length > 0 && (
        <div className="table-wrap panel" aria-busy={users.isFetching}>
          <table className="data-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Email</th>
                <th scope="col">Role</th>
                <th scope="col">Museums</th>
                <th scope="col">Joined</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {users.data.data.map((u) => (
                <tr key={u.id}>
                  <td>{u.displayName}</td>
                  <td className="small">{u.email}</td>
                  <td>
                    <label className="visually-hidden" htmlFor={`role-${u.id}`}>Role for {u.displayName}</label>
                    <select
                      id={`role-${u.id}`}
                      className="input input-sm"
                      value={u.role}
                      disabled={u.id === me.id}
                      onChange={(e) => {
                        setRowError('');
                        if (window.confirm(`Change ${u.displayName} to ${ROLE[e.target.value]}? They will be signed out everywhere.`)) update.mutate({ id: u.id, role: e.target.value });
                      }}
                    >
                      {Object.entries(ROLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td className="small">{u.museums.map((m) => m.name).join(', ') || '—'}</td>
                  <td className="tabular small">{formatDate(u.createdAt)}</td>
                  <td>
                    <button
                      type="button"
                      className={`btn btn-sm ${u.isActive ? 'btn-secondary' : 'btn-primary'}`}
                      disabled={u.id === me.id}
                      onClick={() => update.mutate({ id: u.id, isActive: !u.isActive })}
                    >
                      {u.isActive ? 'Deactivate' : 'Reactivate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination pagination={users.data?.pagination} onPage={setPage} label="users" />
    </div>
  );
}
