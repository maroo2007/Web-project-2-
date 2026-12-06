import { API_URL } from './env';
import { useAuthStore, type SessionUser } from '../stores/authStore';
import { useUiStore } from '../stores/uiStore';

export class ApiError extends Error {
  status: number;
  code: string;
  details?: { path: string; message: string }[];
  constructor(status: number, code: string, message: string, details?: ApiError['details']) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  /** Skip the automatic refresh-and-retry on 401 (used by the auth calls themselves). */
  noRefresh?: boolean;
  signal?: AbortSignal;
}

const BASE = `${API_URL}/api/v1`;
const TIMEOUT_MS = 15_000;

export function buildQuery(q?: Query): string {
  if (!q) return '';
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '') continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : '';
}

let refreshing: Promise<string | null> | null = null;

/**
 * A "this browser had a session" flag, so a signed-out visit doesn't fire a refresh that
 * can only fail with 401. It holds no token; the refresh token stays in the httpOnly cookie.
 */
const HINT = 'mq_had_session';
export const sessionHint = {
  get: () => {
    try {
      return localStorage.getItem(HINT) === '1';
    } catch {
      return true;
    }
  },
  set: (on: boolean) => {
    try {
      if (on) localStorage.setItem(HINT, '1');
      else localStorage.removeItem(HINT);
    } catch {
      /* storage blocked: the app still works, it just always tries to refresh */
    }
  },
};

/** One refresh at a time; concurrent 401s wait for the same rotation. */
export function refreshSession(): Promise<string | null> {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetchWithRetry(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' }, false);
        if (!res.ok) {
          sessionHint.set(false);
          useAuthStore.getState().clear();
          return null;
        }
        const data = (await res.json()) as { accessToken: string; user: SessionUser };
        sessionHint.set(true);
        useAuthStore.getState().setSession(data.user, data.accessToken);
        return data.accessToken;
      } catch {
        useAuthStore.getState().clear();
        return null;
      } finally {
        window.setTimeout(() => {
          refreshing = null;
        }, 0);
      }
    })();
  }
  return refreshing;
}

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * Free-tier hosts sleep. A request that times out or cannot connect is retried
 * twice with backoff while the UI shows "waking up the server".
 */
async function fetchWithRetry(url: string, init: RequestInit, idempotent: boolean): Promise<Response> {
  const attempts = idempotent ? 3 : 1;
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    const ctrl = new AbortController();
    const outer = init.signal;
    const onAbort = () => ctrl.abort();
    outer?.addEventListener('abort', onAbort);
    const timer = window.setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { ...init, signal: ctrl.signal });
      if (i > 0) useUiStore.getState().setWaking(false);
      if (res.status === 502 || res.status === 503 || res.status === 504) {
        if (i < attempts - 1) {
          useUiStore.getState().setWaking(true);
          await sleep(1500 * (i + 1));
          continue;
        }
      }
      return res;
    } catch (err) {
      lastErr = err;
      if (outer?.aborted) throw err;
      if (i < attempts - 1) {
        useUiStore.getState().setWaking(true);
        await sleep(1500 * (i + 1));
      }
    } finally {
      window.clearTimeout(timer);
      outer?.removeEventListener('abort', onAbort);
    }
  }
  useUiStore.getState().setWaking(false);
  throw lastErr instanceof Error ? lastErr : new Error('Network error');
}

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const { method = 'GET', body, query, noRefresh, signal } = opts;
  const send = async (token: string | null) => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    if (token) headers.Authorization = `Bearer ${token}`;
    return fetchWithRetry(
      `${BASE}${path}${buildQuery(query)}`,
      { method, headers, body: payload, credentials: 'include', signal },
      method === 'GET',
    );
  };

  let res: Response;
  try {
    res = await send(useAuthStore.getState().accessToken);
  } catch {
    throw new ApiError(0, 'NETWORK', 'We could not reach the server. Check your connection and try again.');
  }

  if (res.status === 401 && !noRefresh) {
    const fresh = await refreshSession();
    if (fresh) res = await send(fresh);
  }

  if (res.status === 204) return undefined as T;
  const isJson = res.headers.get('content-type')?.includes('application/json');
  // a JSON API that answers with something else (an HTML page from a proxy or a host that
  // doesn't know the route) is treated as an outage, not handed to the page as data
  if (res.ok && !isJson) throw new ApiError(502, 'BAD_RESPONSE', 'The server sent an unexpected answer. Try again in a moment.');
  const data = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    const e = (isJson && (data as { error?: { code: string; message: string; details?: ApiError['details'] } }).error) || {
      code: 'HTTP_' + res.status,
      // an error that isn't our JSON comes from a proxy or host in front of the API
      message:
        res.status === 429
          ? 'Too many attempts, try again in a few minutes.'
          : isJson
            ? 'Something went wrong on our side.'
            : 'The server isn’t answering right now. Try again in a minute.',
    };
    // a 404 from a sleeping or missing host isn't "this museum doesn't exist": report it as 503
    throw new ApiError(isJson ? res.status : 503, e.code, e.message, e.details);
  }
  return data as T;
}

/** Downloads an authenticated file (CSV reports) through a blob link. */
export async function download(path: string, filename: string): Promise<void> {
  const token = useAuthStore.getState().accessToken;
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new ApiError(res.status, 'DOWNLOAD_FAILED', 'The file is not ready yet.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function errorMessage(err: unknown, fallback = 'Something went wrong. Try again.'): string {
  if (err instanceof ApiError) return err.message || fallback;
  return fallback;
}
