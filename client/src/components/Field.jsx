import { AlertCircle, Check } from 'lucide-react';

// Labelled input with live validation feedback wired to aria-invalid/aria-describedby.
export function Field({ label, help, error, okText, as = 'input', children, inputProps, ...props }) {
  const Comp = as;
  const id = inputProps?.id || props.id;
  const describedBy = [help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <Comp className="input" aria-invalid={error ? 'true' : undefined} aria-describedby={describedBy} {...inputProps} {...props}>
        {children}
      </Comp>
      {help && !error && (
        <span className="help" id={`${id}-help`}>
          {help}
        </span>
      )}
      {error ? (
        <span className="error" id={`${id}-error`} role="alert">
          <AlertCircle size={14} aria-hidden="true" /> {error}
        </span>
      ) : (
        okText && (
          <span className="ok">
            <Check size={14} aria-hidden="true" style={{ display: 'inline', verticalAlign: '-2px' }} /> {okText}
          </span>
        )
      )}
    </div>
  );
}
