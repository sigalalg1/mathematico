import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { renderWithProviders } from '../../../test/testUtils';
import { PrimaryProfilePage } from '../PrimaryProfilePage';
import { PrimarySignInLink } from '../../../components/primary/PrimaryHeaderNav';
import type { AuthContextValue } from '../../../auth/authContextValue';

const auth = vi.hoisted(() => ({ current: {} as Partial<AuthContextValue> }));
vi.mock('../../../auth/useAuth', () => ({ useAuth: () => auth.current }));

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

function routes() {
  return (
    <>
      <Routes>
        <Route path="/profile" element={<PrimaryProfilePage />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  auth.current = { user: null, isConfigured: true, signOut: vi.fn().mockResolvedValue({ error: null }) };
});

describe('header sign in link', () => {
  it('is shown to a guest when accounts exist and links to /account', () => {
    renderWithProviders(<PrimarySignInLink />, ['/home']);
    expect(screen.getByTestId('header-signin')).toHaveAttribute('href', '/account');
    expect(screen.getByTestId('header-signin')).toHaveTextContent('התחברות');
  });

  it('is not shown when signed in', () => {
    auth.current = { ...auth.current, user: { email: 'a@b.co' } as AuthContextValue['user'] };
    renderWithProviders(<PrimarySignInLink />, ['/home']);
    expect(screen.queryByTestId('header-signin')).not.toBeInTheDocument();
  });

  it('is not shown when accounts are not configured', () => {
    auth.current = { ...auth.current, isConfigured: false };
    renderWithProviders(<PrimarySignInLink />, ['/home']);
    expect(screen.queryByTestId('header-signin')).not.toBeInTheDocument();
  });
});

describe('profile account card', () => {
  it('guest: explains guest practice and offers sign in and sign up', () => {
    renderWithProviders(routes(), ['/profile']);
    expect(screen.getByText('אתם מתאמנים כאורחים במכשיר הזה')).toBeInTheDocument();
    expect(screen.getByTestId('profile-signin')).toHaveAttribute('href', '/account');
    expect(screen.getByTestId('profile-signup')).toHaveAttribute('href', '/account?mode=signUp');
    expect(screen.queryByTestId('profile-signout')).not.toBeInTheDocument();
  });

  it('not configured: shows the calm unavailable note, no buttons', () => {
    auth.current = { ...auth.current, isConfigured: false };
    renderWithProviders(routes(), ['/profile']);
    expect(screen.getByTestId('profile-account-unavailable')).toBeInTheDocument();
    expect(screen.queryByTestId('profile-signin')).not.toBeInTheDocument();
  });

  it('signed in: shows the email and signing out goes to /home', async () => {
    auth.current = { ...auth.current, user: { email: 'noa@example.com' } as AuthContextValue['user'] };
    renderWithProviders(routes(), ['/profile']);
    expect(screen.getByTestId('profile-account-email')).toHaveTextContent('noa@example.com');
    expect(screen.queryByTestId('profile-signin')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('profile-signout'));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/home'));
    expect(auth.current.signOut).toHaveBeenCalledTimes(1);
  });

  it('signed in: a failed sign out stays on the page and shows an error', async () => {
    auth.current = { user: { email: 'noa@example.com' } as AuthContextValue['user'], isConfigured: true, signOut: vi.fn().mockResolvedValue({ error: 'unexpected' }) };
    renderWithProviders(routes(), ['/profile']);
    fireEvent.click(screen.getByTestId('profile-signout'));
    expect(await screen.findByTestId('profile-signout-error')).toBeInTheDocument();
    expect(screen.getByTestId('where')).toHaveTextContent('/profile');
  });
});
