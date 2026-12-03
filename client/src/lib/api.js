// Thin fetch wrapper for the MuseQuest REST API.
// - Sends cookies (the session lives in HTTP-only cookies, never in JS).
// - On a 401 it tries one silent refresh (rotating the refresh token) and retries.
// - Throws ApiError with the server's message and field errors.

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || `Request failed (${status})`);
    this.status = status;
    this.code = body?.error?.code;
    this.fields = body?.error?.details?.fields || {};
  }
}

let refreshing = null;
function refreshSession() {
  refreshing ??= fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => setTimeout(() => (refreshing = null), 0));
  return refreshing;
}

async function request(method, path, { body, query, signal, retry = true } = {}) {
  const url = new URL(`/api/v1${path}`, window.location.origin);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    }
  }
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    signal,
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  const hasSession = document.cookie.split('; ').some((c) => c.startsWith('mq_session='));
  if (res.status === 401 && retry && hasSession && !/^\/auth\/(login|register|refresh|logout)/.test(path)) {
    if (await refreshSession()) return request(method, path, { body, query, signal, retry: false });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const api = {
  get: (path, query, opts) => request('GET', path, { query, ...opts }),
  post: (path, body) => request('POST', path, { body }),
  put: (path, body) => request('PUT', path, { body }),
  patch: (path, body) => request('PATCH', path, { body }),
  del: (path) => request('DELETE', path),
};
