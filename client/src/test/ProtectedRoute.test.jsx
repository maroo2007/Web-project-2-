import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { ProtectedRoute } from '../auth/ProtectedRoute.jsx';
import { renderWithProviders } from './renderWithProviders.jsx';

const guarded = (roles) => (
  <ProtectedRoute roles={roles}>
    <p>Secret dashboard</p>
  </ProtectedRoute>
);
const landing = [
  <Route key="login" path="/login" element={<p>Sign-in page</p>} />,
  <Route key="play" path="/play" element={<p>Visitor home</p>} />,
  <Route key="admin" path="/admin" element={<p>Admin home</p>} />,
];

describe('ProtectedRoute (client-side route guard)', () => {
  it('sends anonymous visitors to the sign-in page', () => {
    renderWithProviders(guarded(['curator']), { route: '/dashboard', path: '/dashboard', extraRoutes: landing });
    expect(screen.getByText('Sign-in page')).toBeInTheDocument();
    expect(screen.queryByText('Secret dashboard')).not.toBeInTheDocument();
  });

  it('sends a signed-in user without the right role to their own home', () => {
    renderWithProviders(guarded(['curator', 'super_admin']), {
      route: '/dashboard',
      path: '/dashboard',
      extraRoutes: landing,
      auth: { user: { id: 1, role: 'visitor', displayName: 'Nour' } },
    });
    expect(screen.getByText('Visitor home')).toBeInTheDocument();
  });

  it('renders the page for an allowed role', () => {
    renderWithProviders(guarded(['curator', 'super_admin']), {
      route: '/dashboard',
      path: '/dashboard',
      extraRoutes: landing,
      auth: { user: { id: 2, role: 'curator', displayName: 'Yasmin' } },
    });
    expect(screen.getByText('Secret dashboard')).toBeInTheDocument();
  });

  it('shows a loader while the session is still being checked', () => {
    renderWithProviders(guarded(), { route: '/play', path: '/play', auth: { status: 'loading' } });
    expect(screen.getByRole('status')).toHaveTextContent(/checking your session/i);
  });
});
