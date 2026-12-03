// Client-side mirrors of the API's validation rules, used for real-time
// feedback while typing. The server still validates everything again.
export const rules = {
  email: (v) => (!v ? 'Enter your email address.' : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim()) ? null : 'Enter a valid email address, like name@example.com.'),
  password: (v) => {
    if (!v) return 'Choose a password.';
    if (v.length < 8) return `Use at least 8 characters (${8 - v.length} more).`;
    if (v.length > 72) return 'Use 72 characters or fewer.';
    if (!/[A-Za-z]/.test(v)) return 'Include at least one letter.';
    if (!/[0-9]/.test(v)) return 'Include at least one number.';
    return null;
  },
  loginPassword: (v) => (v ? null : 'Enter your password.'),
  displayName: (v) => {
    const t = (v || '').trim();
    if (t.length < 2) return 'Use at least 2 characters.';
    if (t.length > 40) return 'Use 40 characters or fewer.';
    return null;
  },
  required: (label) => (v) => (String(v ?? '').trim() ? null : `${label} is required.`),
  slug: (v) => (/^[a-z0-9-]{3,40}$/.test(v || '') ? null : 'Use 3-40 lowercase letters, numbers or dashes.'),
  artifactCode: (v) => (/^[A-Z0-9-]{3,20}$/.test((v || '').toUpperCase()) ? null : 'Use 3-20 letters, numbers or dashes, e.g. NVM-012.'),
  dateRange: (from, to) => (from && to && to < from ? 'The end date must be on or after the start date.' : null),
};

export function passwordStrength(v = '') {
  let score = 0;
  if (v.length >= 8) score++;
  if (v.length >= 12) score++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) score++;
  if (/[0-9]/.test(v)) score++;
  if (/[^A-Za-z0-9]/.test(v)) score++;
  return Math.min(4, score);
}
