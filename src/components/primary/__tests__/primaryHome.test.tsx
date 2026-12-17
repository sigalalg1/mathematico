import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Route, Routes, useLocation } from 'react-router-dom';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage, routeReady } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { PrimaryHomePage } from '../../../pages/primary/PrimaryHomePage';
import { PrimaryProfilePage } from '../../../pages/primary/PrimaryProfilePage';
import { PrimaryHeaderNav, PrimaryUserChip } from '../PrimaryHeaderNav';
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

describe('primary home: no history', () => {
  it('has one main route card and two quieter secondary cards', () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.getByTestId('home-card-topic')).toHaveClass('cx-calm-main');
    expect(screen.getByTestId('home-card-exam')).toHaveClass('cx-calm-card');
    expect(screen.getByTestId('home-card-personal')).toHaveClass('cx-calm-card');
  });

  it('shows the main card and two quiet cards: topic and exam link to their screens, my practice starts a mixed set', () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('במה מתאמנים היום?');
    expect(within(screen.getByTestId('home-card-topic')).getByTestId('home-topic-start')).toHaveAttribute('href', '/topics');
    expect(within(screen.getByTestId('home-card-exam')).getByTestId('home-exam-build')).toHaveAttribute('href', '/exam');
    const personal = screen.getByTestId('home-card-personal');
    expect(within(personal).queryByText('בקרוב')).not.toBeInTheDocument();
    expect(within(personal).getByTestId('home-personal-start')).toHaveAttribute('href', expect.stringContaining('/exam?start=personal&grade='));
    expect(screen.queryByTestId('home-continue')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-progress-link')).toHaveAttribute('href', '/activity');
  });

  it('has no greeting without a nickname, and links to the profile page', () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.queryByTestId('home-greeting')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-profile-link')).toHaveAttribute('href', '/profile');
  });

  it('greets by the saved nickname, as plain text', () => {
    writeGuestProfile({ nickname: 'נועה' });
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.getByTestId('home-greeting')).toHaveTextContent('היי נועה, טוב שבאת');
  });
});

describe('primary home: with a real last session', () => {
  it('shows the continue card for the last completed session', async () => {
    const at = new Date(Date.now() - 3_600_000).toISOString();
    localStorage.setItem(
      'mathematico-guest-activity',
      JSON.stringify([{ id: 's1', userId: null, gameId: 'multiplicationTables', startedAt: at, completedAt: at, questionsCount: 10, correctCount: 8, mistakes: [] }]),
    );
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    const card = await screen.findByTestId('home-continue');
    expect(card).toHaveTextContent('8 מתוך 10');
    expect(within(card).getByRole('link')).toHaveAttribute('href', expect.stringContaining('/grade/4/multiplication'));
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

  it('the user chip links to /profile and names the nickname', () => {
    writeGuestProfile({ nickname: 'נועה' });
    renderWithProviders(<PrimaryUserChip />, ['/home']);
    const chip = screen.getByTestId('user-chip');
    expect(chip).toHaveAttribute('href', '/profile');
    expect(chip).toHaveAccessibleName('הפרופיל שלי: נועה');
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
