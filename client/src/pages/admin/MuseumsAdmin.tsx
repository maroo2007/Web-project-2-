import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { museumSchema, slugify, type MuseumInput } from '@musequest/shared';
import type { z } from 'zod';
import { Plus, Upload } from 'lucide-react';
import { api, ApiError, errorMessage } from '../../lib/api';
import type { AdminMuseum, AdminUser, Page } from '../../lib/types';
import { img } from '../../lib/format';
import { useDebounced, useUrlState } from '../../lib/useUrlState';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { TextAreaField, TextField } from '../../components/Field';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/States';
import { toast } from '../../stores/uiStore';
import { usePageTitle } from '../../lib/usePageTitle';

function MuseumForm({ museum, onDone }: { museum?: AdminMuseum; onDone: () => void }) {
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(!!museum);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting, isValid, isDirty },
  } = useForm<z.input<typeof museumSchema>, unknown, MuseumInput>({
    resolver: zodResolver(museumSchema),
    mode: 'onChange',
    defaultValues: museum
      ? { name: museum.name, slug: museum.slug, city: museum.city, description: museum.description, isActive: museum.isActive }
      : { isActive: true },
  });
  const name = watch('name');
  useEffect(() => {
    if (!slugTouched && name) setValue('slug', slugify(name), { shouldValidate: true, shouldDirty: true });
  }, [name, slugTouched, setValue]);
  const slugReg = register('slug');

  const submit = handleSubmit(async (v) => {
    setErr(null);
    try {
      if (museum) await api(`/admin/museums/${museum.id}`, { method: 'PATCH', body: v });
      else await api('/admin/museums', { method: 'POST', body: v });
      qc.invalidateQueries({ queryKey: ['admin', 'museums'] });
      qc.invalidateQueries({ queryKey: ['museums'] });
      toast({ title: museum ? 'Museum saved' : 'Museum added', tone: 'ok' });
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setError('slug', { message: 'Another museum already uses this slug.' });
      else setErr(errorMessage(e));
    }
  });
  return (
    <form className="form-grid" onSubmit={submit} noValidate>
      {err ? <div className="notice notice--bad" role="alert">{err}</div> : null}
      <div className="form-row">
        <TextField label="Name" required registration={register('name')} error={errors.name?.message} />
        <TextField label="City" required registration={register('city')} error={errors.city?.message} />
      </div>
      <TextField
        label="Slug"
        required
        hint={`Used in the link: /museums/${watch('slug') || 'your-museum'}`}
        registration={{ ...slugReg, onChange: (e) => (setSlugTouched(true), slugReg.onChange(e)) }}
        error={errors.slug?.message}
      />
      <TextAreaField label="Description" required rows={4} registration={register('description')} error={errors.description?.message} />
      <label className="check">
        <input type="checkbox" {...register('isActive')} /> Active (listed publicly)
      </label>
      <div className="form-actions">
        <button type="submit" className="btn" disabled={isSubmitting || !isValid || (!!museum && !isDirty)}>
          {isSubmitting ? 'Saving…' : museum ? 'Save museum' : 'Add museum'}
        </button>
      </div>
    </form>
  );
}

function CoverAndCurators({ museum }: { museum: AdminMuseum }) {
  const qc = useQueryClient();
  const curators = useQuery({
    queryKey: ['admin', 'users', 'curators'],
    queryFn: () => api<Page<AdminUser>>('/admin/users', { query: { role: 'CURATOR', status: 'active', pageSize: 50 } }),
  });
  const [picked, setPicked] = useState<string[]>(museum.curators.map((c) => c.id));
  useEffect(() => setPicked(museum.curators.map((c) => c.id)), [museum.curators]);
  const saveCurators = useMutation({
    mutationFn: () => api(`/admin/museums/${museum.id}/curators`, { method: 'PUT', body: { userIds: picked } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'museums'] });
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast({ title: 'Curators updated', tone: 'ok' });
    },
    onError: (e) => toast({ title: 'Could not update curators', message: errorMessage(e), tone: 'bad' }),
  });
  const cover = useMutation({
    mutationFn: (f: File) => {
      const fd = new FormData();
      fd.append('file', f);
      return api(`/admin/museums/${museum.id}/cover`, { method: 'POST', body: fd });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'museums'] });
      qc.invalidateQueries({ queryKey: ['museums'] });
      toast({ title: 'Cover photo uploaded', tone: 'ok' });
    },
    onError: (e) => toast({ title: 'Upload failed', message: errorMessage(e), tone: 'bad' }),
  });
  const changed = picked.slice().sort().join() !== museum.curators.map((c) => c.id).sort().join();
  return (
    <div className="qb__two" style={{ marginTop: 'var(--s-6)' }}>
      <section aria-labelledby="cover-h">
        <h3 id="cover-h" style={{ marginBottom: 'var(--s-3)' }}>
          Cover photo
        </h3>
        <div className="cover-prev">{museum.coverUrl ? <img src={img(museum.coverUrl, 600)} alt="" /> : <span className="muted">No cover yet</span>}</div>
        <label className="btn btn--quiet btn--sm" style={{ marginTop: 'var(--s-3)' }}>
          <Upload aria-hidden="true" /> {cover.isPending ? 'Uploading…' : 'Upload cover'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 5 * 1024 * 1024) return toast({ title: 'That image is larger than 5 MB', tone: 'bad' });
              cover.mutate(f);
              e.target.value = '';
            }}
          />
        </label>
      </section>
      <fieldset className="checks">
        <legend className="field__label">Curators who run this museum</legend>
        {curators.isPending ? <LoadingBlock lines={3} /> : null}
        {curators.data?.data.length === 0 ? <p className="muted">No curator accounts yet. Create one on the Users page.</p> : null}
        {curators.data?.data.map((u) => (
          <label key={u.id} className="check">
            <input
              type="checkbox"
              checked={picked.includes(u.id)}
              onChange={(e) => setPicked((p) => (e.target.checked ? [...p, u.id] : p.filter((x) => x !== u.id)))}
            />
            {u.displayName} <span className="muted">({u.email})</span>
          </label>
        ))}
        <div>
          <button type="button" className="btn btn--sm" disabled={!changed || saveCurators.isPending} onClick={() => saveCurators.mutate()}>
            {saveCurators.isPending ? 'Saving…' : 'Save curators'}
          </button>
        </div>
      </fieldset>
    </div>
  );
}

export default function MuseumsAdmin() {
  usePageTitle('Museums management');
  const [f, setF] = useUrlState({ q: '', city: '', page: '1', edit: '' });
  const [text, setText] = useState(f.q);
  const q = useDebounced(text);
  useEffect(() => {
    if (q !== f.q) setF({ q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const [creating, setCreating] = useState(false);
  const page = Math.max(1, Number(f.page) || 1);
  const cities = useQuery({ queryKey: ['museums', 'cities'], queryFn: () => api<{ data: string[] }>('/museums/cities') });
  const list = useQuery({
    queryKey: ['admin', 'museums', f.q, f.city, page],
    queryFn: () => api<Page<AdminMuseum>>('/admin/museums', { query: { q: f.q, city: f.city, page, pageSize: 12 } }),
    placeholderData: keepPreviousData,
  });
  const onPage = list.data?.data.find((m) => m.id === f.edit);
  // an edit link can point at a museum that isn't on this page (a shared link, or after filtering)
  const single = useQuery({
    queryKey: ['admin', 'museum', f.edit],
    queryFn: () => api<{ museum: AdminMuseum }>(`/admin/museums/${f.edit}`),
    enabled: !!f.edit && !!list.data && !onPage,
  });
  const editing = onPage ?? single.data?.museum;

  return (
    <>
      <div className="page-headline">
        <div>
          <h1>Museums</h1>
          <p>Add museums, edit their details and cover photo, and choose who curates each one. Inactive museums are hidden from visitors.</p>
        </div>
        <button type="button" className="btn" onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" /> Add museum
        </button>
      </div>
      <div className="filters" role="search" aria-label="Filter museums">
        <div className="field">
          <label className="field__label" htmlFor="mq">
            Name
          </label>
          <input id="mq" type="search" className="input" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="mcity">
            City
          </label>
          <select id="mcity" className="select" value={f.city} onChange={(e) => setF({ city: e.target.value })}>
            <option value="">All cities</option>
            {cities.data?.data.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <LoadingBlock lines={8} />
      ) : list.data.data.length === 0 ? (
        <EmptyState title="No museums match">Clear the filters or add a museum.</EmptyState>
      ) : (
        <div tabIndex={0} className={`table-wrap ${list.isPlaceholderData ? 'is-stale' : ''}`}>
          <table className="table">
            <caption className="sr-only">Museums</caption>
            <thead>
              <tr>
                <th scope="col">Museum</th>
                <th scope="col">City</th>
                <th scope="col">Curators</th>
                <th scope="col" className="num">Trails</th>
                <th scope="col">Status</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.data.data.map((m) => (
                <tr key={m.id}>
                  <td>
                    <span className="table-title">
                      <span className="thumb">{m.coverUrl ? <img src={img(m.coverUrl, 120)} alt="" /> : null}</span>
                      <span>
                        <strong>{m.name}</strong>
                        <span className="muted" style={{ display: 'block', fontSize: '0.85rem' }}>
                          /{m.slug}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td>{m.city}</td>
                  <td>{m.curators.length ? m.curators.map((c) => c.displayName).join(', ') : <span className="muted">None</span>}</td>
                  <td className="num">{m.questCount}</td>
                  <td>{m.isActive ? <span className="tag tag--ok">Active</span> : <span className="tag tag--muted">Inactive</span>}</td>
                  <td>
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setF({ edit: m.id, page: f.page })}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data ? <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={12} onPage={(p) => setF({ page: String(p) })} label="Museum pages" /> : null}

      <Modal open={creating} title="Add a museum" onClose={() => setCreating(false)} wide>
        <MuseumForm onDone={() => setCreating(false)} />
      </Modal>
      <Modal open={!!f.edit} title={editing ? `Edit ${editing.name}` : 'Edit museum'} onClose={() => setF({ edit: '', page: f.page })} wide>
        {single.isError ? (
          <ErrorState error={single.error} onRetry={() => single.refetch()} />
        ) : editing ? (
          <>
            <MuseumForm museum={editing} onDone={() => undefined} />
            <CoverAndCurators museum={editing} />
          </>
        ) : (
          <LoadingBlock lines={4} />
        )}
      </Modal>
    </>
  );
}
