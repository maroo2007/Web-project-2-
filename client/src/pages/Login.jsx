import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../auth/AuthContext.jsx';
import { Field } from '../components/Field.jsx';
import { useForm } from '../lib/useForm.js';
import { rules } from '../lib/validators.js';

const validators = { email: rules.email, password: rules.loginPassword };

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useForm({ email: '', password: '' }, validators);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    setBusy(true);
    setError('');
    try {
      const me = await login(email, password);
      navigate(location.state?.from || homeFor(me), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  });

  return (
    <div className="auth-page">
      <div className="auth-card">
        <h1>Sign in</h1>
        <p className="muted">Visitors, curators and administrators all sign in here.</p>
        <form onSubmit={(e) => onSubmit(e).catch(() => {})} noValidate className="stack">
          <Field label="Email" inputProps={{ ...form.field('email'), type: 'email', autoComplete: 'email', required: true }} error={form.visibleError('email')} />
          <Field label="Password" inputProps={{ ...form.field('password'), type: 'password', autoComplete: 'current-password', required: true }} error={form.visibleError('password')} />
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
          New here? <Link to="/register">Create a visitor account</Link>
        </p>
      </div>
    </div>
  );
}
