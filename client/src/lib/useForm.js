import { useCallback, useMemo, useState } from 'react';

// Small form hook with real-time validation: a field shows its error once it
// has been touched (blurred or edited after a first submit), and updates on
// every keystroke from then on. Server field errors are merged in on submit.
export function useForm(initial, validators) {
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const errors = useMemo(() => {
    const out = {};
    for (const [name, check] of Object.entries(validators)) {
      const msg = check(values[name], values);
      if (msg) out[name] = msg;
    }
    return out;
  }, [values, validators]);

  const set = useCallback((name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    setServerErrors((e) => ({ ...e, [name]: undefined }));
  }, []);

  const field = (name) => ({
    name,
    id: `f-${name}`,
    value: values[name] ?? '',
    onChange: (e) => {
      set(name, e.target.type === 'checkbox' ? e.target.checked : e.target.value);
      setTouched((t) => (t[name] ? t : { ...t, [name]: true }));
    },
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
  });

  const visibleError = (name) => serverErrors[name] || ((touched[name] || submitted) && errors[name]) || null;

  const handleSubmit = (fn) => async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length) return;
    try {
      await fn(values);
    } catch (err) {
      if (err?.fields) setServerErrors(err.fields);
      throw err;
    }
  };

  return { values, set, setValues, field, errors, visibleError, handleSubmit, isValid: !Object.keys(errors).length, touched };
}
