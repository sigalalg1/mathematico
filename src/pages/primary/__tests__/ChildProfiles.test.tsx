import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import i18n from '../../../i18n';
import { PrimaryProfilePage } from '../PrimaryProfilePage';
import { ProfileMenu as PrimaryUserChip } from '../../../components/primary/ProfileMenu';
import { AuthContext, type AuthContextValue } from '../../../auth/authContextValue';
import { CHILDREN_METADATA_KEY, MAIN_CHILD_ID, readActiveChildId } from '../../../profile/childProfiles';
import { foxStorageKey } from '../../../wardrobe/foxStore';
import { useFox } from '../../../wardrobe/useFox';
import { useLocalProfileId } from '../../../profile/useChildProfiles';
import { readLastChoices, writeLastChoices } from '../../../topicsPicker/lastChoices';

const auth = vi.hoisted(() => ({ current: {} as Partial<AuthContextValue> }));
vi.mock('../../../auth/useAuth', () => ({ useAuth: () => auth.current }));

const db = vi.hoisted(() => ({
  updateUser: vi.fn(),
  getUser: vi.fn(),
}));
vi.mock('../../../lib/supabase', () => ({ supabase: { auth: { updateUser: db.updateUser, getUser: db.getUser } } }));

function makeUser(metadata: Record<string, unknown>) {
  return { id: 'u1', email: 'parent@example.com', user_metadata: metadata } as unknown as NonNullable<AuthContextValue['user']>;
}

function setAuth(user: AuthContextValue['user']) {
  auth.current = { user, isConfigured: true, signOut: vi.fn().mockResolvedValue({ error: null }) };
}

function Foxy() {
  const fox = useFox();
  return <div data-testid="fox-scope">{fox.scope}</div>;
}

function renderPage() {
  const value = auth.current as AuthContextValue;
  return render(
    <I18nextProvider i18n={i18n}>
      <AuthContext.Provider value={value}>
        <MemoryRouter initialEntries={['/profile']}>
          <PrimaryUserChip />
          <Foxy />
          <Routes>
            <Route path="/profile" element={<PrimaryProfilePage />} />
            <Route path="*" element={null} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </I18nextProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  db.updateUser.mockReset().mockResolvedValue({ error: null });
  db.getUser.mockReset().mockResolvedValue({ data: { user: null } });
});

function LocalId() {
  return <div data-testid="local-id">{useLocalProfileId() ?? 'guest'}</div>;
}

describe('local picks follow the active child', () => {
  const meta = { [CHILDREN_METADATA_KEY]: { v: 1, children: [{ id: MAIN_CHILD_ID, name: 'נועה', grade: null }, { id: 'k1', name: 'דני', grade: null }], removed: [] } };
  const at = (user: AuthContextValue['user']) =>
    render(
      <AuthContext.Provider value={{ user } as AuthContextValue}>
        <LocalId />
      </AuthContext.Provider>,
    );

  it('guest: null id (the old guest key); first child: the user id (the old key); other child: its own key', () => {
    at(null).unmount();
    expect(readLastChoices(null)).toBeNull();
    const first = at(makeUser(meta));
    expect(screen.getByTestId('local-id')).toHaveTextContent(/^u1$/);
    first.unmount();
    localStorage.setItem('mathematico-active-child:u1', 'k1');
    at(makeUser(meta));
    expect(screen.getByTestId('local-id')).toHaveTextContent('u1:child:k1');
  });

  it('a pick written for one child is not seen by another, and guests keep working', () => {
    const choice = { gradeId: 4, topicId: 'multiplication', activityId: 'x', count: 5, difficulties: {} } as never;
    writeLastChoices('u1:child:k1', choice);
    expect(readLastChoices('u1')).toBeNull();
    writeLastChoices(null, choice);
    expect(readLastChoices(null)).not.toBeNull();
  });
});

describe('guest', () => {
  it('sees no child profiles and the guest scope', () => {
    setAuth(null);
    renderPage();
    expect(screen.queryByTestId('children-card')).not.toBeInTheDocument();
    expect(screen.getByTestId('fox-scope')).toHaveTextContent('guest');
    expect(screen.getByTestId('profile-nickname')).toBeInTheDocument();
  });
});

describe('signed-in parent', () => {
  it('an old single-profile account shows one child (named from the nickname) on the legacy fox scope, and the email', () => {
    setAuth(makeUser({ profile_settings: { nickname: 'נועה' } }));
    renderPage();
    expect(screen.getByTestId(`child-chip-${MAIN_CHILD_ID}`)).toHaveTextContent('נועה');
    expect(screen.getByTestId(`child-chip-${MAIN_CHILD_ID}`)).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('fox-scope')).toHaveTextContent('user:u1');
    expect(screen.getByTestId('profile-account-email')).toHaveTextContent('parent@example.com');
    expect(screen.queryByTestId('child-remove')).not.toBeInTheDocument();
    expect(screen.getByTestId('profile-nickname')).toHaveValue('נועה');
  });

  it('adds a child with a grade: saved in the account metadata, nothing else touched', async () => {
    setAuth(makeUser({ consent: { v: 1 }, profile_settings: { nickname: 'נועה' } }));
    renderPage();
    fireEvent.click(screen.getByTestId('child-add'));
    fireEvent.change(screen.getByTestId('child-add-name'), { target: { value: 'דני' } });
    fireEvent.change(screen.getByTestId('child-add-grade'), { target: { value: '2' } });
    fireEvent.click(screen.getByTestId('child-add-submit'));
    await waitFor(() => expect(screen.getByTestId('child-status')).toHaveTextContent('הפרופיל נוסף'));
    const data = db.updateUser.mock.calls[0][0].data;
    expect(data[CHILDREN_METADATA_KEY].children).toHaveLength(2);
    expect(data[CHILDREN_METADATA_KEY].children[1]).toMatchObject({ name: 'דני', grade: 2 });
    expect(data.consent).toBeUndefined();
    expect(screen.getAllByRole('button', { name: /דני/ }).length).toBeGreaterThan(0);
  });

  it('rejects an empty and a duplicate name with calm messages, and writes nothing', async () => {
    setAuth(makeUser({ profile_settings: { nickname: 'נועה' } }));
    renderPage();
    fireEvent.click(screen.getByTestId('child-add'));
    fireEvent.click(screen.getByTestId('child-add-submit'));
    await waitFor(() => expect(screen.getByTestId('child-status')).toHaveTextContent('כדאי לכתוב שם או כינוי.'));
    fireEvent.change(screen.getByTestId('child-add-name'), { target: { value: 'נועה' } });
    fireEvent.click(screen.getByTestId('child-add-submit'));
    await waitFor(() => expect(screen.getByTestId('child-status')).toHaveTextContent('כבר יש פרופיל בשם הזה.'));
    expect(db.updateUser).not.toHaveBeenCalled();
  });

  it('a failed save shows the try-again message and keeps the form', async () => {
    db.updateUser.mockResolvedValue({ error: { message: 'offline' } });
    setAuth(makeUser({}));
    renderPage();
    fireEvent.click(screen.getByTestId('child-add'));
    fireEvent.change(screen.getByTestId('child-add-name'), { target: { value: 'דני' } });
    fireEvent.click(screen.getByTestId('child-add-submit'));
    await waitFor(() => expect(screen.getByTestId('child-status')).toHaveTextContent('לא הצלחנו לשמור'));
    expect(screen.getByTestId('child-add-form')).toBeInTheDocument();
  });

  it('switching changes the active child, the fox scope and the header name; each child keeps its own fox', async () => {
    setAuth(
      makeUser({
        [CHILDREN_METADATA_KEY]: { v: 1, children: [{ id: MAIN_CHILD_ID, name: 'נועה', grade: null }, { id: 'k1', name: 'דני', grade: 4 }], removed: [] },
      }),
    );
    renderPage();
    expect(screen.getByTestId('user-chip')).toHaveTextContent('נועה');
    fireEvent.click(screen.getByTestId('child-chip-k1'));
    await waitFor(() => expect(screen.getByTestId('fox-scope')).toHaveTextContent('user:u1:child:k1'));
    expect(readActiveChildId('u1')).toBe('k1');
    expect(screen.getByTestId('user-chip')).toHaveTextContent('דני');
    expect(screen.getByTestId('child-chip-k1')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('profile-nickname')).toHaveValue('דני');
    expect((screen.getByTestId('profile-grade') as HTMLSelectElement).value).toBe('4');
    fireEvent.click(screen.getByTestId(`child-chip-${MAIN_CHILD_ID}`));
    await waitFor(() => expect(screen.getByTestId('fox-scope')).toHaveTextContent(/^user:u1$/));
  });

  it('the header menu lists the children with their own fox and switches between them', async () => {
    localStorage.setItem('mathematico-fox:v1:user:u1:child:k1', JSON.stringify({ v: 2, count: 0, earned: 1000, spent: 0, granted: true, day: '', dayEarned: 0, owned: ['top-hat'], look: { head: 'top-hat' }, dance: 'random', counted: [] }));
    setAuth(
      makeUser({
        [CHILDREN_METADATA_KEY]: { v: 1, children: [{ id: MAIN_CHILD_ID, name: 'נועה', grade: null }, { id: 'k1', name: 'דני', grade: 4 }], removed: [] },
      }),
    );
    renderPage();
    const chip = screen.getByTestId('user-chip');
    expect(chip).toHaveAttribute('aria-haspopup', 'menu');
    expect(screen.getByTestId('user-chip-signed-in')).toBeInTheDocument();
    fireEvent.click(chip);
    const menu = screen.getByRole('menu', { name: 'החלפת פרופיל' });
    const items = within(menu).getAllByRole('menuitemradio');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('נועה');
    expect(items[0]).toHaveAttribute('aria-checked', 'true');
    expect(items[1]).toHaveTextContent('דני');
    expect(items[1]).toHaveTextContent("כיתה ד'");
    // Each child shows their own fox: דני wears the top hat.
    expect(items[1].querySelector('img[src*="top-hat"]')).not.toBeNull();
    expect(items[0].querySelector('img[src*="top-hat"]')).toBeNull();
    expect(within(menu).getByTestId('user-menu-profile')).toHaveAttribute('href', '/profile');
    fireEvent.click(items[1]);
    await waitFor(() => expect(screen.getByTestId('fox-scope')).toHaveTextContent('user:u1:child:k1'));
    expect(readActiveChildId('u1')).toBe('k1');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByTestId('user-chip')).toHaveTextContent('דני');
    expect(screen.getByTestId('user-chip')).toHaveFocus();
  });

  it('saving the profile form renames the active child (and the first child mirrors into the old nickname)', async () => {
    setAuth(makeUser({ profile_settings: { nickname: 'נועה' } }));
    renderPage();
    fireEvent.change(screen.getByTestId('profile-nickname'), { target: { value: 'נועה ל' } });
    fireEvent.change(screen.getByTestId('profile-grade'), { target: { value: '3' } });
    fireEvent.click(screen.getByTestId('profile-save'));
    await waitFor(() => expect(db.updateUser).toHaveBeenCalled());
    const data = db.updateUser.mock.calls[0][0].data;
    expect(data[CHILDREN_METADATA_KEY].children[0]).toMatchObject({ id: MAIN_CHILD_ID, name: 'נועה ל', grade: 3 });
    expect(data.profile_settings.nickname).toBe('נועה ל');
  });

  it('removing asks first (keep is the default), then removes the child and its device data, and falls back to the first child', async () => {
    setAuth(
      makeUser({
        [CHILDREN_METADATA_KEY]: { v: 1, children: [{ id: MAIN_CHILD_ID, name: 'נועה', grade: null }, { id: 'k1', name: 'דני', grade: null }], removed: [] },
        children_fox: { k1: { v: 2 }, k2: { v: 2 } },
      }),
    );
    localStorage.setItem(foxStorageKey('user:u1:child:k1'), '{"v":2}');
    localStorage.setItem('mathematico-active-child:u1', 'k1');
    renderPage();
    fireEvent.click(screen.getByTestId('child-remove'));
    expect(screen.getByTestId('child-remove-dialog')).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByTestId('child-remove-cancel'));
    fireEvent.click(screen.getByTestId('child-remove-cancel'));
    expect(screen.queryByTestId('child-remove-dialog')).not.toBeInTheDocument();
    expect(db.updateUser).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('child-remove'));
    fireEvent.click(screen.getByTestId('child-remove-confirm'));
    await waitFor(() => expect(screen.getByTestId('child-status')).toHaveTextContent('הפרופיל הוסר'));
    const data = db.updateUser.mock.calls[0][0].data;
    expect(data[CHILDREN_METADATA_KEY].children.map((c: { id: string }) => c.id)).toEqual([MAIN_CHILD_ID]);
    expect(data[CHILDREN_METADATA_KEY].removed).toEqual(['k1']);
    expect(data.children_fox).toEqual({ k2: { v: 2 } });
    expect(localStorage.getItem(foxStorageKey('user:u1:child:k1'))).toBeNull();
    expect(readActiveChildId('u1')).toBe(MAIN_CHILD_ID);
  });
});
