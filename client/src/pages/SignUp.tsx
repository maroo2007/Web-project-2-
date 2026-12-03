import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerFormSchema, type RegisterFormInput } from '@musequest/shared';
import { AlertCircle, ArrowRight, Check, Circle } from 'lucide-react';
import { TextField } from '../components/Field';
import { ApiError } from '../lib/api';
import { signUp } from '../app/session';
import { usePageTitle } from '../lib/usePageTitle';
import { AuthArt } from '../features/auth/AuthArt';

function PasswordRules({ value }: { value: string }) {
  const rules = [
    { ok: value.length >= 10, label: '10+ characters' },
    { ok: /[A-Za-z]/.test(value), label: 'a letter' },
    { ok: /[0-9]/.test(value), label: 'a number' },
  ];
  return (
    <ul className="pw-rules" aria-label="Password rules">
      {rules.map((r) => (
        <li key={r.label} className={r.ok ? 'ok' : undefined}>
          {r.ok ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
          {r.label}
          <span className="sr-only">{r.ok ? ' (done)' : ' (missing)'}</span>
        </li>
      ))}
    </ul>
  );
}

export default function SignUp() {
  usePageTitle('Create account');
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting, isValid },
  } = useForm<RegisterFormInput>({ resolver: zodResolver(registerFormSchema), mode: 'onChange' });
  const pw = watch('password') ?? '';

  const onSubmit = handleSubmit(async ({ confirmPassword: _c, ...values }) => {
    setFormError(null);
    try {
      await signUp(values);
      const next = params.get('next');
      nav(next && next.startsWith('/') && !next.startsWith('//') ? next : '/museums/grand-egyptian-museum', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('email', { message: 'An account with this email already exists.' });
      } else if (err instanceof ApiError && err.status === 429) {
        setFormError('Too many attempts, try again in a few minutes.');
      } else {
        setFormError(err instanceof ApiError ? err.message : 'We could not create your account. Try again.');
      }
    }
  });

  return (
    <div className="auth">
      <AuthArt
        src="/images/artifacts/hatshepsut.jpg"
        quote="I was a woman who ruled Egypt as king, so my sculptors gave me a king's kilt and a false beard."
        source="Trail 2, step 3 · Grand Staircase"
      />
      <div className="auth__panel">
        <div className="auth__box">
          <h1>Create account</h1>
          <p>Free, for visitors. Your points, badges and certificates stay with this account.</p>
          <form className="form-grid" onSubmit={onSubmit} noValidate>
            {formError ? (
              <div className="notice notice--bad" role="alert">
                <AlertCircle aria-hidden="true" />
                {formError}
              </div>
            ) : null}
            <TextField
              label="Display name"
              hint="Shown on leaderboards and on your certificate."
              autoComplete="nickname"
              required
              maxLength={40}
              registration={register('displayName')}
              error={errors.displayName?.message}
            />
            <TextField label="Email" type="email" autoComplete="email" inputMode="email" required registration={register('email')} error={errors.email?.message} />
            <TextField
              label="Password"
              type="password"
              autoComplete="new-password"
              required
              hint={<PasswordRules value={pw} />}
              registration={register('password')}
              error={errors.password?.message}
            />
            <TextField
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              required
              registration={register('confirmPassword')}
              error={errors.confirmPassword?.message}
            />
            <button type="submit" className="btn btn--lg btn--block" disabled={isSubmitting || !isValid}>
              {isSubmitting ? 'Creating your account…' : 'Create account'} <ArrowRight aria-hidden="true" />
            </button>
          </form>
          <p className="auth__alt">
            Already have an account? <Link to="/signin">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
