import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImageUp, Pencil, Plus, Printer, QrCode, Search, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useDebounced } from '../../lib/useDebounced.js';
import { useForm } from '../../lib/useForm.js';
import { rules } from '../../lib/validators.js';
import { Field } from '../../components/Field.jsx';
import { NeedsMuseum, StaffHeader } from '../../components/StaffHeader.jsx';
import { Pagination } from '../../components/Pagination.jsx';
import { EmptyState, ErrorState, InlineLoader } from '../../components/States.jsx';

const blank = { code: '', name: '', era: '', gallery: '', description: '' };
const validators = {
  code: rules.artifactCode,
  name: (v) => (String(v).trim().length < 2 ? 'Give the artifact a name (2+ characters).' : null),
  description: (v) => (String(v).length > 1500 ? 'Keep the description under 1500 characters.' : null),
};

export function qrUrl(code) {
  return `${window.location.origin}/play/scan?code=${encodeURIComponent(code)}`;
}

function QrImage({ code, size = 180 }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    import('qrcode').then((QR) => QR.toDataURL(qrUrl(code), { width: size, margin: 1, color: { dark: '#06102a', light: '#ffffff' } })).then((d) => alive && setSrc(d));
    return () => {
      alive = false;
    };
  }, [code, size]);
  return src ? <img src={src} width={size} height={size} alt={`QR code for ${code}`} /> : <span className="qr-placeholder" style={{ width: size, height: size }} />;
}

function ArtifactForm({ museum, initial, onDone }) {
  const qc = useQueryClient();
  const form = useForm(initial ?? blank, validators);
  const [error, setError] = useState('');
  const save = useMutation({
    mutationFn: (v) => (initial?.id ? api.patch(`/artifacts/${initial.id}`, v) : api.post(`/museums/${museum.id}/artifacts`, v)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff', 'artifacts', museum.id] });
      onDone();
    },
  });
  const submit = form.handleSubmit(async (v) => {
    setError('');
    try {
      await save.mutateAsync({ ...v, code: v.code.toUpperCase() });
    } catch (err) {
      setError(err.message);
      throw err;
    }
  });
  return (
    <form className="panel editor" onSubmit={(e) => submit(e).catch(() => {})} noValidate aria-label={initial?.id ? 'Edit artifact' : 'New artifact'}>
      <h2 className="h4">{initial?.id ? `Edit ${initial.code}` : 'New artifact'}</h2>
      <div className="form-grid">
        <Field label="Code" help="Printed under the QR code." inputProps={{ ...form.field('code'), autoCapitalize: 'characters' }} error={form.visibleError('code')} />
        <Field label="Name" inputProps={form.field('name')} error={form.visibleError('name')} />
        <Field label="Era" inputProps={form.field('era')} />
        <Field label="Gallery" inputProps={form.field('gallery')} />
      </div>
      <Field as="textarea" label="Description" help={`${form.values.description.length}/1500`} inputProps={form.field('description')} error={form.visibleError('description')} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save artifact'}</button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function ImageUpload({ artifact, museumId }) {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const upload = useMutation({
    mutationFn: (file) => {
      const body = new FormData();
      body.append('image', file);
      return api.post(`/artifacts/${artifact.id}/image`, body);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['staff', 'artifacts', museumId] }),
    onError: (err) => setError(err.message),
  });
  return (
    <div className="upload">
      <label className="btn btn-secondary btn-sm">
        <ImageUp aria-hidden="true" /> {upload.isPending ? 'Uploading…' : artifact.imageUrl ? 'Replace photo' : 'Upload photo'}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="visually-hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            setError('');
            if (!f) return;
            if (f.size > 4 * 1024 * 1024) return setError('Images must be 4 MB or smaller.');
            upload.mutate(f);
            e.target.value = '';
          }}
        />
      </label>
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}

function ArtifactList({ museum }) {
  const qc = useQueryClient();
  const [filters, setFilters] = useState({ q: '', gallery: '', era: '', sort: 'code' });
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null); // null | 'new' | artifact
  const [qrFor, setQrFor] = useState(null);
  const q = useDebounced(filters.q);
  const params = { ...filters, q, page, pageSize: 10 };
  const query = useQuery({
    queryKey: ['staff', 'artifacts', museum.id, params],
    queryFn: () => api.get(`/museums/${museum.id}/artifacts`, params),
    placeholderData: keepPreviousData,
  });
  const remove = useMutation({ mutationFn: (id) => api.del(`/artifacts/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['staff', 'artifacts', museum.id] }) });
  const set = (k) => (e) => {
    setFilters((f) => ({ ...f, [k]: e.target.value }));
    setPage(1);
  };

  return (
    <>
      <div className="toolbar">
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
          <Plus aria-hidden="true" /> Add artifact
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => window.print()}>
          <Printer aria-hidden="true" /> Print QR sheet
        </button>
      </div>
      {editing && <ArtifactForm key={editing === 'new' ? 'new' : editing.id} museum={museum} initial={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()} aria-label="Filter artifacts">
        <div className="field grow">
          <label htmlFor="ar-q">Search</label>
          <div className="input-icon">
            <Search aria-hidden="true" />
            <input id="ar-q" type="search" className="input" placeholder="Name or code" value={filters.q} onChange={set('q')} />
          </div>
        </div>
        <div className="field">
          <label htmlFor="ar-g">Gallery</label>
          <select id="ar-g" className="input" value={filters.gallery} onChange={set('gallery')}>
            <option value="">All galleries</option>
            {query.data?.facets.galleries.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ar-e">Era</label>
          <select id="ar-e" className="input" value={filters.era} onChange={set('era')}>
            <option value="">All eras</option>
            {query.data?.facets.eras.map((g) => <option key={g}>{g}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="ar-s">Sort by</label>
          <select id="ar-s" className="input" value={filters.sort} onChange={set('sort')}>
            <option value="code">Code</option>
            <option value="name">Name</option>
            <option value="scans">Most scanned</option>
          </select>
        </div>
      </form>

      {query.isLoading && <InlineLoader label="Loading artifacts" />}
      {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}
      {query.data?.data.length === 0 && <EmptyState title="No artifacts match">Add your first artifact, or clear the filters.</EmptyState>}
      {query.data?.data.length > 0 && (
        <ul className="artifact-list" aria-busy={query.isFetching}>
          {query.data.data.map((a) => (
            <li key={a.id} className="panel">
              <div className="artifact-thumb">{a.imageUrl ? <img src={a.imageUrl} alt="" /> : <QrImage code={a.code} size={88} />}</div>
              <div className="artifact-info">
                <span className="code tabular">{a.code}</span>
                <h3>{a.name}</h3>
                <p className="muted small">{[a.era, a.gallery].filter(Boolean).join(' · ') || 'No era or gallery yet'} · <span className="tabular">{a.scans}</span> scans</p>
              </div>
              <div className="artifact-actions">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQrFor(qrFor === a.code ? null : a.code)} aria-expanded={qrFor === a.code}>
                  <QrCode aria-hidden="true" /> QR
                </button>
                <ImageUpload artifact={a} museumId={museum.id} />
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(a)}>
                  <Pencil aria-hidden="true" /> Edit
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    if (window.confirm(`Delete ${a.name}? Its riddles and scan history go with it. This cannot be undone.`)) remove.mutate(a.id);
                  }}
                >
                  <Trash2 aria-hidden="true" /> Delete
                </button>
              </div>
              {qrFor === a.code && (
                <div className="qr-panel">
                  <QrImage code={a.code} />
                  <p className="small muted">Opens {qrUrl(a.code)}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination pagination={query.data?.pagination} onPage={setPage} label="artifacts" />

      {/* Printable sheet: one labelled QR per artifact on this page */}
      <div className="print-sheet" aria-hidden="true">
        {query.data?.data.map((a) => (
          <figure key={a.id}>
            <QrImage code={a.code} size={220} />
            <figcaption>
              <strong>{a.code}</strong>
              <span>{a.name}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </>
  );
}

export default function Artifacts() {
  return (
    <div className="container wide">
      <StaffHeader title="Artifacts" />
      <NeedsMuseum>{(museum) => <ArtifactList key={museum.id} museum={museum} />}</NeedsMuseum>
    </div>
  );
}
