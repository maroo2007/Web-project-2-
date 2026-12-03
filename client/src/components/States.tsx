import type { ReactNode } from 'react';
import { AlertTriangle, Compass, RotateCw } from 'lucide-react';
import { errorMessage } from '../lib/api';

export function Skeleton({ h = 16, w = '100%', night = false, className = '' }: { h?: number | string; w?: number | string; night?: boolean; className?: string }) {
  return <div className={`skeleton ${night ? 'skeleton--night' : ''} ${className}`} style={{ height: h, width: w }} aria-hidden="true" />;
}

export function LoadingBlock({ lines = 4, label = 'Loading' }: { lines?: number; label?: string }) {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{label}…</span>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton skel-line" style={{ width: `${92 - ((i * 17) % 40)}%` }} aria-hidden="true" />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'This did not load' }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <div className="state state--bad" role="alert">
      <AlertTriangle className="state__icon" aria-hidden="true" />
      <h3>{title}</h3>
      <p>{errorMessage(error, 'The request failed. Check your connection and try again.')}</p>
      {onRetry ? (
        <button type="button" className="btn btn--quiet btn--sm" onClick={onRetry}>
          <RotateCw aria-hidden="true" /> Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, children, action, icon }: { title: string; children?: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="state">
      {icon ?? <Compass className="state__icon" aria-hidden="true" />}
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
      {action}
    </div>
  );
}
