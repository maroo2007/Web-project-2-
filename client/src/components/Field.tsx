import { useId, type ReactNode } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { AlertCircle } from 'lucide-react';

interface BaseProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
}

function useIds() {
  const id = useId();
  return { id, hintId: `${id}-hint`, errId: `${id}-err` };
}

function Shell({
  id,
  hintId,
  errId,
  label,
  error,
  hint,
  required,
  className,
  children,
}: BaseProps & { id: string; hintId: string; errId: string; children: ReactNode }) {
  return (
    <div className={`field ${className ?? ''}`}>
      <label className="field__label" htmlFor={id}>
        {label} {required ? <span className="req">(required)</span> : null}
      </label>
      {hint ? (
        <div className="field__hint" id={hintId}>
          {hint}
        </div>
      ) : null}
      {children}
      {error ? (
        <p className="field__error" id={errId} role="alert">
          <AlertCircle aria-hidden="true" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

function described(hint: unknown, error: unknown, hintId: string, errId: string) {
  return [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined;
}

type InputProps = BaseProps & {
  registration: UseFormRegisterReturn;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  inputMode?: 'text' | 'email' | 'numeric' | 'search';
  dir?: 'ltr' | 'rtl' | 'auto';
  maxLength?: number;
};

export function TextField({ registration, type = 'text', autoComplete, placeholder, inputMode, dir, maxLength, ...base }: InputProps) {
  const { id, hintId, errId } = useIds();
  return (
    <Shell {...base} id={id} hintId={hintId} errId={errId}>
      <input
        id={id}
        className="input"
        type={type}
        autoComplete={autoComplete}
        placeholder={placeholder}
        inputMode={inputMode}
        dir={dir}
        maxLength={maxLength}
        aria-invalid={base.error ? true : undefined}
        aria-required={base.required || undefined}
        aria-describedby={described(base.hint, base.error, hintId, errId)}
        {...registration}
      />
    </Shell>
  );
}

export function TextAreaField({ registration, placeholder, rows = 4, ...base }: BaseProps & { registration: UseFormRegisterReturn; placeholder?: string; rows?: number }) {
  const { id, hintId, errId } = useIds();
  return (
    <Shell {...base} id={id} hintId={hintId} errId={errId}>
      <textarea
        id={id}
        className="textarea"
        rows={rows}
        placeholder={placeholder}
        aria-invalid={base.error ? true : undefined}
        aria-required={base.required || undefined}
        aria-describedby={described(base.hint, base.error, hintId, errId)}
        {...registration}
      />
    </Shell>
  );
}

export function SelectField({
  registration,
  options,
  ...base
}: BaseProps & { registration: UseFormRegisterReturn; options: { value: string; label: string }[] }) {
  const { id, hintId, errId } = useIds();
  return (
    <Shell {...base} id={id} hintId={hintId} errId={errId}>
      <select
        id={id}
        className="select"
        aria-invalid={base.error ? true : undefined}
        aria-describedby={described(base.hint, base.error, hintId, errId)}
        {...registration}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Shell>
  );
}

/** Uncontrolled filter control used in filter bars (value lives in the URL). */
export function FilterInput({
  label,
  value,
  onChange,
  type = 'search',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="input" type={type} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
