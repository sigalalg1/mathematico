import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { PrimaryTopicsPage } from '../../../pages/primary/PrimaryTopicsPage';
import { PrimaryHeaderNav } from '../PrimaryHeaderNav';
import { EntitlementContext } from '../../../licensing/useEntitlement';
import { FREE_PLAN } from '../../../licensing/policy';
import { lastChoicesKey, writeLastChoices } from '../../../topicsPicker/lastChoices';
import { AuthContext, type AuthContextValue } from '../../../auth/authContextValue';
import { ACTIVE_CHILD_KEY_PREFIX, CHILDREN_METADATA_KEY, MAIN_CHILD_ID } from '../../../profile/childProfiles';
import he from '../../../i18n/locales/he/fragments/primaryTopicsPicker.json';
import en from '../../../i18n/locales/en/fragments/primaryTopicsPicker.json';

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

async function renderPicker() {
  const view = renderWithProviders(<PrimaryTopicsPage />, ['/topics']);
  await screen.findByTestId('topics-picker');
  return view;
}

describe('topics picker copy', () => {
  it('has the same keys in Hebrew and English, with no empty strings', () => {
    expect(keys(he).sort()).toEqual(keys(en).sort());
    for (const tree of [he, en]) expect(JSON.stringify(tree)).not.toContain('":""');
  });
});

describe('primary topics picker', () => {
  it('opens on the first grade with content; every grade of the band (1-6) has content and an enabled pill', async () => {
    await renderPicker();
    const group = screen.getByRole('group', { name: 'סינון לפי כיתה' });
    const pills = within(group).getAllByRole('button');
    expect(pills.map((pill) => pill.textContent)).toEqual(['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳']);
    expect(pills[0]).toHaveAttribute('aria-pressed', 'true');
    expect(pills[3]).toBeEnabled();
    expect(pills[4]).toBeEnabled();
    expect(pills[5]).toBeEnabled();
    expect(screen.getByTestId('topic-card-g1NumbersTo10')).toBeInTheDocument();
    // Nothing is chosen yet: the start button is disabled.
    expect(screen.getByTestId('topics-start-disabled')).toBeDisabled();
    expect(screen.getByTestId('topics-exam-link')).toHaveAttribute('href', '/exam');
  });

  it('tints topic cards and the side panel with the subject tone of the topic', async () => {
    await renderPicker();
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    expect(screen.getByTestId('topic-card-multiplication')).toHaveAttribute('data-subject', 'multiply');
    expect(screen.getByTestId('topic-card-fractionsPart1')).toHaveAttribute('data-subject', 'fractions');
    expect(screen.getByTestId('topic-card-geometry4')).toHaveAttribute('data-subject', 'geometry');
    // No topic chosen: the panel has no tone and falls back to the neutral teal in CSS.
    const panel = document.getElementById('topics-panel');
    expect(panel).not.toHaveAttribute('data-subject');
    fireEvent.click(screen.getByTestId('topic-card-fractionsPart1'));
    expect(panel).toHaveAttribute('data-subject', 'fractions');
  });

  it('selecting a grade, topic and activity shows the summary and a start link with the real count', async () => {
    await renderPicker();
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    const card = screen.getByTestId('topic-card-multiplication');
    expect(card).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(card);
    expect(card).toHaveAttribute('aria-pressed', 'true');

    const radios = within(screen.getByTestId('topics-activities')).getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(radios[0]).toBeChecked();

    const start = screen.getByTestId('topics-start');
    expect(start).toHaveAttribute('href', '/grade/4/multiplication/multiplication-tables?count=10&start=1');
    fireEvent.click(screen.getByTestId('topics-options-toggle'));
    fireEvent.click(screen.getByRole('button', { name: '20' }));
    expect(screen.getByTestId('topics-start')).toHaveAttribute('href', '/grade/4/multiplication/multiplication-tables?count=20&start=1');
    expect(screen.getByTestId('topics-summary')).toHaveTextContent('20 שאלות');
    // No separate setup screen any more: there is no "more settings" link.
    expect(screen.queryByTestId('topics-more-settings')).not.toBeInTheDocument();

    // An activity that sets its own length: no count control, plain route.
    fireEvent.click(radios[1]);
    expect(screen.getByTestId('topics-count-fixed')).toBeInTheDocument();
    expect(screen.getByTestId('topics-start')).toHaveAttribute('href', '/grade/4/multiplication/monkey-balloon-shooter');
    expect(screen.queryByTestId('topics-more-settings')).not.toBeInTheDocument();
  });

  it('searches by topic and by activity name, and shows an empty state that can be cleared', async () => {
    await renderPicker();
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    const search = screen.getByRole('searchbox', { name: 'חיפוש לפי נושא או תת־נושא' });
    fireEvent.change(search, { target: { value: '  כדורסל   ' } });
    expect(screen.getByTestId('topic-card-multiplication')).toBeInTheDocument();
    expect(screen.queryByTestId('topic-card-penaltyShootout')).not.toBeInTheDocument();
    // The matching activity is preselected.
    fireEvent.click(screen.getByTestId('topic-card-multiplication'));
    expect(within(screen.getByTestId('topics-activities')).getByRole('radio', { name: /כדורסל/ })).toBeChecked();

    fireEvent.change(search, { target: { value: 'zzzzzz' } });
    expect(screen.getByTestId('topics-empty')).toHaveTextContent('לא נמצאו נושאים לחיפוש הזה');
    fireEvent.click(screen.getByTestId('topics-clear-search'));
    expect(screen.queryByTestId('topics-empty')).not.toBeInTheDocument();
    expect(screen.getByTestId('topics-grid')).toBeInTheDocument();
  });

  it('remembers the last choices and restores them on the next visit', async () => {
    const first = await renderPicker();
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    fireEvent.click(screen.getByTestId('topic-card-multiplication'));
    fireEvent.click(within(screen.getByTestId('topics-activities')).getAllByRole('radio')[2]);
    fireEvent.click(screen.getByTestId('topics-options-toggle'));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    expect(JSON.parse(localStorage.getItem(lastChoicesKey(null)) ?? '{}')).toMatchObject({ gradeId: 4, topicId: 'multiplication', activityId: 'basketballMonkey', count: 5 });
    first.unmount();

    await renderPicker();
    expect(screen.getByRole('button', { name: "כיתה ד'" })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('topic-card-multiplication')).toHaveAttribute('aria-pressed', 'true');
    expect(within(screen.getByTestId('topics-activities')).getByRole('radio', { name: /כדורסל/ })).toBeChecked();
    expect(screen.getByTestId('topics-start')).toHaveAttribute('href', '/grade/4/multiplication/basketball-monkey?count=5&start=1');
  });

  it("opens on the signed-in child's grade, keeping a remembered topic only when it is in that grade", async () => {
    const user = {
      id: 'u1',
      email: 'parent@example.com',
      user_metadata: { [CHILDREN_METADATA_KEY]: { v: 1, children: [{ id: MAIN_CHILD_ID, name: 'נועה', grade: 3 }, { id: 'k1', name: 'דני', grade: 4 }], removed: [] } },
    } as unknown as NonNullable<AuthContextValue['user']>;
    const signedIn = { user, isInitializing: false } as AuthContextValue;
    const renderSignedIn = () =>
      renderWithProviders(
        <AuthContext.Provider value={signedIn}>
          <PrimaryTopicsPage />
        </AuthContext.Provider>,
        ['/topics'],
      );
    // The first child (grade 3) last practised a grade 4 topic: the page still opens on grade 3, with no topic chosen.
    writeLastChoices('u1', { gradeId: 4, topicId: 'multiplication', activityId: 'basketballMonkey', count: 5, difficulties: {} });
    const first = renderSignedIn();
    await screen.findByTestId('topics-picker');
    expect(screen.getByRole('button', { name: "כיתה ג'" })).toHaveAttribute('aria-pressed', 'true');
    expect(document.querySelector('[data-testid^="topic-card-"][aria-pressed="true"]')).toBeNull();
    first.unmount();

    // The second child (grade 4) with a remembered grade 4 topic: grade 4, and the topic is kept.
    localStorage.setItem(`${ACTIVE_CHILD_KEY_PREFIX}u1`, 'k1');
    writeLastChoices('u1:child:k1', { gradeId: 4, topicId: 'multiplication', activityId: 'basketballMonkey', count: 5, difficulties: {} });
    renderSignedIn();
    await screen.findByTestId('topics-picker');
    expect(screen.getByRole('button', { name: "כיתה ד'" })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('topic-card-multiplication')).toHaveAttribute('aria-pressed', 'true');
  });

  it('ignores a stored choice that no longer exists in the catalog', async () => {
    localStorage.setItem(lastChoicesKey(null), JSON.stringify({ gradeId: 9, topicId: 'gone', activityId: 'gone', count: 99 }));
    await renderPicker();
    expect(screen.getByRole('button', { name: "כיתה א'" })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('topics-start-disabled')).toBeDisabled();
  });

  it('marks activities the plan cannot open with the existing lock badge and a note, without blocking the start link', async () => {
    renderWithProviders(
      <EntitlementContext.Provider value={FREE_PLAN}>
        <PrimaryTopicsPage />
      </EntitlementContext.Provider>,
      ['/topics'],
    );
    await screen.findByTestId('topics-picker');
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    fireEvent.click(screen.getByTestId('topic-card-geometry4'));
    const radios = within(screen.getByTestId('topics-activities')).getAllByRole('radio');
    // Free plan: the first three activities of the topic registry (lessons count) are open, later ones are locked.
    expect(within(radios[0].closest('label') as HTMLElement).queryByTestId('lock-badge')).not.toBeInTheDocument();
    const lockedIndex = radios.findIndex((radio) => within(radio.closest('label') as HTMLElement).queryByTestId('lock-badge'));
    expect(lockedIndex).toBeGreaterThan(0);
    expect(screen.queryByTestId('topics-lock-note')).not.toBeInTheDocument();
    fireEvent.click(radios[lockedIndex]);
    expect(screen.getByTestId('topics-lock-note')).toBeInTheDocument();
    expect(screen.getByTestId('topics-start')).toHaveAttribute('href', expect.stringContaining('/grade/4/geometry/'));
  });

  it('works in English', async () => {
    await useLanguage('en');
    await renderPicker();
    expect(screen.getByRole('heading', { level: 1, name: 'What are we focusing on today?' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Filter by grade' })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzzz' } });
    await waitFor(() => expect(screen.getByTestId('topics-empty')).toHaveTextContent('No topics match'));
  });
});

describe('primary navigation to the picker', () => {
  it('the topics tab is active on /topics', () => {
    renderWithProviders(<PrimaryHeaderNav />, ['/topics']);
    expect(screen.getByTestId('nav-topics')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByTestId('nav-topics')).toHaveAttribute('href', '/topics');
  });
});
