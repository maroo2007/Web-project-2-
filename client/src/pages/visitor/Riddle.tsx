import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { answerSchema, type AnswerInput } from '@musequest/shared';
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Lightbulb, Lock, MapPin, Search, Sparkles, X } from 'lucide-react';
import { api, ApiError, errorMessage } from '../../lib/api';
import type { AnswerResult, Certificate as Cert, RiddleView, SolvedInfo } from '../../lib/types';
import { img } from '../../lib/format';
import { Certificate } from '../../components/Certificate';
import { BadgeSeal } from '../../components/BadgeSeal';
import { EmptyState, ErrorState, LoadingBlock } from '../../components/States';
import { usePageTitle } from '../../lib/usePageTitle';
import { toast } from '../../stores/uiStore';

function useCountUp(to: number, run: boolean) {
  const [n, setN] = useState(run ? 0 : to);
  useEffect(() => {
    if (!run) return setN(to);
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / 900);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, run]);
  return n;
}

/** The found object: the photo is uncovered like a cloth lifting off a plinth. */
function Found({ info, nextStepId, questId, fresh }: { info: SolvedInfo; nextStepId: string | null; questId: string; fresh: boolean }) {
  const reduce = useReducedMotion();
  const pts = useCountUp(info.pointsAwarded, fresh && !reduce);
  return (
    <div className="found">
      <div className="found__media">
        {info.photo ? (
          <motion.img
            src={img(info.photo.url, 900)}
            alt={info.photo.altText}
            initial={fresh && !reduce ? { clipPath: 'inset(0 0 100% 0)', scale: 1.12 } : false}
            animate={{ clipPath: 'inset(0 0 0% 0)', scale: 1 }}
            transition={{ duration: 1.1, ease: [0.76, 0, 0.24, 1] }}
          />
        ) : (
          <div className="found__noimg" aria-hidden="true">
            <Sparkles />
          </div>
        )}
      </div>
      <div className="found__body">
        <p className="found__label">Correct</p>
        <h2>{info.artifactName}</h2>
        <p className="found__pts">
          +<span className="num">{pts}</span> points
        </p>
        {info.fact ? <p className="found__fact">{info.fact}</p> : null}
        {info.nextClue ? (
          <p className="found__next">
            <MapPin aria-hidden="true" /> {info.nextClue}
          </p>
        ) : null}
        <div className="form-actions">
          {nextStepId ? (
            <Link to={`/me/quests/${questId}/steps/${nextStepId}`} className="btn btn--lg">
              Next riddle <ArrowRight aria-hidden="true" />
            </Link>
          ) : null}
          <Link to={`/me/quests/${questId}`} className="btn btn--quiet btn--lg">
            Back to the trail
          </Link>
        </div>
      </div>
    </div>
  );
}

function HintBox({ hint, onReveal, busy }: { hint: string | null; onReveal: () => void; busy: boolean }) {
  const [asking, setAsking] = useState(false);
  if (hint)
    return (
      <motion.div className="hint" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <Lightbulb aria-hidden="true" />
        <p>
          <strong>Hint:</strong> {hint}
        </p>
      </motion.div>
    );
  if (asking)
    return (
      <div className="hint hint--ask" role="group" aria-label="Confirm hint">
        <p>Use the hint? This step will be worth 100 points instead of 150.</p>
        <div className="form-actions">
          <button type="button" className="btn btn--sm" onClick={onReveal} disabled={busy} data-autofocus>
            {busy ? 'Opening…' : 'Yes, show the hint'}
          </button>
          <button type="button" className="btn btn--quiet btn--sm" onClick={() => setAsking(false)}>
            Keep trying
          </button>
        </div>
      </div>
    );
  return (
    <button type="button" className="hint-btn" onClick={() => setAsking(true)}>
      <Lightbulb aria-hidden="true" /> Show hint (costs the 50-point bonus)
    </button>
  );
}

export default function Riddle() {
  const { questId = '', stepId = '' } = useParams();
  const qc = useQueryClient();
  const reduce = useReducedMotion();
  const shake = useAnimationControls();
  const key = ['me', 'step', questId, stepId];
  const q = useQuery({ queryKey: key, queryFn: () => api<RiddleView>(`/me/quests/${questId}/steps/${stepId}`) });
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [freshCert, setFreshCert] = useState<Cert | null>(null);
  const liveRef = useRef<HTMLDivElement>(null);
  usePageTitle(q.data ? `Step ${q.data.step.position} · ${q.data.quest.title}` : 'Riddle');

  useEffect(() => {
    setResult(null);
    setFreshCert(null);
  }, [stepId]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isValid },
  } = useForm<AnswerInput>({ resolver: zodResolver(answerSchema), mode: 'onChange' });

  const answer = useMutation({
    mutationFn: (v: AnswerInput) => api<AnswerResult>(`/me/quests/${questId}/steps/${stepId}/answer`, { method: 'POST', body: v }),
    onSuccess: (r) => {
      setResult(r);
      if (r.result === 'CORRECT') {
        reset({ answer: '' });
        if (r.certificate) setFreshCert(r.certificate);
        qc.invalidateQueries({ queryKey: ['me'] });
        if (r.questCompleted) toast({ title: 'Trail complete', message: `Badge earned: ${r.badge?.name ?? ''}`, tone: 'ok' });
      } else if (!reduce) {
        void shake.start({ x: [0, -9, 8, -5, 3, 0], transition: { duration: 0.42 } });
      }
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409) qc.invalidateQueries({ queryKey: key });
      setResult({ result: 'WRONG', message: errorMessage(e) });
    },
  });

  const hint = useMutation({
    mutationFn: () => api<{ hint: string }>(`/me/quests/${questId}/steps/${stepId}/hint`, { method: 'POST' }),
    onSuccess: (r) => {
      qc.setQueryData<RiddleView>(key, (old) => (old ? { ...old, step: { ...old.step, hint: r.hint, hintUsed: true } } : old));
    },
    onError: (e) => toast({ title: 'Could not open the hint', message: errorMessage(e), tone: 'bad' }),
  });

  if (q.isError) {
    const e = q.error;
    const locked = e instanceof ApiError && e.code === 'STEP_LOCKED';
    const paused = e instanceof ApiError && e.code === 'QUEST_UNPUBLISHED';
    return (
      <div className="wrap page-pad">
        {locked || paused ? (
          <EmptyState
            icon={<Lock className="state__icon" aria-hidden="true" />}
            title={locked ? 'This riddle is still locked' : 'This trail is paused'}
            action={
              <Link to={`/me/quests/${questId}`} className="btn btn--sm">
                Back to the trail
              </Link>
            }
          >
            {locked ? 'Steps open in order. Solve the step before this one first.' : 'The museum has paused this trail. Your progress is kept.'}
          </EmptyState>
        ) : (
          <ErrorState error={e} onRetry={() => q.refetch()} />
        )}
      </div>
    );
  }
  if (!q.data)
    return (
      <div className="wrap page-pad">
        <LoadingBlock lines={8} />
      </div>
    );

  const { step, quest, nextStepId } = q.data;
  const correct = result?.result === 'CORRECT';
  const solvedInfo: SolvedInfo | null = correct
    ? {
        artifactName: result.artifactName ?? '',
        fact: result.fact ?? null,
        pointsAwarded: result.pointsAwarded ?? 0,
        nextClue: result.nextClue ?? null,
        photo: result.photo ?? null,
      }
    : step.solvedInfo;
  const next = correct ? result.nextStepId ?? null : nextStepId;
  const cert = freshCert ?? q.data.certificate;
  const showForm = !step.solved && !correct;

  return (
    <div className="riddle-page">
      <div className="riddle-page__bar">
        <div className="wrap riddle-page__bar-inner">
          <Link to={`/me/quests/${questId}`} className="text-link">
            <ArrowLeft aria-hidden="true" /> {quest.title}
          </Link>
          <span className="riddle-page__count">
            Step {step.position} of {quest.stepCount}
          </span>
        </div>
        <div className="riddle-page__ticks" aria-hidden="true">
          {Array.from({ length: quest.stepCount }, (_, i) => (
            <span key={i} className={i < step.position - (step.solved || correct ? 0 : 1) ? 'is-on' : i === step.position - 1 ? 'is-now' : ''} />
          ))}
        </div>
      </div>

      <div className="wrap page-pad riddle-page__body">
        <section className="riddle" aria-labelledby="riddle-title">
          <h1 id="riddle-title" className="sr-only">
            Riddle, step {step.position}
          </h1>
          <p className="riddle__zone">
            <MapPin aria-hidden="true" /> Head to: <strong>{step.zone}</strong>
          </p>
          <blockquote className="riddle__text">{step.riddle}</blockquote>

          {showForm ? (
            <>
              <motion.form animate={shake} className="answer" onSubmit={handleSubmit((v) => answer.mutate(v))} noValidate>
                <label htmlFor="answer" className="answer__label">
                  Type the name of the statue
                </label>
                <div className="answer__row">
                  <Search aria-hidden="true" className="answer__icon" />
                  <input
                    id="answer"
                    className="input answer__input"
                    autoComplete="off"
                    autoCapitalize="words"
                    spellCheck={false}
                    dir="auto"
                    maxLength={80}
                    placeholder="e.g. Ramesses II, رمسيس الثاني"
                    aria-invalid={errors.answer ? true : undefined}
                    aria-describedby={errors.answer ? 'answer-err' : 'answer-help'}
                    {...register('answer')}
                  />
                  <button type="submit" className="btn btn--lg" disabled={!isValid || answer.isPending}>
                    {answer.isPending ? 'Checking…' : 'Check'}
                  </button>
                </div>
                {errors.answer ? (
                  <p id="answer-err" className="field__error" role="alert">
                    {errors.answer.message}
                  </p>
                ) : (
                  <p id="answer-help" className="field__hint">
                    English or Arabic. Spelling variants like Ramses and Ramesses both count.
                  </p>
                )}
              </motion.form>
              <HintBox hint={step.hint} onReveal={() => hint.mutate()} busy={hint.isPending} />
            </>
          ) : null}

          <div ref={liveRef} className="result" aria-live="polite" role="status" aria-label="Answer result">
            <AnimatePresence mode="wait">
              {result && result.result !== 'CORRECT' ? (
                <motion.div
                  key={`${result.result}${result.message}`}
                  className={`verdict verdict--${result.result.toLowerCase()}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  {result.result === 'CLOSE' ? <Sparkles aria-hidden="true" /> : <X aria-hidden="true" />}
                  <div>
                    <strong>{result.result === 'CLOSE' ? 'Close, which one?' : 'Not this one'}</strong>
                    <p>
                      {result.result === 'CLOSE'
                        ? 'Right name, wrong number. Check the label for the king’s number.'
                        : result.message && result.message !== 'Wrong answer'
                          ? result.message
                          : 'Look again at the object and try another name.'}
                    </p>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
            {solvedInfo ? <Found info={solvedInfo} nextStepId={next} questId={questId} fresh={correct} /> : null}
          </div>
        </section>

        {cert ? (
          <section className="riddle-cert" aria-labelledby="cert-title">
            <div className="riddle-cert__head">
              <BadgeSeal name={cert.badge.name} imageUrl={cert.badge.imageUrl} size={64} />
              <div>
                <h2>Trail complete</h2>
                <p className="muted">You earned the “{cert.badge.name}” badge. Here is your certificate.</p>
              </div>
            </div>
            <Certificate cert={cert} />
          </section>
        ) : null}
      </div>
    </div>
  );
}
