import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../../test/testUtils';
import { setActiveBandOverride } from '../../../bands/bands';
import { PrimaryExamPage } from '../PrimaryExamPage';
import { EntitlementContext } from '../../../licensing/useEntitlement';
import { FREE_PLAN } from '../../../licensing/policy';
import { savedListKey, writeSavedList } from '../../../exam/examComposer';
import { AuthContext, type AuthContextValue } from '../../../auth/authContextValue';
import { CHILDREN_METADATA_KEY, MAIN_CHILD_ID } from '../../../profile/childProfiles';
import he from '../../../i18n/locales/he/fragments/primaryExam.json';
import en from '../../../i18n/locales/en/fragments/primaryExam.json';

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

async function renderExam() {
  const view = renderWithProviders(<PrimaryExamPage />, ['/exam']);
  await screen.findByTestId('exam-composer');
  return view;
}

const pick = (id: string) => fireEvent.click(screen.getByTestId(`exam-pick-${id}`));

describe('exam copy', () => {
  it('has the same keys in Hebrew and English, with no empty strings', () => {
    expect(keys(he).sort()).toEqual(keys(en).sort());
    for (const tree of [he, en]) expect(JSON.stringify(tree)).not.toContain('":""');
  });
});

describe('exam composer', () => {
  it('multi-grade filter: a selection survives any filter change and can be removed from the panel', async () => {
    await renderExam();
    expect(screen.getByTestId('exam-start')).toBeDisabled();
    // Grade 1 is open by default; pick one activity there.
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    pick('multiplicationTables');
    fireEvent.click(screen.getByRole('button', { name: "כיתה א'" })); // grade 1 off
    expect(screen.getByRole('button', { name: "כיתה א'" })).toHaveAttribute('aria-pressed', 'false');
    // Grade 1 is not listed any more, grade 4 still is, and the selection is intact.
    expect(screen.queryByTestId('exam-pick-g1Match')).toBeNull();
    expect(screen.getByTestId('exam-selected-multiplicationTables')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: "כיתה א'" })); // back on
    pick('g1Match');
    expect(screen.getByTestId('exam-selected-count')).toHaveTextContent('2 פעילויות נבחרו');
    // The last grade pill cannot be switched off.
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    expect(screen.getByRole('button', { name: "כיתה א'" })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: "כיתה א'" }));
    expect(screen.getByRole('button', { name: "כיתה א'" })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByTestId('exam-remove-g1Match'));
    expect(screen.queryByTestId('exam-selected-g1Match')).toBeNull();
    expect(screen.getByTestId('exam-selected-count')).toHaveTextContent('פעילות אחת נבחרה');
  });

  it('tints groups and selected items with the subject tone of their topic', async () => {
    await renderExam();
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    expect(screen.getByTestId('exam-group-4-multiplication')).toHaveAttribute('data-subject', 'multiply');
    pick('multiplicationTables');
    expect(screen.getByTestId('exam-selected-multiplicationTables')).toHaveAttribute('data-subject', 'multiply');
  });

  it('enforces and explains the minimum question count, and shows the split before the start', async () => {
    await renderExam();
    const g1 = ['g1Match', 'g1Sequence', 'g1NumberLine', 'g1Compose', 'g1Compare'];
    g1.forEach(pick);
    fireEvent.click(screen.getByTestId('exam-options-toggle'));
    expect(screen.queryByTestId('exam-count-rule')).toBeNull();
    expect(screen.getByTestId('exam-split')).toHaveTextContent('2 שאלות מכל פעילות');
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    pick('multiplicationTables');
    expect(screen.getByTestId('exam-count-rule')).toHaveTextContent('עם 6 פעילויות אי אפשר פחות מ־6 שאלות');
    const count = screen.getByRole('group', { name: 'מספר שאלות' });
    expect(within(count).queryByRole('button', { name: '5' })).toBeNull();
    expect(within(count).getByRole('button', { name: '10' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('exam-split')).toHaveTextContent('שאלה אחת מכל פעילות. את 4 השאלות שנשארות');
  });

  it('saves the list, restores it later and drops stale items with a note', async () => {
    const view = await renderExam();
    pick('g1Match');
    pick('g1Sequence');
    fireEvent.click(screen.getByTestId('exam-save'));
    expect(screen.getByTestId('exam-message')).toHaveTextContent('נשמרה');
    expect(JSON.parse(localStorage.getItem(savedListKey(null))!).activityIds).toEqual(['g1Match', 'g1Sequence']);
    view.unmount();

    // A later visit opens on the saved list.
    localStorage.setItem(savedListKey(null), JSON.stringify({ activityIds: ['g1Match', 'gone', 'penaltyShootout'], count: 10, deferred: false }));
    await renderExam();
    expect(screen.getByTestId('exam-selected-g1Match')).toBeInTheDocument();
    expect(screen.queryByTestId('exam-selected-gone')).toBeNull();
    fireEvent.click(screen.getByTestId('exam-options-toggle'));
    expect(screen.getByTestId('exam-deferred')).not.toBeChecked();
    // Loading by hand tells how many saved items were stale.
    fireEvent.click(screen.getByTestId('exam-remove-g1Match'));
    fireEvent.click(screen.getByTestId('exam-load'));
    expect(screen.getByTestId('exam-message')).toHaveTextContent('2 פריטים');
    expect(screen.getByTestId('exam-selected-g1Match')).toBeInTheDocument();
  });

  it('locked activities cannot be picked on the free plan and say why', async () => {
    renderWithProviders(
      <EntitlementContext.Provider value={FREE_PLAN}>
        <PrimaryExamPage />
      </EntitlementContext.Provider>,
      ['/exam'],
    );
    await screen.findByTestId('exam-composer');
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    const locked = screen.getAllByTestId('lock-badge');
    expect(locked.length).toBeGreaterThan(0);
    expect(screen.getByTestId('exam-lock-note')).toBeInTheDocument();
    const boxes = screen.getAllByRole('checkbox').filter((box) => (box as HTMLInputElement).disabled && box.getAttribute('data-testid')?.startsWith('exam-pick-'));
    expect(boxes.length).toBeGreaterThan(0);
  });
});

describe('exam run and summary', () => {
  const answerFirstOption = () => fireEvent.click(document.querySelector<HTMLElement>('[data-testid^="tr-option-"]')!);

  async function startTwoPlainActivities(deferred: boolean) {
    await renderExam();
    fireEvent.click(screen.getByRole('button', { name: "כיתה ד'" }));
    fireEvent.click(screen.getByRole('button', { name: "כיתה א'" }));
    pick('multiplicationTables');
    pick('basketballMonkey');
    fireEvent.click(screen.getByTestId('exam-options-toggle'));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    if (screen.getByTestId('exam-deferred') instanceof HTMLInputElement && (screen.getByTestId('exam-deferred') as HTMLInputElement).checked !== deferred) {
      fireEvent.click(screen.getByTestId('exam-deferred'));
    }
    fireEvent.click(screen.getByTestId('exam-start'));
    await screen.findByTestId('exam-run');
  }

  it('feedback at the end: nothing about the answer is shown while the exam runs; the summary is per topic and skips are not mistakes', async () => {
    await startTwoPlainActivities(true);
    expect(screen.getByTestId('exam-mode')).toHaveTextContent('משוב בסיום המבדק');
    for (let i = 0; i < 5; i += 1) {
      expect(screen.getByTestId('exam-progress')).toHaveTextContent(`${i + 1}/5`);
      if (i === 1) fireEvent.click(screen.getByTestId('exam-skip'));
      else answerFirstOption();
      // No verdict, no right answer, no marks, not even for a moment.
      expect(screen.queryByTestId('exam-next')).toBeNull();
      expect(document.querySelector('.tr-option-correct, .tr-option-wrong')).toBeNull();
      expect(screen.queryByTestId('exam-feedback')?.textContent?.trim() ?? '').toBe('');
    }
    await screen.findByTestId('exam-summary');
    const mult = screen.getByTestId('exam-result-multiplicationTables');
    const ball = screen.getByTestId('exam-result-basketballMonkey');
    const numbers = (el: HTMLElement) => (el.textContent ?? '').match(/\d+/g)!.map(Number);
    // 5 questions, 1 skipped: 4 answered in total, and the skipped one is shown apart from the score.
    expect(screen.getByTestId('exam-total')).toHaveTextContent('ענית על 4 שאלות');
    expect(screen.getByTestId('exam-skipped-total')).toHaveTextContent('דילגת על 1 שאלות');
    const answered = [mult, ball].map((el) => within(el).queryByTestId(/exam-score-/)).map((el) => (el ? numbers(el)[1] : 0));
    expect(answered[0] + answered[1]).toBe(4);
    // With only 2 or 3 questions per topic, at most the activity that got 3 answers is summarised.
    expect(screen.getAllByText('עוד לא בדקנו מספיק').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/לפחות 3 תשובות/).length).toBeGreaterThan(0);
    // Saved per activity through the existing tracking: only answered questions are counted.
    await waitFor(() => expect(screen.getByTestId('exam-recorded')).toHaveTextContent('נשמרו בהתקדמות'));
    const stored = JSON.parse(localStorage.getItem('mathematico-guest-activity')!) as { gameId: string; questionsCount: number; correctCount: number; completedAt: string | null }[];
    expect(stored.map((s) => s.gameId).sort()).toEqual(['basketballMonkey', 'multiplicationTables']);
    expect(stored.reduce((sum, s) => sum + s.questionsCount, 0)).toBe(4);
    for (const session of stored) expect(session.completedAt).not.toBeNull();
    // Buttons: another exam from the same list, edit the list, home.
    fireEvent.click(screen.getByTestId('exam-again'));
    await screen.findByTestId('exam-run');
    expect(screen.getByTestId('exam-progress')).toHaveTextContent('1/5');
  });

  it('immediate feedback shows the verdict with an icon and text, and waits for the next button', async () => {
    await startTwoPlainActivities(false);
    expect(screen.getByTestId('exam-mode')).toHaveTextContent('משוב מיידי');
    answerFirstOption();
    const feedback = screen.getByTestId('exam-feedback');
    expect(feedback.textContent).toMatch(/[✓✕]/);
    expect(feedback.getAttribute('data-outcome')).toMatch(/correct|wrong/);
    expect(screen.queryByTestId('exam-skip')).toBeNull();
    fireEvent.click(screen.getByTestId('exam-next'));
    expect(screen.getByTestId('exam-progress')).toHaveTextContent('2/5');
  });

  it('leaving asks for confirmation and says the progress is lost; staying keeps the exam', async () => {
    await startTwoPlainActivities(true);
    answerFirstOption();
    fireEvent.click(screen.getByTestId('exam-leave'));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('לא יישמרו');
    fireEvent.click(screen.getByTestId('exam-leave-stay'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('exam-progress')).toHaveTextContent('2/5');
    fireEvent.click(screen.getByTestId('exam-leave'));
    fireEvent.click(screen.getByTestId('exam-leave-confirm'));
    await screen.findByTestId('exam-composer');
    // Nothing was written for the abandoned exam.
    expect(localStorage.getItem('mathematico-guest-activity')).toBeNull();
  });
});

describe("exam composer and the child's grade", () => {
  const user = {
    id: 'u1',
    email: 'parent@example.com',
    user_metadata: { [CHILDREN_METADATA_KEY]: { v: 1, children: [{ id: MAIN_CHILD_ID, name: 'נועה', grade: 5 }], removed: [] } },
  } as unknown as NonNullable<AuthContextValue['user']>;
  const renderSignedIn = async () => {
    renderWithProviders(
      <AuthContext.Provider value={{ user, isInitializing: false } as AuthContextValue}>
        <PrimaryExamPage />
      </AuthContext.Provider>,
      ['/exam'],
    );
    await screen.findByTestId('exam-composer');
  };
  const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');

  it("opens on the child's grade, plus the grades of a saved list", async () => {
    await renderSignedIn();
    expect(pressed("כיתה ה'")).toBe('true');
    expect(pressed("כיתה א'")).toBe('false');
  });

  it("keeps the child's grade on next to a saved list from another grade", async () => {
    writeSavedList('u1', { activityIds: ['g1Match'], count: 5, deferred: true });
    await renderSignedIn();
    expect(pressed("כיתה ה'")).toBe('true');
    expect(pressed("כיתה א'")).toBe('true');
  });

  it("a teacher's message with no grade is read for the child's grade and adds what it found", async () => {
    await renderSignedIn();
    fireEvent.click(screen.getByTestId('exam-teacher-open'));
    fireEvent.change(screen.getByTestId('exam-teacher-input'), { target: { value: 'הנושאים למבדק: סדר פעולות חשבון, ממוצע, כתיבה בכתב סתרים.' } });
    fireEvent.click(screen.getByTestId('exam-teacher-run'));
    expect(screen.getByTestId('exam-teacher-grade')).toHaveTextContent("כיתה ה'");
    expect(screen.getByTestId('exam-selected-g5OrderEval')).toBeInTheDocument();
    expect(screen.getByTestId('exam-selected-g5Mean')).toBeInTheDocument();
    expect(screen.getByTestId('exam-teacher-unmatched')).toHaveTextContent('כתיבה בכתב סתרים');
  });
});
