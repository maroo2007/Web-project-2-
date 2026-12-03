import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lightbulb, ArrowRight, Undo2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { ErrorState, PageLoader } from '../../components/States.jsx';

const BADGE_NAMES = { first_discovery: 'First discovery', sharp_eye: 'Sharp eye', unaided: 'Unaided', trail_complete: 'Trail complete' };

export default function Challenge() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['play', 'challenge', id], queryFn: () => api.get(`/play/challenges/${id}`) });
  const [choice, setChoice] = useState(null);
  const [text, setText] = useState('');
  const [order, setOrder] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [hint, setHint] = useState(null);
  const [formError, setFormError] = useState('');

  const answer = useMutation({
    mutationFn: (value) => api.post(`/play/challenges/${id}/answer`, { answer: value }),
    onSuccess: (res) => {
      setFeedback(res);
      if (res.correct) qc.invalidateQueries({ queryKey: ['play'] });
    },
    onError: (err) => setFormError(err.message),
  });
  const hintMutation = useMutation({
    mutationFn: () => api.post(`/play/challenges/${id}/hint`),
    onSuccess: (res) => setHint(res.hint),
    onError: (err) => setFormError(err.message),
  });

  if (isLoading) return <PageLoader label="Opening the riddle" />;
  if (isError) {
    return (
      <div className="container">
        <ErrorState error={error} onRetry={error.status >= 500 ? refetch : undefined} title={error.status === 403 ? 'Not open yet' : undefined} />
        <p className="center"><Link to="/play/scan">Go to the scanner</Link></p>
      </div>
    );
  }
  const c = data.challenge;
  const shownHint = hint || c.hint;
  const solved = c.completed || feedback?.correct;

  function submit(e) {
    e.preventDefault();
    setFormError('');
    if (c.kind === 'choice' && choice == null) return setFormError('Choose one answer first.');
    if (c.kind === 'text' && !text.trim()) return setFormError('Type your answer first.');
    if (c.kind === 'order' && order.length < c.options.length) return setFormError(`Tap all ${c.options.length} items in order first.`);
    answer.mutate(c.kind === 'choice' ? choice : c.kind === 'text' ? text : order);
  }

  return (
    <div className="container challenge-page">
      <p className="meta">
        <Link to={`/play/quests/${c.questId}`}>{c.questTitle}</Link> · {c.artifactName}
      </p>
      <h1>{c.title}</h1>
      <p className="muted tabular">
        {c.points} points{c.attempts ? ` · ${c.attempts} ${c.attempts === 1 ? 'attempt' : 'attempts'} so far` : ''}
      </p>

      <form className="riddle-card" onSubmit={submit} noValidate>
        <fieldset disabled={solved || answer.isPending}>
          <legend className="riddle-prompt">{c.prompt}</legend>

          {c.kind === 'choice' && (
            <div className="options" role="radiogroup" aria-label="Answers">
              {c.options.map((o) => (
                <label key={o.id} className={`option ${choice === o.id ? 'is-selected' : ''}`}>
                  <input type="radio" name="answer" value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} />
                  <span>{o.text}</span>
                </label>
              ))}
            </div>
          )}

          {c.kind === 'text' && (
            <div className="field">
              <label htmlFor="answer">Your answer</label>
              <input id="answer" className="input" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" maxLength={160} />
            </div>
          )}

          {c.kind === 'order' && (
            <div className="order">
              <p className="help">Tap the items in order, earliest first. Tap again to remove one.</p>
              <ol className="order-picked" aria-label="Your order">
                {order.map((oid) => (
                  <li key={oid}>{c.options.find((o) => o.id === oid).text}</li>
                ))}
              </ol>
              <div className="options">
                {c.options.map((o) => {
                  const pos = order.indexOf(o.id);
                  return (
                    <button
                      type="button"
                      key={o.id}
                      className={`option ${pos > -1 ? 'is-selected' : ''}`}
                      aria-pressed={pos > -1}
                      onClick={() => setOrder((cur) => (cur.includes(o.id) ? cur.filter((x) => x !== o.id) : [...cur, o.id]))}
                    >
                      <span className="order-num tabular" aria-hidden="true">{pos > -1 ? pos + 1 : ''}</span>
                      <span>{o.text}</span>
                    </button>
                  );
                })}
              </div>
              {order.length > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOrder([])}>
                  <Undo2 aria-hidden="true" /> Start over
                </button>
              )}
            </div>
          )}

          {shownHint && (
            <p className="hint" role="note">
              <Lightbulb aria-hidden="true" /> {shownHint}
            </p>
          )}

          {formError && <p className="form-error" role="alert">{formError}</p>}
          {feedback && !feedback.correct && <p className="form-error" role="alert">{feedback.message}</p>}

          {!solved && (
            <div className="riddle-actions">
              <button type="submit" className="btn btn-primary">
                {answer.isPending ? 'Checking…' : 'Submit answer'}
              </button>
              {c.hasHint && !shownHint && (
                <button type="button" className="btn btn-ghost" onClick={() => hintMutation.mutate()} disabled={hintMutation.isPending}>
                  <Lightbulb aria-hidden="true" /> Use a hint (−25 bonus)
                </button>
              )}
            </div>
          )}
        </fieldset>
      </form>

      {solved && (
        <section className="panel solved-panel" role="status" aria-live="polite">
          <h2>{feedback?.questComplete ? 'Trail complete!' : 'Correct.'}</h2>
          {feedback?.pointsGained > 0 && (
            <p className="tabular gained">
              +{feedback.pointsGained} points
              <span className="muted">
                {' '}({feedback.breakdown.base} for the riddle
                {feedback.breakdown.noHint ? `, ${feedback.breakdown.noHint} no-hint bonus` : ''}
                {feedback.breakdown.qr ? `, ${feedback.breakdown.qr} QR bonus` : ''}
                {feedback.breakdown.quest ? `, ${feedback.breakdown.quest} trail bonus` : ''})
              </span>
            </p>
          )}
          {feedback?.badges?.length > 0 && <p>New badge{feedback.badges.length > 1 ? 's' : ''}: {feedback.badges.map((b) => BADGE_NAMES[b]).join(', ')}</p>}
          {feedback?.next && (
            <p className="next-clue">
              Next, find <strong>{feedback.next.artifactName}</strong> in {feedback.next.gallery}.
            </p>
          )}
          <div className="riddle-actions">
            <Link className="btn btn-primary" to={feedback?.next ? '/play/scan' : `/play/quests/${c.questId}`}>
              {feedback?.next ? 'Scan the next artifact' : 'See the trail'} <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
