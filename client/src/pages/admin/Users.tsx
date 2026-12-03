import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createStaffSchema, type CreateStaffInput, type Role } from '@musequest/shared';
import { UserPlus } from 'lucide-react';
import { api, ApiError, errorMessage } from '../../lib/api';
import type { AdminMuseum, AdminUser, Page } from '../../lib/types';
import { fmtDate, ROLE_LABEL } from '../../lib/format';
import { useDebounced, useUrlState } from '../../lib/useUrlState';
import { useAuthStore } from '../../stores/authStore';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { SortHeader } from '../../components/SortHeader';
import { SelectField, TextField } from '../../components/Field';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/States';
import { toast } from '../../stores/uiStore';
import { usePageTitle } from '../../lib/usePageTitle';

const PAGE_SIZE = 20;

function CreateStaff({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const museums = useQuery({ queryKey: ['admin', 'museums', 'all'], queryFn: () => api<Page<AdminMuseum>>('/admin/museums', { query: { pageSize: 50 } }) });
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting, isValid },
  } = useForm<CreateStaffInput>({ resolver: zodResolver(createStaffSchema), mode: 'onChange', defaultValues: { role: 'CURATOR', museumIds: [] } });
  const role = watch('role');
  const submit = handleSubmit(async (v) => {
    setErr(null);
    try {
      await api('/admin/users', { method: 'POST', body: { ...v, museumIds: v.role === 'CURATOR' ? v.museumIds : [] } });
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast({ title: 'Staff account created', message: `${v.displayName} can sign in now with the temporary password.`, tone: 'ok' });
      onDone();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setError('email', { message: 'An account with this email already exists.' });
      else setErr(errorMessage(e));
    }
  });
  return (
    <form className="form-grid" onSubmit={submit} noValidate>
      {err ? <div className="notice notice--bad" role="alert">{err}</div> : null}
      <div className="form-row">
        <TextField label="Display name" required registration={register('displayName')} error={errors.displayName?.message} />
        <TextField label="Email" type="email" required registration={register('email')} error={errors.email?.message} />
      </div>
      <div className="form-row">
        <TextField label="Temporary password" type="text" autoComplete="off" required hint="At least 10 characters with a letter and a number. Share it privately." registration={register('password')} error={errors.password?.message} />
        <SelectField
          label="Role"
          required
          registration={register('role')}
          options={[
            { value: 'CURATOR', label: 'Curator' },
            { value: 'SUPER_ADMIN', label: 'Super admin' },
          ]}
        />
      </div>
      {role === 'CURATOR' ? (
        <fieldset className="checks">
          <legend className="field__label">Museums this curator runs</legend>
          {museums.isPending ? <LoadingBlock lines={2} /> : null}
          {museums.data?.data.map((m) => (
            <label key={m.id} className="check">
              <input type="checkbox" value={m.id} {...register('museumIds')} /> {m.name}
            </label>
          ))}
        </fieldset>
      ) : null}
      <div className="form-actions">
        <button type="submit" className="btn" disabled={isSubmitting || !isValid}>
          {isSubmitting ? 'Creating…' : 'Create account'}
        </button>
      </div>
    </form>
  );
}

type Pending = { user: AdminUser; kind: 'role'; role: Role } | { user: AdminUser; kind: 'status'; active: boolean } | null;

export default function Users() {
  usePageTitle('Users');
  const me = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [f, setF] = useUrlState({ q: '', role: '', status: '', sort: '-createdAt', page: '1' });
  const [text, setText] = useState(f.q);
  const q = useDebounced(text);
  useEffect(() => {
    if (q !== f.q) setF({ q });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState<Pending>(null);
  const page = Math.max(1, Number(f.page) || 1);
  const list = useQuery({
    queryKey: ['admin', 'users', f.q, f.role, f.status, f.sort, page],
    queryFn: () => api<Page<AdminUser>>('/admin/users', { query: { q: f.q, role: f.role, status: f.status, sort: f.sort, page, pageSize: PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
  const apply = useMutation({
    mutationFn: (p: NonNullable<Pending>) =>
      p.kind === 'role'
        ? api(`/admin/users/${p.user.id}/role`, { method: 'PATCH', body: { role: p.role } })
        : api(`/admin/users/${p.user.id}/status`, { method: 'PATCH', body: { isActive: p.active } }),
    onSuccess: (_, p) => {
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
      toast({
        title: p.kind === 'role' ? `${p.user.displayName} is now ${ROLE_LABEL[p.role].toLowerCase()}` : p.active ? `${p.user.displayName} reactivated` : `${p.user.displayName} deactivated`,
        message: 'Their open sessions were signed out.',
        tone: 'ok',
      });
      setPending(null);
    },
    onError: (e) => toast({ title: 'Change failed', message: errorMessage(e), tone: 'bad' }),
  });
  const sortProps = { sort: f.sort, onSort: (s: string) => setF({ sort: s }) };

  return (
    <>
      <div className="page-headline">
        <div>
          <h1>Users</h1>
          <p>Everyone with an account. Change roles, deactivate accounts and create staff.</p>
        </div>
        <button type="button" className="btn" onClick={() => setCreating(true)}>
          <UserPlus aria-hidden="true" /> Create staff account
        </button>
      </div>
      <div className="filters" role="search" aria-label="Filter users">
        <div className="field">
          <label className="field__label" htmlFor="uq">
            Name or email
          </label>
          <input id="uq" type="search" className="input" value={text} onChange={(e) => setText(e.target.value)} />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="urole">
            Role
          </label>
          <select id="urole" className="select" value={f.role} onChange={(e) => setF({ role: e.target.value })}>
            <option value="">Any role</option>
            <option value="VISITOR">Visitor</option>
            <option value="CURATOR">Curator</option>
            <option value="SUPER_ADMIN">Super admin</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="ustatus">
            Status
          </label>
          <select id="ustatus" className="select" value={f.status} onChange={(e) => setF({ status: e.target.value })}>
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="inactive">Deactivated</option>
          </select>
        </div>
      </div>
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <LoadingBlock lines={10} />
      ) : list.data.data.length === 0 ? (
        <EmptyState title="No users match">Try another name or clear the filters.</EmptyState>
      ) : (
        <div tabIndex={0} className={`table-wrap ${list.isPlaceholderData ? 'is-stale' : ''}`}>
          <table className="table">
            <caption className="sr-only">Users</caption>
            <thead>
              <tr>
                <SortHeader field="displayName" label="Name" {...sortProps} />
                <SortHeader field="email" label="Email" {...sortProps} />
                <th scope="col">Role</th>
                <th scope="col">Status</th>
                <SortHeader field="createdAt" label="Joined" {...sortProps} />
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.data.data.map((u) => {
                const self = u.id === me?.id;
                return (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.displayName}</strong>
                      {self ? <span className="tag tag--sun" style={{ marginLeft: 6 }}>You</span> : null}
                      {u.role === 'CURATOR' && u.museums.length ? <div className="muted" style={{ fontSize: '0.85rem' }}>{u.museums.map((m) => m.name).join(', ')}</div> : null}
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <label className="sr-only" htmlFor={`role-${u.id}`}>
                        Role of {u.displayName}
                      </label>
                      <select
                        id={`role-${u.id}`}
                        className="select select--sm"
                        value={u.role}
                        disabled={self}
                        onChange={(e) => setPending({ user: u, kind: 'role', role: e.target.value as Role })}
                      >
                        <option value="VISITOR">Visitor</option>
                        <option value="CURATOR">Curator</option>
                        <option value="SUPER_ADMIN">Super admin</option>
                      </select>
                    </td>
                    <td>{u.isActive ? <span className="tag tag--ok">Active</span> : <span className="tag tag--bad">Deactivated</span>}</td>
                    <td className="nowrap">{fmtDate(u.createdAt)}</td>
                    <td>
                      {!self ? (
                        <button
                          type="button"
                          className={`btn btn--sm ${u.isActive ? 'btn--danger' : 'btn--quiet'}`}
                          onClick={() => setPending({ user: u, kind: 'status', active: !u.isActive })}
                        >
                          {u.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {list.data ? <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={PAGE_SIZE} onPage={(p) => setF({ page: String(p) })} label="User pages" /> : null}

      <Modal open={creating} title="Create a staff account" onClose={() => setCreating(false)} wide>
        <CreateStaff onDone={() => setCreating(false)} />
      </Modal>
      <Modal open={!!pending} title={pending?.kind === 'role' ? 'Change role?' : pending && pending.kind === 'status' && !pending.active ? 'Deactivate account?' : 'Reactivate account?'} onClose={() => setPending(null)}>
        {pending ? (
          <div className="form-grid">
            <p>
              {pending.kind === 'role'
                ? `${pending.user.displayName} will become ${ROLE_LABEL[pending.role].toLowerCase()}. They are signed out everywhere and get the new permissions at their next sign-in.`
                : pending.active
                  ? `${pending.user.displayName} will be able to sign in again.`
                  : `${pending.user.displayName} will be signed out everywhere and won’t be able to sign in. Their progress is kept.`}
            </p>
            <div className="form-actions">
              <button type="button" className={`btn ${pending.kind === 'status' && !pending.active ? 'btn--danger' : ''}`} onClick={() => apply.mutate(pending)} disabled={apply.isPending} data-autofocus>
                {apply.isPending ? 'Saving…' : 'Confirm'}
              </button>
              <button type="button" className="btn btn--quiet" onClick={() => setPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
