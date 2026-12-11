import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SignUp from '../pages/SignUp';
import { renderAt, signInAs } from './utils';

jest.mock('../lib/socket', () => ({ useLive: () => undefined }));
// typing every field with userEvent takes a few seconds; leave room for a busy CI machine
jest.setTimeout(20000);

// master doc test 21
describe('Create account form', () => {
  beforeEach(() => signInAs(null));

  it('shows validation errors while typing and enables submit only when every field is valid', async () => {
    const user = userEvent.setup();
    renderAt(<SignUp />, { route: '/signup', path: '/signup' });
    const submit = screen.getByRole('button', { name: /create account/i });
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText(/display name/i), 'N');
    expect(await screen.findByText('Use at least 2 characters')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^email/i), 'nour@');
    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^password/i, { selector: 'input' }), 'short1');
    expect(await screen.findByText('Use at least 10 characters')).toBeInTheDocument();
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText(/display name/i), 'our');
    await user.type(screen.getByLabelText(/^email/i), 'example.test');
    await user.type(screen.getByLabelText(/^password/i, { selector: 'input' }), 'enough1234');
    await user.type(screen.getByLabelText(/confirm password/i), 'different99');
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(submit).toBeDisabled();

    await user.clear(screen.getByLabelText(/confirm password/i));
    await user.type(screen.getByLabelText(/confirm password/i), 'short1enough1234');
    await waitFor(() => expect(screen.queryByText('Passwords do not match')).not.toBeInTheDocument());
    await waitFor(() => expect(submit).toBeEnabled());
  });
});
