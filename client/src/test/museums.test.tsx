import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Museums from '../pages/Museums';
import { mockApi, renderAt, signInAs } from './utils';

jest.mock('../lib/socket', () => ({ useLive: () => undefined }));

const museum = {
  id: 'm1',
  name: 'Grand Egyptian Museum',
  slug: 'grand-egyptian-museum',
  city: 'Giza',
  description: 'The largest archaeological museum in the world.',
  coverUrl: null,
  questCount: 3,
  artifactCount: 26,
  createdAt: '2026-01-01T00:00:00Z',
};

// master doc test 25
describe('Museums directory', () => {
  beforeEach(() => signInAs(null));

  it('sends search and city filters to the API and keeps them in the URL', async () => {
    const user = userEvent.setup();
    const calls = mockApi({
      'GET /museums/cities': () => ({ data: ['Cairo', 'Giza'] }),
      'GET /museums': () => ({ data: [museum], meta: { page: 1, pageSize: 12, total: 1, totalPages: 1 } }),
    });
    renderAt(<Museums />, { route: '/museums', path: '/museums' });
    expect(await screen.findByRole('heading', { name: 'Grand Egyptian Museum' })).toBeInTheDocument();

    await user.selectOptions(await screen.findByLabelText('City'), 'Giza');
    await user.type(screen.getByLabelText(/search museums by name/i), 'grand');

    await waitFor(() => {
      const last = calls.filter((c) => c.url.pathname === '/api/v1/museums').at(-1)!;
      expect(last.url.searchParams.get('city')).toBe('Giza');
      expect(last.url.searchParams.get('q')).toBe('grand');
      expect(last.url.searchParams.get('pageSize')).toBe('12');
    });
    const loc = screen.getByTestId('location').textContent!;
    expect(loc).toContain('city=Giza');
    expect(loc).toContain('q=grand');
  });

  it('shows an empty state with a way out when nothing matches', async () => {
    mockApi({
      'GET /museums/cities': () => ({ data: [] }),
      'GET /museums': () => ({ data: [], meta: { page: 1, pageSize: 12, total: 0, totalPages: 0 } }),
    });
    renderAt(<Museums />, { route: '/museums?q=zzz', path: '/museums' });
    expect(await screen.findByText('No museums match')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  });
});
