import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import type { Session, User } from '@supabase/supabase-js';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import i18n from '../../i18n';

const holder: { client: unknown } = { client: null };

vi.mock('../../lib/supabase', () => ({
  get supabase() {
    return holder.client;
  },
  get isSupabaseConfigured() {
    return holder.client !== null;
  },
}));

const user = { id: 'user-1', email: 'kid@example.com' } as User;
const session = { user } as Session;
const t = (key: string, options?: Record<string, unknown>) => i18n.t(key, options) as string;

function configure(rpc: ReturnType<typeof vi.fn>, signedIn = true) {
  const auth = {
    getSession: vi.fn().mockResolvedValue({ data: { session: signedIn ? session : null }, error: null }),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signOut: vi.fn().mockResolvedValue({ error: null }),
  };
  holder.client = { auth, rpc };
  return auth;
}

async function renderAccount() {
  const { AccountPage } = await import('../../pages/AccountPage');
  const result = renderWithProviders(<AccountPage />, ['/account']);
  await act(async () => {});
  return result;
}

function startDelete() {
  fireEvent.click(screen.getByRole('button', { name: t('legal.deleteAccount.start') }));
}

function typeWord(word: string) {
  fireEvent.change(screen.getByLabelText(t('legal.deleteAccount.confirmLabel')), { target: { value: word } });
}

beforeEach(() => {
  holder.client = null;
  localStorage.clear();
});

afterEach(async () => {
  vi.restoreAllMocks();
  await resetLanguage();
});

describe('delete my account', () => {
  it('is not offered to a guest', async () => {
    configure(vi.fn(), false);
    await renderAccount();
    expect(screen.queryByText(t('legal.deleteAccount.title'))).not.toBeInTheDocument();
  });

  it('needs a second step and the confirmation word before anything is deleted', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    configure(rpc);
    await renderAccount();

    expect(screen.getByText(t('legal.deleteAccount.intro'))).toBeInTheDocument();
    startDelete();
    const confirm = screen.getByRole('button', { name: t('legal.deleteAccount.confirmAction') });
    expect(confirm).toBeDisabled();
    typeWord('nope');
    expect(confirm).toBeDisabled();
    expect(rpc).not.toHaveBeenCalled();

    // Cancelling returns to the first step without calling the server.
    fireEvent.click(screen.getByRole('button', { name: t('legal.deleteAccount.cancel') }));
    expect(screen.getByRole('button', { name: t('legal.deleteAccount.start') })).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('calls the delete function, signs out, clears local user data and confirms', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    const auth = configure(rpc);
    localStorage.setItem('mathematico-decimal-mockexam-user-1', '[]');
    await renderAccount();
    startDelete();
    typeWord(t('legal.deleteAccount.confirmWord'));
    fireEvent.click(screen.getByRole('button', { name: t('legal.deleteAccount.confirmAction') }));

    expect(await screen.findByText(t('legal.deleteAccount.done'))).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith('delete_my_account');
    expect(auth.signOut).toHaveBeenCalled();
    expect(localStorage.getItem('mathematico-decimal-mockexam-user-1')).toBeNull();
    expect(screen.getByLabelText(t('auth.email'))).toBeInTheDocument();
  });

  it('works with the English confirmation word too', async () => {
    await useLanguage('en');
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
    configure(rpc);
    await renderAccount();
    startDelete();
    typeWord('delete');
    fireEvent.click(screen.getByRole('button', { name: t('legal.deleteAccount.confirmAction') }));
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('delete_my_account'));
  });

  it('keeps the user signed in and local data intact, with a translated error, when the server fails', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'permission denied for function' } });
    const auth = configure(rpc);
    localStorage.setItem('mathematico-decimal-mockexam-user-1', '[]');
    await renderAccount();
    startDelete();
    typeWord(t('legal.deleteAccount.confirmWord'));
    fireEvent.click(screen.getByRole('button', { name: t('legal.deleteAccount.confirmAction') }));

    expect(await screen.findByText(t('legal.deleteAccount.error'))).toBeInTheDocument();
    expect(screen.queryByText('permission denied for function')).not.toBeInTheDocument();
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(localStorage.getItem('mathematico-decimal-mockexam-user-1')).toBe('[]');
    expect(screen.getByText('kid@example.com')).toBeInTheDocument();
  });

  it('treats a thrown network error as a failure too', async () => {
    const auth = configure(vi.fn().mockRejectedValue(new Error('offline')));
    await renderAccount();
    startDelete();
    typeWord(t('legal.deleteAccount.confirmWord'));
    fireEvent.click(screen.getByRole('button', { name: t('legal.deleteAccount.confirmAction') }));
    expect(await screen.findByText(t('legal.deleteAccount.error'))).toBeInTheDocument();
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

describe('privacy and terms pages', () => {
  it.each(['he', 'en'] as const)('render the draft note, placeholders and no raw keys in %s', async (language) => {
    await useLanguage(language);
    const { PrivacyPage, TermsPage } = await import('../../pages/LegalPages');
    for (const Page of [PrivacyPage, TermsPage]) {
      const { container, unmount } = renderWithProviders(<Page />);
      expect(screen.getByRole('note')).toHaveTextContent(t('legal.draftNote'));
      expect(container.textContent).toContain(language === 'he' ? '[נא להשלים:' : '[Please complete:');
      expect(container.textContent).not.toMatch(/legal\.|auth\./);
      expect(container.querySelectorAll('.legal-section').length).toBeGreaterThan(4);
      unmount();
    }
  });
});
