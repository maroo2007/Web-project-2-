import { FilterXSS } from 'xss';

// Strips every HTML tag from incoming strings. MuseQuest stores plain text only,
// so markup in a riddle, artifact description or display name is never kept.
const filter = new FilterXSS({ whiteList: {}, stripIgnoreTag: true, stripIgnoreTagBody: ['script', 'style'] });

export function cleanString(value) {
  return filter.process(value).trim();
}

function clean(value) {
  if (typeof value === 'string') return cleanString(value);
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = clean(v);
    return out;
  }
  return value;
}

// Passwords are hashed, never rendered, and may legitimately contain "<" or ">".
const SKIP = new Set(['password', 'currentPassword']);

export function sanitizeBody(req, _res, next) {
  if (req.body && typeof req.body === 'object') {
    for (const [k, v] of Object.entries(req.body)) {
      if (!SKIP.has(k)) req.body[k] = clean(v);
    }
  }
  next();
}
