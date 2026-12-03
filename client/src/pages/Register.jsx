import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../auth/AuthContext.jsx';
import { Field } from '../components/Field.jsx';
import { useForm } from '../lib/useForm.js';
import { passwordStrength, rules } from '../lib/validators.js';

const validators = { displayName: rules.displayName, email: rules.email, password: rules.password };
const STRENGTH = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];

export default function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useForm({ displayName: '', email: '', password: '' }, validators);
  const strength = passwordStrength(form.values.password);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const onSubmit = form.handleSubmit(async (values) => {
    setBusy(true);
    setError('');
    try {
      await register(values);
      navigate('/play', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  });

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Start your quest</h1>
        <p className="muted">Create a free visitor account to save your progress, badges and place on the leaderboard.</p>
        <form onSubmit={(e) => onSubmit(e).catch(() => {})} noValidate className="stack">
          <Field
            label="Display name"
            help="Shown on the leaderboard."
            inputProps={{ ...form.field('displayName'), autoComplete: 'nickname', maxLength: 40, required: true }}
            error={form.visibleError('displayName')}
          />
          <Field label="Email" inputProps={{ ...form.field('email'), type: 'email', autoComplete: 'email', required: true }} error={form.visibleError('email')} />
          <Field
            label="Password"
            help="At least 8 characters, with a letter and a number."
            inputProps={{ ...form.field('password'), type: 'password', autoComplete: 'new-password', required: true }}
            error={form.visibleError('password')}
            okText={form.values.password && !form.errors.password ? `${STRENGTH[strength]} password` : null}
          />
          {form.values.password && (
            <div className="strength" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={i < strength ? `on s${strength}` : ''} />
              ))}
            </div>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Creating your account…' : 'Create account'}
          </button>
        </form>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
