import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route } from 'react-router-dom';
import Login from '../pages/Login.jsx';
import Register from '../pages/Register.jsx';
import { renderWithProviders } from './renderWithProviders.jsx';

describe('real-time form validation', () => {
  it('shows an email error as soon as the field is left invalid, and clears it while typing', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />, { route: '/login', path: '/login' });
    const email = screen.getByLabelText('Email');
    await user.type(email, 'not-an-email');
    await user.tab();
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(email).toHaveAttribute('aria-invalid', 'true');
    await user.clear(email);
    await user.type(email, 'nour@example.com');
    expect(screen.queryByText(/enter a valid email address/i)).not.toBeInTheDocument();
    expect(email).not.toHaveAttribute('aria-invalid');
  });

  it('does not call the API when the login form is submitted empty', async () => {
    const user = userEvent.setup();
    const login = vi.fn();
    renderWithProviders(<Login />, { route: '/login', path: '/login', auth: { login } });
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('shows the server message when the credentials are wrong', async () => {
    const user = userEvent.setup();
    const login = vi.fn().mockRejectedValue(new Error('That email and password do not match.'));
    renderWithProviders(<Login />, { route: '/login', path: '/login', auth: { login } });
    await user.type(screen.getByLabelText('Email'), 'nour@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That email and password do not match.');
  });

  it('counts down the password rule and reports strength on the register form', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Register />, { route: '/register', path: '/register' });
    const password = screen.getByLabelText('Password');
    await user.type(password, 'abc');
    expect(screen.getByText('Use at least 8 characters (5 more).')).toBeInTheDocument();
    await user.type(password, 'defgh');
    expect(screen.getByText('Include at least one number.')).toBeInTheDocument();
    await user.type(password, '12');
    expect(screen.getByText(/(fair|good|strong) password/i)).toBeInTheDocument();
  });

  it('registers and sends the new visitor to their quests', async () => {
    const user = userEvent.setup();
    const register = vi.fn().mockResolvedValue({ id: 9, role: 'visitor' });
    renderWithProviders(<Register />, {
      route: '/register',
      path: '/register',
      auth: { register },
      extraRoutes: <Route path="/play" element={<p>Your quests page</p>} />,
    });
    await user.type(screen.getByLabelText('Display name'), 'Nour Hassan');
    await user.type(screen.getByLabelText('Email'), 'nour@example.com');
    await user.type(screen.getByLabelText('Password'), 'scarab2026');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(register).toHaveBeenCalledWith({ displayName: 'Nour Hassan', email: 'nour@example.com', password: 'scarab2026' }));
    expect(await screen.findByText('Your quests page')).toBeInTheDocument();
  });
});
