import { AlertTriangle, RotateCw } from 'lucide-react';
import { ScarabMark } from './Logo.jsx';

export function PageLoader({ label = 'Loading' }) {
  return (
    <div className="state state-loading" role="status" aria-live="polite">
      <ScarabMark className="state-scarab" />
      <span>{label}…</span>
    </div>
  );
}

export function InlineLoader({ label = 'Loading' }) {
  return (
    <div className="inline-loader" role="status" aria-live="polite">
      <span className="dot-pulse" aria-hidden="true" />
      {label}…
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'That did not load' }) {
  return (
    <div className="state state-error" role="alert">
      <AlertTriangle aria-hidden="true" />
      <h3>{title}</h3>
      <p>{error?.message || 'Check your connection and try again.'}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RotateCw aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="state state-empty">
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}
