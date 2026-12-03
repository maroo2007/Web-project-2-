import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginInput } from '@musequest/shared';
import { AlertCircle, ArrowRight } from 'lucide-react';
import { TextField } from '../components/Field';
import { ApiError } from '../lib/api';
import { signIn } from '../app/session';
import { homeFor } from '../stores/authStore';
import { usePageTitle } from '../lib/usePageTitle';
import { AuthArt } from '../features/auth/AuthArt';

function loginError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'Email or password is incorrect.';
    if (err.status === 403) return 'This account is deactivated.';
    if (err.status === 429) return 'Too many attempts, try again in a few minutes.';
    return err.message;
  }
  return 'We could not sign you in. Try again.';
}

export default function SignIn() {
  usePageTitle('Sign in');
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isValid },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), mode: 'onChange' });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const user = await signIn(values);
      const next = params.get('next');
      nav(next && next.startsWith('/') && !next.startsWith('//') ? next : homeFor(user.role), { replace: true });
    } catch (err) {
      setFormError(loginError(err));
    }
  });

  return (
    <div className="auth">
      <AuthArt
        src="/images/artifacts/ramesses-ii-colossus.jpg"
        quote="In 2006 I crossed the city standing up on two trucks, and this museum was built around me."
        source="Trail 1, step 2 · Grand Hall"
      />
      <div className="auth__panel">
        <div className="auth__box">
          <h1>Sign in</h1>
          <p>One sign-in for visitors, curators and administrators.</p>
          <form className="form-grid" onSubmit={onSubmit} noValidate>
            {formError ? (
              <div className="notice notice--bad" role="alert">
                <AlertCircle aria-hidden="true" />
                {formError}
              </div>
            ) : null}
            <TextField label="Email" type="email" autoComplete="email" inputMode="email" required registration={register('email')} error={errors.email?.message} />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              registration={register('password')}
              error={errors.password?.message}
            />
            <button type="submit" className="btn btn--lg btn--block" disabled={isSubmitting || !isValid}>
              {isSubmitting ? 'Signing in…' : 'Sign in'} <ArrowRight aria-hidden="true" />
            </button>
          </form>
          <p className="auth__alt">
            New here? <Link to={`/signup${params.get('next') ? `?next=${encodeURIComponent(params.get('next')!)}` : ''}`}>Create a visitor account</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
