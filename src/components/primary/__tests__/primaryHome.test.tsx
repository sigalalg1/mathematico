import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
  it('shows three cards, the topic card is a link, the other two are disabled "soon" blocks', async () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    const topic = screen.getByTestId('home-card-topic');
    expect(within(topic).getByRole('link')).toHaveAttribute('href', '/topics');
    for (const id of ['home-card-exam', 'home-card-personal']) {
      const card = screen.getByTestId(id);
      expect(card).toHaveAttribute('aria-disabled', 'true');
      expect(within(card).queryByRole('link')).not.toBeInTheDocument();
      expect(within(card).getByText('בקרוב')).toBeInTheDocument();
    }
    expect(screen.getByTestId('home-invite')).toBeInTheDocument();
    expect(screen.queryByTestId('home-continue')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-progress-link')).toHaveAttribute('href', '/activity');
  });

  it('greets neutrally and links to the profile page when there is no nickname', () => {
    renderWithProviders(<PrimaryHomePage />, ['/home']);
    expect(screen.getByTestId('home-greeting')).toHaveTextContent('היי, טוב שבאת');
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
    expect(screen.queryByTestId('home-invite')).not.toBeInTheDocument();
    expect(screen.getByTestId('home-greeting')).toHaveTextContent('טוב שחזרת');
  });
});

describe('primary navigation', () => {
  it('has home and topics as links and exam / my practice as disabled soon tabs', () => {
    renderWithProviders(<PrimaryHeaderNav />, ['/home']);
    expect(screen.getByTestId('nav-home')).toHaveAttribute('href', '/home');
    expect(screen.getByTestId('nav-home')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('nav-topics')).toHaveAttribute('href', '/topics');
    for (const id of ['nav-exam', 'nav-personal']) {
      const tab = screen.getByTestId(id);
      expect(tab).toHaveAttribute('aria-disabled', 'true');
      expect(tab.tagName).not.toBe('A');
      expect(within(tab).getByText('בקרוב')).toBeInTheDocument();
    }
  });

  it('the user chip links to /profile and names the nickname', () => {
    writeGuestProfile({ nickname: 'נועה' });
    renderWithProviders(<PrimaryUserChip />, ['/home']);
    const chip = screen.getByTestId('user-chip');
    expect(chip).toHaveAttribute('href', '/profile');
    expect(chip).toHaveAccessibleName('הפרופיל שלי: נועה');
  });
});

describe('profile page', () => {
  it('saves a sanitized nickname on this device and shows the privacy note', async () => {
    renderWithProviders(<PrimaryProfilePage />, ['/profile']);
    expect(screen.getByTestId('profile-nickname-privacy')).toHaveTextContent('משמש רק כדי לברך אותך על המסך');
    const input = screen.getByTestId('profile-nickname');
    expect(input).toHaveAttribute('maxlength', '20');
    fireEvent.change(input, { target: { value: '  <b>דנה</b>  ' } });
    fireEvent.click(screen.getByTestId('profile-save'));
    await waitFor(() => expect(screen.getByTestId('profile-status')).toHaveTextContent('נשמר'));
    expect(JSON.parse(localStorage.getItem('mathematico-guest-profile') ?? '{}')).toEqual({ nickname: 'b דנה /b' });
    expect(screen.getByTestId('profile-nickname')).toHaveValue('b דנה /b');
    await routeReady();
  });
});
