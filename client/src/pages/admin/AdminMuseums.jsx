import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, UserMinus } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useForm } from '../../lib/useForm.js';
import { rules } from '../../lib/validators.js';
import { Field } from '../../components/Field.jsx';
import { EmptyState, ErrorState, InlineLoader } from '../../components/States.jsx';

const validators = {
  slug: rules.slug,
  name: (v) => (String(v).trim().length < 2 ? 'Enter the museum name.' : null),
  city: (v) => (String(v).trim().length < 2 ? 'Enter the city.' : null),
  country: (v) => (String(v).trim().length < 2 ? 'Enter the country.' : null),
};

function MuseumForm({ initial, onDone }) {
  const qc = useQueryClient();
  const form = useForm(initial ?? { slug: '', name: '', city: '', country: 'Egypt', description: '', isActive: true }, validators);
  const [error, setError] = useState('');
  const submit = form.handleSubmit(async (v) => {
    try {
      const body = { slug: v.slug, name: v.name, city: v.city, country: v.country, description: v.description, isActive: v.isActive };
      if (initial?.id) await api.patch(`/museums/${initial.id}`, body);
      else await api.post('/museums', body);
      qc.invalidateQueries({ queryKey: ['museums'] });
      onDone();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  });
  return (
    <form className="panel editor" onSubmit={(e) => submit(e).catch(() => {})} noValidate aria-label={initial?.id ? 'Edit museum' : 'New museum'}>
      <h2 className="h4">{initial?.id ? `Edit ${initial.name}` : 'New museum'}</h2>
      <div className="form-grid">
        <Field label="Name" inputProps={form.field('name')} error={form.visibleError('name')} />
        <Field label="Web address" help={`musequest…/museums/${form.values.slug || 'your-museum'}`} inputProps={form.field('slug')} error={form.visibleError('slug')} />
        <Field label="City" inputProps={form.field('city')} error={form.visibleError('city')} />
        <Field label="Country" inputProps={form.field('country')} error={form.visibleError('country')} />
      </div>
      <Field as="textarea" label="Description" inputProps={form.field('description')} />
      <label className="check">
        <input type="checkbox" checked={form.values.isActive} onChange={(e) => form.set('isActive', e.target.checked)} /> Visible to visitors
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn btn-primary" type="submit">Save museum</button>
        <button className="btn btn-ghost" type="button" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function Staff({ museum }) {
  const qc = useQueryClient();
  const [pick, setPick] = useState('');
  const staff = useQuery({ queryKey: ['admin', 'staff', museum.id], queryFn: () => api.get(`/museums/${museum.id}/staff`) });
  const curators = useQuery({ queryKey: ['admin', 'curators'], queryFn: () => api.get('/users', { role: 'curator', pageSize: 100, sort: 'name' }) });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin'] });
  const add = useMutation({ mutationFn: (userId) => api.post(`/museums/${museum.id}/staff`, { userId }), onSuccess: () => { setPick(''); invalidate(); } });
  const remove = useMutation({ mutationFn: (userId) => api.del(`/museums/${museum.id}/staff/${userId}`), onSuccess: invalidate });
  const assigned = new Set(staff.data?.data.map((s) => s.id));
  const available = curators.data?.data.filter((c) => !assigned.has(c.id)) ?? [];
  return (
    <div className="staff-box">
      <h3 className="h4">Staff</h3>
      {staff.isLoading ? <InlineLoader label="Loading staff" /> : staff.data?.data.length ? (
        <ul className="staff-list">
          {staff.data.data.map((s) => (
            <li key={s.id}>
              <span>{s.displayName} <span className="muted small">{s.email}</span></span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove.mutate(s.id)}>
                <UserMinus aria-hidden="true" /> Remove
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="muted small">No curators yet.</p>}
      {available.length > 0 && (
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (pick) add.mutate(Number(pick)); }}>
          <label className="visually-hidden" htmlFor={`add-${museum.id}`}>Add a curator</label>
          <select id={`add-${museum.id}`} className="input input-sm" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Add a curator…</option>
            {available.map((c) => <option key={c.id} value={c.id}>{c.displayName}</option>)}
          </select>
          <button className="btn btn-secondary btn-sm" type="submit" disabled={!pick}>Add</button>
        </form>
      )}
    </div>
  );
}

export default function AdminMuseums() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const museums = useQuery({ queryKey: ['museums', 'all-admin'], queryFn: () => api.get('/museums', { pageSize: 100, includeInactive: 'true' }) });
  const remove = useMutation({ mutationFn: (id) => api.del(`/museums/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['museums'] }) });
  return (
    <div className="container wide">
      <header className="page-head staff-head">
        <div>
          <h1>Museums</h1>
          <p className="muted">Add museums to the platform and choose who curates each one.</p>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            <Plus aria-hidden="true" /> New museum
          </button>
        </div>
      </header>
      {editing && <MuseumForm key={editing === 'new' ? 'new' : editing.id} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      {museums.isLoading && <InlineLoader label="Loading museums" />}
      {museums.isError && <ErrorState error={museums.error} onRetry={museums.refetch} />}
      {museums.data?.data.length === 0 && <EmptyState title="No museums yet">Add the first museum to the platform.</EmptyState>}
      <ul className="museum-admin">
        {museums.data?.data.map((m) => (
          <li key={m.id} className="panel">
            <div className="ma-head">
              <div>
                <h2 className="h4">{m.name}</h2>
                <p className="muted small">
                  {m.city}, {m.country} · /{m.slug} · <span className="tabular">{m.questCount}</span> published quests · <span className="tabular">{m.artifactCount}</span> artifacts
                </p>
              </div>
              <span className={`tag ${m.isActive ? 'tag-ok' : 'tag-muted'}`}>{m.isActive ? 'Visible' : 'Hidden'}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(m)}>
                <Pencil aria-hidden="true" /> Edit
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => window.confirm(`Delete ${m.name} with all its artifacts, quests and history? This cannot be undone.`) && remove.mutate(m.id)}>
                <Trash2 aria-hidden="true" /> Delete
              </button>
            </div>
            <Staff museum={m} />
          </li>
        ))}
      </ul>
    </div>
  );
}
