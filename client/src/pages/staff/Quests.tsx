import { useEffect, useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { questSchema, questStepsSchema, type QuestInput } from '@musequest/shared';
import type { z } from 'zod';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Plus, Trash2, Upload } from 'lucide-react';
import { api, ApiError, errorMessage } from '../../lib/api';
import type { ArtifactRow, Page, QuestDetail, QuestRow } from '../../lib/types';
import { fmtDate } from '../../lib/format';
import { useUrlState } from '../../lib/useUrlState';
import { Modal } from '../../components/Modal';
import { Pagination } from '../../components/Pagination';
import { TextAreaField, TextField } from '../../components/Field';
import { BadgeSeal } from '../../components/BadgeSeal';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/States';
import { toast } from '../../stores/uiStore';
import { usePageTitle } from '../../lib/usePageTitle';

type StepsForm = z.infer<typeof questStepsSchema>;

function DetailsForm({ museumId, quest, onSaved }: { museumId: string; quest?: QuestDetail; onSaved: (id: string) => void }) {
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isValid, isDirty },
  } = useForm<QuestInput>({
    resolver: zodResolver(questSchema),
    mode: 'onChange',
    defaultValues: quest ? { title: quest.title, description: quest.description, badgeName: quest.badge.name } : undefined,
  });
  const submit = handleSubmit(async (v) => {
    setErr(null);
    try {
      const r = quest
        ? await api<{ quest: QuestDetail }>(`/staff/quests/${quest.id}`, { method: 'PATCH', body: v })
        : await api<{ quest: QuestDetail }>(`/staff/museums/${museumId}/quests`, { method: 'POST', body: v });
      qc.invalidateQueries({ queryKey: ['staff', museumId, 'quests'] });
      qc.invalidateQueries({ queryKey: ['staff', 'quest', r.quest.id] });
      toast({ title: quest ? 'Trail details saved' : 'Draft trail created', tone: 'ok' });
      onSaved(r.quest.id);
    } catch (e) {
      setErr(errorMessage(e));
    }
  });
  return (
    <form className="form-grid" onSubmit={submit} noValidate>
      {err ? <div className="notice notice--bad" role="alert">{err}</div> : null}
      <TextField label="Title" required registration={register('title')} error={errors.title?.message} />
      <TextAreaField label="Description" required rows={3} registration={register('description')} error={errors.description?.message} />
      <TextField label="Badge name" required hint="Given to everyone who finishes the trail." registration={register('badgeName')} error={errors.badgeName?.message} />
      <div className="form-actions">
        <button type="submit" className="btn" disabled={isSubmitting || !isValid || (!!quest && !isDirty)}>
          {isSubmitting ? 'Saving…' : quest ? 'Save details' : 'Create draft'}
        </button>
      </div>
    </form>
  );
}

function BadgeImage({ quest }: { quest: QuestDetail }) {
  const qc = useQueryClient();
  const ref = useRef<HTMLInputElement>(null);
  const up = useMutation({
    mutationFn: (f: File) => {
      const fd = new FormData();
      fd.append('file', f);
      return api(`/staff/quests/${quest.id}/badge-image`, { method: 'POST', body: fd });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff', 'quest', quest.id] });
      qc.invalidateQueries({ queryKey: ['staff', quest.museumId, 'quests'] });
      toast({ title: 'Badge image uploaded', tone: 'ok' });
    },
    onError: (e) => toast({ title: 'Upload failed', message: errorMessage(e), tone: 'bad' }),
  });
  return (
    <div className="badge-up">
      <BadgeSeal name={quest.badge.name} imageUrl={quest.badge.imageUrl} size={88} />
      <div>
        <p className="muted">Without an image the badge is drawn from its initials.</p>
        <label className="btn btn--quiet btn--sm" style={{ marginTop: 'var(--s-2)' }}>
          <Upload aria-hidden="true" /> {up.isPending ? 'Uploading…' : quest.badge.imageUrl ? 'Replace image' : 'Upload image'}
          <input
            ref={ref}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 5 * 1024 * 1024) return toast({ title: 'That image is larger than 5 MB', tone: 'bad' });
              up.mutate(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>
    </div>
  );
}

function StepsEditor({ quest }: { quest: QuestDetail }) {
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const [announce, setAnnounce] = useState('');
  const arts = useQuery({
    queryKey: ['staff', quest.museumId, 'artifacts', 'all'],
    queryFn: () => api<Page<ArtifactRow>>(`/staff/museums/${quest.museumId}/artifacts`, { query: { pageSize: 50, sort: 'name' } }),
  });
  const initial = () => ({ steps: quest.steps.map((s) => ({ artifactId: s.artifactId, riddle: s.riddle, hint: s.hint, nextClue: s.nextClue ?? '' })) });
  const { control, register, handleSubmit, reset, watch, formState } = useForm<StepsForm>({ resolver: zodResolver(questStepsSchema), mode: 'onChange', defaultValues: initial() });
  const { fields, append, remove, move } = useFieldArray({ control, name: 'steps' });
  useEffect(() => reset(initial()), [quest.steps]); // eslint-disable-line react-hooks/exhaustive-deps
  const values = watch('steps');
  const nameOf = (id: string) => arts.data?.data.find((a) => a.id === id)?.name ?? 'Step';

  const shift = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= fields.length) return;
    move(i, j);
    setAnnounce(`${nameOf(values[i]?.artifactId)} moved to position ${j + 1} of ${fields.length}.`);
    window.setTimeout(() => document.getElementById(`mv-${j}-${d < 0 ? 'up' : 'down'}`)?.focus(), 0);
  };

  const save = handleSubmit(async (v) => {
    setErr(null);
    try {
      await api(`/staff/quests/${quest.id}/steps`, { method: 'PUT', body: v });
      qc.invalidateQueries({ queryKey: ['staff', 'quest', quest.id] });
      qc.invalidateQueries({ queryKey: ['staff', quest.museumId, 'quests'] });
      toast({ title: 'Steps saved', tone: 'ok' });
    } catch (e) {
      setErr(
        e instanceof ApiError && e.code === 'QUEST_IN_PROGRESS'
          ? 'Visitors are part-way through this trail, so its steps can’t be reordered or removed. You can still edit riddles and hints.'
          : errorMessage(e),
      );
    }
  });

  const options = arts.data?.data ?? [];
  const errs = formState.errors.steps;

  // the artifact selects are uncontrolled: render them only once their options exist,
  // or each one would show "Choose an artifact…" over the step's saved artifact
  if (arts.isError) return <ErrorState error={arts.error} onRetry={() => arts.refetch()} />;
  if (!arts.data) return <LoadingBlock lines={4} />;

  return (
    <form onSubmit={save} noValidate>
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {quest.inProgressCount > 0 && quest.status === 'PUBLISHED' ? (
        <div className="notice notice--warn" style={{ marginBottom: 'var(--s-4)' }}>
          {quest.inProgressCount} visitors are in the middle of this trail. You can edit riddle text and hints, but not the order or the artifacts.
        </div>
      ) : null}
      {err ? <div className="notice notice--bad" role="alert" style={{ marginBottom: 'var(--s-4)' }}>{err}</div> : null}
      {fields.length === 0 ? <p className="muted">No steps yet. A trail needs at least 3 to be published.</p> : null}
      <ol className="builder">
        {fields.map((f, i) => {
          const e = errs?.[i];
          return (
            <li
              key={f.id}
              className={`builder__step ${drag === i ? 'is-drag' : ''}`}
              draggable
              onDragStart={(ev) => {
                setDrag(i);
                ev.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(ev) => {
                ev.preventDefault();
                if (drag !== null && drag !== i) {
                  move(drag, i);
                  setDrag(i);
                }
              }}
              onDragEnd={() => setDrag(null)}
            >
              <div className="builder__head">
                <span className="builder__grip" aria-hidden="true">
                  <GripVertical />
                </span>
                <span className="builder__n">{i + 1}</span>
                <label className="sr-only" htmlFor={`art-${i}`}>
                  Artifact for step {i + 1}
                </label>
                <select
                  id={`art-${i}`}
                  className="select"
                  aria-invalid={e?.artifactId ? true : undefined}
                  aria-describedby={e?.artifactId ? `art-${i}-err` : undefined}
                  {...register(`steps.${i}.artifactId`)}
                >
                  <option value="">Choose an artifact…</option>
                  {options.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {a.zone}
                      {a.answerCount === 0 ? ' (no answers yet)' : ''}
                    </option>
                  ))}
                </select>
                <div className="builder__moves">
                  <button type="button" id={`mv-${i}-up`} className="icon-btn" onClick={() => shift(i, -1)} disabled={i === 0} aria-label={`Move step ${i + 1} up`}>
                    <ArrowUp aria-hidden="true" />
                  </button>
                  <button type="button" id={`mv-${i}-down`} className="icon-btn" onClick={() => shift(i, 1)} disabled={i === fields.length - 1} aria-label={`Move step ${i + 1} down`}>
                    <ArrowDown aria-hidden="true" />
                  </button>
                  <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label={`Remove step ${i + 1}`}>
                    <Trash2 aria-hidden="true" />
                  </button>
                </div>
              </div>
              {e?.artifactId ? (
                <p className="field__error" id={`art-${i}-err`}>
                  {e.artifactId.message}
                </p>
              ) : null}
              <div className="builder__fields">
                <TextAreaField label="Riddle" required rows={3} hint="20 to 600 characters. The answer is the artifact’s name." registration={register(`steps.${i}.riddle`)} error={e?.riddle?.message} />
                <div className="form-row">
                  <TextField label="Hint" required registration={register(`steps.${i}.hint`)} error={e?.hint?.message} />
                  <TextField
                    label="Next-location clue"
                    hint={i < fields.length - 1 ? 'Shown after solving. Leave empty to use the next step’s zone.' : 'Shown after the last step.'}
                    registration={register(`steps.${i}.nextClue`)}
                    error={e?.nextClue?.message}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      {errs?.root?.message || errs?.message ? <p className="field__error">{errs?.root?.message ?? errs?.message}</p> : null}
      <div className="form-actions" style={{ marginTop: 'var(--s-5)' }}>
        <button type="button" className="btn btn--quiet" onClick={() => append({ artifactId: '', riddle: '', hint: '', nextClue: '' })}>
          <Plus aria-hidden="true" /> Add step
        </button>
        <button type="submit" className="btn" disabled={formState.isSubmitting || !formState.isDirty || !formState.isValid}>
          {formState.isSubmitting ? 'Saving…' : 'Save steps'}
        </button>
      </div>
    </form>
  );
}

function Builder({ id, museumId, onClose }: { id: string; museumId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [problems, setProblems] = useState<string[]>([]);
  const q = useQuery({ queryKey: ['staff', 'quest', id], queryFn: () => api<{ quest: QuestDetail }>(`/staff/quests/${id}`) });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['staff', 'quest', id] });
    qc.invalidateQueries({ queryKey: ['staff', museumId, 'quests'] });
  };
  const publish = useMutation({
    mutationFn: (on: boolean) => api(`/staff/quests/${id}/${on ? 'publish' : 'unpublish'}`, { method: 'POST' }),
    onSuccess: (_, on) => {
      setProblems([]);
      refresh();
      toast({ title: on ? 'Trail published' : 'Trail unpublished', tone: 'ok' });
    },
    onError: (e) => {
      if (e instanceof ApiError && e.code === 'PUBLISH_REQUIREMENTS') setProblems(e.details?.map((d) => d.message) ?? [e.message]);
      else toast({ title: 'Could not change the status', message: errorMessage(e), tone: 'bad' });
    },
  });
  const del = useMutation({
    mutationFn: () => api(`/staff/quests/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff', museumId, 'quests'] });
      toast({ title: 'Draft deleted', tone: 'ok' });
      onClose();
    },
    onError: (e) => toast({ title: 'Could not delete', message: errorMessage(e), tone: 'bad' }),
  });
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.data) return <LoadingBlock lines={8} />;
  const quest = q.data.quest;
  const published = quest.status === 'PUBLISHED';
  return (
    <div className="qb">
      <div className="qb__status">
        <span className={`tag ${published ? 'tag--ok' : 'tag--muted'}`}>{published ? `Published ${fmtDate(quest.publishedAt)}` : 'Draft'}</span>
        <button type="button" className={`btn btn--sm ${published ? 'btn--quiet' : ''}`} onClick={() => publish.mutate(!published)} disabled={publish.isPending}>
          {published ? (
            <>
              <EyeOff aria-hidden="true" /> Unpublish
            </>
          ) : (
            <>
              <Eye aria-hidden="true" /> Publish
            </>
          )}
        </button>
      </div>
      {problems.length ? (
        <div className="notice notice--bad" role="alert">
          <div>
            <strong>Not ready to publish yet:</strong>
            <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      <section className="qb__section" aria-labelledby="qb-details">
        <h3 id="qb-details">Details and badge</h3>
        <div className="qb__two">
          <DetailsForm museumId={museumId} quest={quest} onSaved={() => undefined} />
          <BadgeImage quest={quest} />
        </div>
      </section>
      <section className="qb__section" aria-labelledby="qb-steps">
        <h3 id="qb-steps">Steps, in walking order</h3>
        <p className="muted" style={{ marginBottom: 'var(--s-4)' }}>
          Drag a step by its handle, or use the arrow buttons. Publishing needs at least 3 steps, a riddle and hint on each, and accepted answers on every artifact.
        </p>
        <StepsEditor quest={quest} />
      </section>
      {!published ? (
        <div className="editor__danger">
          <p className="muted">Drafts that no visitor has started can be deleted.</p>
          <button
            type="button"
            className="btn btn--danger btn--sm"
            onClick={() => window.confirm(`Delete the draft “${quest.title}”? This cannot be undone.`) && del.mutate()}
            disabled={del.isPending}
          >
            <Trash2 aria-hidden="true" /> Delete draft
          </button>
        </div>
      ) : null}
    </div>
  );
}

export default function Quests() {
  usePageTitle('Trails');
  const { museumId = '' } = useParams();
  const [f, setF] = useUrlState({ status: '', page: '1', edit: '' });
  const [creating, setCreating] = useState(false);
  const page = Math.max(1, Number(f.page) || 1);
  const list = useQuery({
    queryKey: ['staff', museumId, 'quests', f.status, page],
    queryFn: () => api<Page<QuestRow>>(`/staff/museums/${museumId}/quests`, { query: { status: f.status, page, pageSize: 20 } }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <div className="page-headline">
        <div>
          <h1>Trails</h1>
          <p>Build a trail from your artifacts, write a riddle for each stop, set the walking order and publish it.</p>
        </div>
        <button type="button" className="btn" onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" /> New trail
        </button>
      </div>
      <div className="filters" style={{ gridTemplateColumns: 'minmax(170px, 240px)' }}>
        <div className="field">
          <label className="field__label" htmlFor="qs">
            Status
          </label>
          <select id="qs" className="select" value={f.status} onChange={(e) => setF({ status: e.target.value })}>
            <option value="">All</option>
            <option value="PUBLISHED">Published</option>
            <option value="DRAFT">Draft</option>
          </select>
        </div>
      </div>
      {list.isError ? (
        <ErrorState error={list.error} onRetry={() => list.refetch()} />
      ) : !list.data ? (
        <LoadingBlock lines={6} />
      ) : list.data.data.length === 0 ? (
        <EmptyState title="No trails here" action={<button type="button" className="btn btn--sm" onClick={() => setCreating(true)}>Create a trail</button>}>
          Trails you create start as drafts that only staff can see.
        </EmptyState>
      ) : (
        <div className="table-wrap" tabIndex={0}>
          <table className="table">
            <caption className="sr-only">Trails</caption>
            <thead>
              <tr>
                <th scope="col">Trail</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">
                  Steps
                </th>
                <th scope="col" className="num">
                  Visitors started
                </th>
                <th scope="col">Updated</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.data.data.map((t) => (
                <tr key={t.id}>
                  <td>
                    <span className="table-title">
                      <BadgeSeal name={t.badge.name} imageUrl={t.badge.imageUrl} size={36} />
                      <strong>{t.title}</strong>
                    </span>
                  </td>
                  <td>{t.status === 'PUBLISHED' ? <span className="tag tag--ok">Published</span> : <span className="tag tag--muted">Draft</span>}</td>
                  <td className="num">{t.stepCount}</td>
                  <td className="num">{t.startedCount}</td>
                  <td className="nowrap">{fmtDate(t.updatedAt)}</td>
                  <td>
                    <button type="button" className="btn btn--quiet btn--sm" onClick={() => setF({ edit: t.id, page: f.page })}>
                      Open builder
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.data ? <Pagination page={page} totalPages={list.data.meta.totalPages} total={list.data.meta.total} pageSize={20} onPage={(p) => setF({ page: String(p) })} label="Trail pages" /> : null}

      <Modal open={creating} title="New trail" onClose={() => setCreating(false)}>
        <DetailsForm
          museumId={museumId}
          onSaved={(id) => {
            setCreating(false);
            setF({ edit: id, page: f.page });
          }}
        />
      </Modal>
      <Modal open={!!f.edit} title="Trail builder" onClose={() => setF({ edit: '', page: f.page })} wide>
        {f.edit ? <Builder id={f.edit} museumId={museumId} onClose={() => setF({ edit: '', page: f.page })} /> : null}
      </Modal>
    </>
  );
}

