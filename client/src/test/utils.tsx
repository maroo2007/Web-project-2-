import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useAuthStore, type SessionUser } from '../stores/authStore';


export function makeUser(role: SessionUser['role'], extra: Partial<SessionUser> = {}): SessionUser {
  return {
    id: `u-${role}`,
    displayName: role === 'VISITOR' ? 'Nour' : 'Staff Member',
    email: `${role.toLowerCase()}@example.test`,
    role,
    isActive: true,
    createdAt: '2026-11-01T10:00:00Z',
    museums: [],
    ...extra,
  };
}

export function signInAs(user: SessionUser | null) {
  if (user) useAuthStore.setState({ user, accessToken: 'test-token', status: 'ready' });
  else useAuthStore.setState({ user: null, accessToken: null, status: 'ready' });
}

/** Shows the current URL so tests can assert redirects and query strings. */
export function LocationProbe() {
  const loc = useLocation();
  return <output data-testid="location">{loc.pathname + loc.search}</output>;
}

export function renderAt(ui: ReactElement, { route = '/', path = '*' }: { route?: string; path?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path={path} element={ui} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

type Handler = (url: URL, init: RequestInit) => unknown | Promise<unknown>;

/** jsdom has no Response class, so tests use this small stand-in. */
export function fakeResponse(body: unknown, status = 200) {
  const text = JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (h: string) => (h.toLowerCase() === 'content-type' ? 'application/json' : null) },
    json: async () => JSON.parse(text),
    text: async () => text,
    __fake: true,
  };
}

/** Routes fetch calls to handlers by "METHOD /path"; returns the list of calls. */
export function mockApi(routes: Record<string, Handler>) {
  const calls: { url: URL; init: RequestInit }[] = [];
  globalThis.fetch = jest.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    calls.push({ url, init });
    const key = `${init.method ?? 'GET'} ${url.pathname.replace('/api/v1', '')}`;
    const match = Object.entries(routes).find(([k]) => new RegExp(`^${k}$`).test(key));
    if (!match) return fakeResponse({ error: { code: 'NOT_FOUND', message: key } }, 404);
    const body = await match[1](url, init);
    if (body && typeof body === 'object' && '__fake' in body) return body;
    return fakeResponse(body);
  }) as unknown as typeof fetch;
  return calls;
}
