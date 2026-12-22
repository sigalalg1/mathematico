import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Route, Routes, useLocation } from 'react-router-dom';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { PrimaryHomePage } from '../../../pages/primary/PrimaryHomePage';
import { PrimaryProfilePage } from '../../../pages/primary/PrimaryProfilePage';
import { PrimaryHeaderNav } from '../PrimaryHeaderNav';
import { ProfileMenu as PrimaryUserChip } from '../ProfileMenu';
import { writeGuestProfile } from '../../../profile/profileSettings';
import he from '../../../i18n/locales/he/fragments/primaryPrototype.json';
import en from '../../../i18n/locales/en/fragments/primaryPrototype.json';

function keys(value: unknown, prefix = ''): string[] {
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
  }
  return [prefix];
}

beforeEach(() => {
  localStorage.clear();
  setActiveBandOverride('primary');
});

afterEach(async () => {
  setActiveBandOverride(undefined);
  await resetLanguage();
});

describe('prototype copy', () => {
  it('has the same keys in Hebrew and English, with no empty strings', () => {
    expect(keys(he).sort()).toEqual(keys(en).sort());
    for (const tree of [he, en]) expect(JSON.stringify(tree)).not.toContain('":""');
  });
});

describe('primary home', () => {
  it('has exactly two big choices: practice opens the topic list, test prep opens the exam builder', () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('במה מתאמנים היום?');
    const choices = screen.getByRole('navigation', { name: 'דרכים להתאמן' });
    const links = within(choices).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(screen.getByTestId('home-practice')).toHaveAttribute('href', '/topics');
    expect(screen.getByTestId('home-practice')).toHaveTextContent('תרגול');
    expect(screen.getByTestId('home-exam')).toHaveAttribute('href', '/exam');
    expect(screen.getByTestId('home-exam')).toHaveTextContent('מתכוננים למבחן');
    expect(screen.queryByTestId('home-card-personal')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-continue')).not.toBeInTheDocument();
    expect(screen.queryByTestId('home-fox-link')).not.toBeInTheDocument();
  });

  it('asks a guest with no name for one; saving it greets them and hides the question', async () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.queryByTestId('home-greeting')).not.toBeInTheDocument();
    expect(screen.getByLabelText('איך קוראים לך?')).toBeInTheDocument();
    expect(screen.getByTestId('home-name-save')).toBeDisabled();
    fireEvent.change(screen.getByTestId('home-name-input'), { target: { value: '  דנה  ' } });
    fireEvent.click(screen.getByTestId('home-name-save'));
    expect(await screen.findByTestId('home-greeting')).toHaveTextContent('דנה');
    expect(screen.queryByTestId('home-name-prompt')).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('mathematico-guest-profile') ?? '{}').nickname).toBe('דנה');
    // Practice never waits for the name.
    expect(screen.getByTestId('home-practice')).toHaveAttribute('href', '/topics');
  });

  it('a whitespace-only name cannot be saved', () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    fireEvent.change(screen.getByTestId('home-name-input'), { target: { value: '   ' } });
    expect(screen.getByTestId('home-name-save')).toBeDisabled();
  });

  it('greets by the saved nickname, as plain text, without asking again', () => {
    writeGuestProfile({ nickname: 'נועה' });
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.getByTestId('home-greeting')).toHaveTextContent('היי נועה, טוב שבאת');
    expect(screen.queryByTestId('home-name-prompt')).not.toBeInTheDocument();
  });
});

describe('primary navigation', () => {
  it('has three plain tabs: home, practice by topic and exam preparation', () => {
    renderWithProviders(<PrimaryHeaderNav />, ['/home']);
    expect(screen.getByTestId('nav-home')).toHaveAttribute('href', '/home');
    expect(screen.getByTestId('nav-home')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('nav-topics')).toHaveAttribute('href', '/topics');
    expect(screen.getByTestId('nav-exam')).toHaveAttribute('href', '/exam');
    expect(screen.queryByTestId('nav-achievements')).not.toBeInTheDocument();
    expect(screen.queryByTestId('nav-personal')).not.toBeInTheDocument();
  });

  it('the user chip names the nickname and opens a menu with the profile and the parents entry (guest)', () => {
    writeGuestProfile({ nickname: 'נועה' });
    renderWithProviders(<PrimaryUserChip />, ['/home']);
    const chip = screen.getByTestId('user-chip');
    expect(chip).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(chip);
    expect(chip).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu');
    expect(within(menu).queryAllByRole('menuitemradio')).toHaveLength(0);
    expect(within(menu).getByTestId('user-menu-profile')).toHaveAttribute('href', '/profile');
    expect(within(menu).getByTestId('user-menu-parents')).toHaveAttribute('href', '/account');
    expect(within(menu).getByTestId('user-menu-profile')).toHaveFocus();
    // No stylesheet in the test DOM, so the phone-only language item counts as shown.
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(within(menu).getByTestId('user-menu-language')).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(within(menu).getByTestId('user-menu-parents')).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(within(menu).getByTestId('user-menu-profile')).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(chip).toHaveFocus();
    expect(chip).toHaveAccessibleName('הפרופיל שלי: נועה');
    expect(chip).toHaveTextContent('נועה');
    expect(screen.queryByTestId('user-chip-signed-in')).not.toBeInTheDocument();
  });

  it('the user chip shows my fox wearing the saved look', () => {
    localStorage.setItem('mathematico-fox:v1:guest', JSON.stringify({ v: 2, count: 0, earned: 1000, spent: 0, granted: true, day: '', dayEarned: 0, owned: ['top-hat'], look: { head: 'top-hat' }, dance: 'random', counted: [] }));
    renderWithProviders(<PrimaryUserChip />, ['/home']);
    const stage = within(screen.getByTestId('header-fox-link')).getByTestId('fox-stage-mini');
    expect(screen.getByTestId('header-fox-link')).toHaveAttribute('href', '/activity?tab=fox');
    expect(stage.querySelectorAll('img')).toHaveLength(2);
    expect(stage.querySelector('img[src*="top-hat"]')).not.toBeNull();
    // The small copy never duplicates the page fox hooks.
    expect(stage.querySelector('[data-item]')).toBeNull();
  });
});

function Where() {
  return <div data-testid="where">{useLocation().pathname}</div>;
}

function profileRoutes() {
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

describe('profile page', () => {
  it('saves a sanitized nickname on this device, shows the privacy note, and closes to /home when opened directly', async () => {
    renderWithProviders(profileRoutes(), ['/profile']);
    expect(screen.getByTestId('profile-nickname-privacy')).toHaveTextContent('משמש רק כדי לברך אותך על המסך');
    const input = screen.getByTestId('profile-nickname');
    expect(input).toHaveAttribute('maxlength', '20');
    fireEvent.change(input, { target: { value: '  <b>דנה</b>  ' } });
    fireEvent.click(screen.getByTestId('profile-save'));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/home'));
    expect(JSON.parse(localStorage.getItem('mathematico-guest-profile') ?? '{}')).toEqual({ nickname: 'b דנה /b', soundEnabled: true, vibrationEnabled: true });
    await routeReady();
  });

  it('saving goes back to the previous in-app page', async () => {
    renderWithProviders(profileRoutes(), ['/grade/4', '/profile']);
    fireEvent.click(screen.getByTestId('profile-save'));
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/grade/4'));
  });

  it('a toggle saves at once and stays on the page', async () => {
    renderWithProviders(profileRoutes(), ['/home', '/profile']);
    fireEvent.click(screen.getByTestId('profile-soundEnabled'));
    await waitFor(() => expect(screen.getByTestId('profile-status')).toHaveTextContent('נשמר'));
    expect(screen.getByTestId('where')).toHaveTextContent('/profile');
  });
});
