import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronRight, Plus, Trash2, Pencil, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useForm } from '../../lib/useForm.js';
import { Field } from '../../components/Field.jsx';
import { NeedsMuseum, StaffHeader } from '../../components/StaffHeader.jsx';
import { EmptyState, ErrorState, InlineLoader } from '../../components/States.jsx';

const questValidators = { title: (v) => (String(v).trim().length < 2 ? 'Give the quest a title.' : null) };

function QuestForm({ museum, onDone }) {
  const qc = useQueryClient();
  const form = useForm({ title: '', summary: '', difficulty: 'medium' }, questValidators);
  const [error, setError] = useState('');
  const submit = form.handleSubmit(async (v) => {
    try {
      await api.post(`/museums/${museum.id}/quests`, { ...v, isPublished: false });
      qc.invalidateQueries({ queryKey: ['staff', 'quests', museum.id] });
      onDone();
    } catch (err) {
      setError(err.message);
      throw err;
    }
  });
  return (
    <form className="panel editor" onSubmit={(e) => submit(e).catch(() => {})} noValidate aria-label="New quest">
      <h2 className="h4">New quest</h2>
      <div className="form-grid">
        <Field label="Title" inputProps={form.field('title')} error={form.visibleError('title')} />
        <Field as="select" label="Difficulty" inputProps={form.field('difficulty')}>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </Field>
      </div>
      <Field as="textarea" label="Summary" help="One or two sentences visitors see before starting." inputProps={form.field('summary')} />
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn btn-primary" type="submit">Create quest</button>
        <button className="btn btn-ghost" type="button" onClick={onDone}>Cancel</button>
      </div>
      <p className="muted small">New quests start as drafts. Add steps, then publish.</p>
    </form>
  );
}

const emptyStep = (position) => ({ artifactId: '', position, title: '', prompt: '', kind: 'choice', hint: '', points: 100, answers: [{ text: '', isCorrect: true }, { text: '', isCorrect: false }], requires: [] });

function stepErrors(s) {
  const e = {};
  if (!s.artifactId) e.artifactId = 'Pick the artifact this riddle is about.';
  if (s.title.trim().length < 2) e.title = 'Give the step a title.';
  if (s.prompt.trim().length < 5) e.prompt = 'Write the riddle (5+ characters).';
  if (!(s.points >= 10 && s.points <= 1000)) e.points = 'Points must be between 10 and 1000.';
  const filled = s.answers.filter((a) => a.text.trim());
  if (filled.length !== s.answers.length) e.answers = 'Fill in or remove empty answers.';
  else if (s.kind === 'choice' && (filled.length < 2 || filled.filter((a) => a.isCorrect).length !== 1)) e.answers = 'A choice needs 2+ options and exactly one correct one.';
  else if (s.kind === 'order' && filled.length < 3) e.answers = 'List at least 3 items, in the correct order.';
  else if (s.kind === 'text' && filled.length < 1) e.answers = 'Add at least one accepted answer.';
  return e;
}

function StepEditor({ quest, museum, steps, initial, onDone }) {
  const qc = useQueryClient();
  const [s, setS] = useState(initial);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const artifacts = useQuery({ queryKey: ['staff', 'artifacts', museum.id, 'all'], queryFn: () => api.get(`/museums/${museum.id}/artifacts`, { pageSize: 100 }) });
  const errors = stepErrors(s);
  const show = (k) => (touched ? errors[k] : null);
  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const setAnswer = (i, patch) => set('answers', s.answers.map((a, j) => (j === i ? { ...a, ...patch } : s.kind === 'choice' && patch.isCorrect ? { ...a, isCorrect: false } : a)));

  const save = useMutation({
    mutationFn: (body) => (initial.id ? api.put(`/challenges/${initial.id}`, body) : api.post(`/quests/${quest.id}/challenges`, body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff', 'quest-steps', quest.id] });
      qc.invalidateQueries({ queryKey: ['staff', 'quests', museum.id] });
      onDone();
    },
    onError: (err) => setError(err.message),
  });

  function submit(e) {
    e.preventDefault();
    setTouched(true);
    if (Object.keys(errors).length) return;
    save.mutate({ ...s, artifactId: Number(s.artifactId), points: Number(s.points) });
  }

  const others = steps.filter((x) => x.id !== initial.id);
  return (
    <form className="panel editor step-editor" onSubmit={submit} noValidate aria-label={initial.id ? 'Edit step' : 'New step'}>
      <h3 className="h4">{initial.id ? `Edit step ${initial.position}` : 'New step'}</h3>
      <div className="form-grid">
        <Field as="select" label="Artifact" id="st-art" value={s.artifactId} onChange={(e) => set('artifactId', e.target.value)} error={show('artifactId')}>
          <option value="">Choose an artifact</option>
          {artifacts.data?.data.map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}
        </Field>
        <Field label="Position" id="st-pos" type="number" min={1} value={s.position} onChange={(e) => set('position', Number(e.target.value))} />
        <Field label="Title" id="st-title" value={s.title} onChange={(e) => set('title', e.target.value)} error={show('title')} />
        <Field label="Points" id="st-pts" type="number" min={10} max={1000} value={s.points} onChange={(e) => set('points', Number(e.target.value))} error={show('points')} />
      </div>
      <Field as="textarea" label="Riddle" id="st-prompt" value={s.prompt} onChange={(e) => set('prompt', e.target.value)} error={show('prompt')} />
      <div className="form-grid">
        <Field as="select" label="Answer type" id="st-kind" value={s.kind} onChange={(e) => set('kind', e.target.value)}>
          <option value="choice">Multiple choice</option>
          <option value="text">Typed answer</option>
          <option value="order">Put in order</option>
        </Field>
        <Field label="Hint" id="st-hint" help="Using it costs the visitor the no-hint bonus." value={s.hint} onChange={(e) => set('hint', e.target.value)} />
      </div>

      <fieldset className="answers">
        <legend>{s.kind === 'order' ? 'Items, in the correct order' : s.kind === 'text' ? 'Accepted answers (not case-sensitive)' : 'Options (mark the correct one)'}</legend>
        {s.answers.map((a, i) => (
          <div className="answer-row" key={i}>
            {s.kind === 'choice' && (
              <input type="radio" name="correct" aria-label={`Option ${i + 1} is correct`} checked={a.isCorrect} onChange={() => setAnswer(i, { isCorrect: true })} />
            )}
            {s.kind === 'order' && <span className="tabular order-num">{i + 1}</span>}
            <input className="input" aria-label={`Answer ${i + 1}`} value={a.text} onChange={(e) => setAnswer(i, { text: e.target.value })} maxLength={160} />
            {s.answers.length > 1 && (
              <button type="button" className="btn btn-ghost btn-sm" aria-label={`Remove answer ${i + 1}`} onClick={() => set('answers', s.answers.filter((_, j) => j !== i))}>
                <X aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
        {s.answers.length < 8 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('answers', [...s.answers, { text: '', isCorrect: false }])}>
            <Plus aria-hidden="true" /> Add answer
          </button>
        )}
        {show('answers') && <p className="error" role="alert">{show('answers')}</p>}
      </fieldset>

      {others.length > 0 && (
        <fieldset className="requires">
          <legend>Opens only after</legend>
          {others.map((o) => (
            <label key={o.id} className="check">
              <input type="checkbox" checked={s.requires.includes(o.id)} onChange={(e) => set('requires', e.target.checked ? [...s.requires, o.id] : s.requires.filter((x) => x !== o.id))} />
              Step {o.position}: {o.title}
            </label>
          ))}
        </fieldset>
      )}

      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save step'}</button>
        <button type="button" className="btn btn-ghost" onClick={onDone}>Cancel</button>
      </div>
    </form>
  );
}

function QuestSteps({ quest, museum }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(null);
  const steps = useQuery({ queryKey: ['staff', 'quest-steps', quest.id], queryFn: () => api.get(`/quests/${quest.id}/challenges`) });
  const remove = useMutation({ mutationFn: (id) => api.del(`/challenges/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['staff', 'quest-steps', quest.id] }) });
  if (steps.isLoading) return <InlineLoader label="Loading steps" />;
  if (steps.isError) return <ErrorState error={steps.error} onRetry={steps.refetch} />;
  const list = steps.data.data;
  return (
    <div className="quest-steps">
      {list.length === 0 && <p className="muted">No steps yet.</p>}
      <ol>
        {list.map((c) => (
          <li key={c.id}>
            <span className="tabular step-n">{c.position}</span>
            <span className="step-t">
              <strong>{c.title}</strong>
              <span className="muted small"> · {c.artifact.code} · {c.kind} · {c.points} pts{c.requires.length ? ` · after step ${c.requires.map((r) => list.find((x) => x.id === r)?.position).join(', ')}` : ''}</span>
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing({ ...c, artifactId: String(c.artifact.id), answers: c.answers.map((a) => ({ text: a.text, isCorrect: a.isCorrect })) })}>
              <Pencil aria-hidden="true" /> Edit
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={() => window.confirm(`Delete step ${c.position}, "${c.title}"? Visitor progress on it is deleted too.`) && remove.mutate(c.id)}>
              <Trash2 aria-hidden="true" /> Delete
            </button>
          </li>
        ))}
      </ol>
      {editing ? (
        <StepEditor key={editing.id ?? 'new'} quest={quest} museum={museum} steps={list} initial={editing} onDone={() => setEditing(null)} />
      ) : (
        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(emptyStep((list.at(-1)?.position ?? 0) + 1))}>
          <Plus aria-hidden="true" /> Add step
        </button>
      )}
    </div>
  );
}

function QuestList({ museum }) {
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState(null);
  const quests = useQuery({ queryKey: ['staff', 'quests', museum.id], queryFn: () => api.get(`/museums/${museum.id}/quests`) });
  const update = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/quests/${id}`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['staff', 'quests', museum.id] }),
  });
  const remove = useMutation({ mutationFn: (id) => api.del(`/quests/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['staff', 'quests', museum.id] }) });

  return (
    <>
      <div className="toolbar">
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus aria-hidden="true" /> New quest
        </button>
      </div>
      {creating && <QuestForm museum={museum} onDone={() => setCreating(false)} />}
      {quests.isLoading && <InlineLoader label="Loading quests" />}
      {quests.isError && <ErrorState error={quests.error} onRetry={quests.refetch} />}
      {quests.data?.data.length === 0 && <EmptyState title="No quests yet">Create a quest, add a few steps, then publish it.</EmptyState>}
      <ul className="quest-admin">
        {quests.data?.data.map((q) => (
          <li key={q.id} className="panel">
            <div className="qa-head">
              <button type="button" className="btn btn-ghost qa-toggle" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? null : q.id)}>
                {open === q.id ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
                <span>
                  <strong>{q.title}</strong>
                  <span className="muted small"> · {q.steps} steps · {q.difficulty}</span>
                </span>
              </button>
              <span className={`tag ${q.isPublished ? 'tag-ok' : 'tag-muted'}`}>{q.isPublished ? 'Published' : 'Draft'}</span>
              <button type="button" className="btn btn-secondary btn-sm" disabled={!q.isPublished && q.steps === 0} title={!q.isPublished && q.steps === 0 ? 'Add a step first' : undefined} onClick={() => update.mutate({ id: q.id, isPublished: !q.isPublished })}>
                {q.isPublished ? 'Unpublish' : 'Publish'}
              </button>
              <button type="button" className="btn btn-danger btn-sm" onClick={() => window.confirm(`Delete "${q.title}" and all its steps? This cannot be undone.`) && remove.mutate(q.id)}>
                <Trash2 aria-hidden="true" /> <span className="visually-hidden">Delete {q.title}</span>
              </button>
            </div>
            {open === q.id && <QuestSteps quest={q} museum={museum} />}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Quests() {
  return (
    <div className="container wide">
      <StaffHeader title="Quests" />
      <NeedsMuseum>{(museum) => <QuestList key={museum.id} museum={museum} />}</NeedsMuseum>
    </div>
  );
}
