import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import type { SignedQuestion } from '../../signedNumbers/question';
import { formatRational } from '../../signedNumbers/rational';
import { applyStep, readyPaths, resultOf, startSolver } from '../../signedNumbers/exprSolver';
import { isUndefined, pathKey } from '../../signedNumbers/exprTree';
import { generateMultiplicationQuestions, multiplicationActivity } from '../../signedNumbers/units/multiplicationQuestions';
import { generateDivisionQuestions, divisionActivity } from '../../signedNumbers/units/divisionQuestions';
import { generateFourOpsQuestions, fourOpsActivity } from '../../signedNumbers/units/fourOpsQuestions';
import { generatePrecedenceQuestions, precedenceActivity } from '../../signedNumbers/units/precedenceQuestions';
import { generateMulDivReviewQuestions, mulDivReviewActivity } from '../../signedNumbers/units/mulDivReviewQuestions';

vi.setConfig({ testTimeout: 180_000 });

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));

interface Page {
  name: string;
  activity: Parameters<typeof SignedPracticePage>[0]['activity'];
  titleKey: string;
  expected: (difficulty: Level, count: number) => SignedQuestion[];
}

const pick = (entries: { payload?: SignedQuestion }[]) => entries.map((entry) => entry.payload!);
const PAGES: Page[] = [
  { name: 'multiplication', activity: multiplicationActivity, titleKey: 'signedFoundation.multiplication.gameName', expected: (difficulty, count) => pick(generateMultiplicationQuestions({ difficulty, count, seed: SEED })) },
  { name: 'division', activity: divisionActivity, titleKey: 'signedFoundation.division.gameName', expected: (difficulty, count) => pick(generateDivisionQuestions({ difficulty, count, seed: SEED })) },
  { name: 'four operations', activity: fourOpsActivity, titleKey: 'signedFoundation.fourOps.gameName', expected: (difficulty, count) => pick(generateFourOpsQuestions({ difficulty, count, seed: SEED })) },
  { name: 'order of operations', activity: precedenceActivity, titleKey: 'signedFoundation.precedence.gameName', expected: (difficulty, count) => pick(generatePrecedenceQuestions({ difficulty, count, seed: SEED })) },
  { name: 'mixed review', activity: mulDivReviewActivity, titleKey: 'signedFoundation.mulDivReview.gameName', expected: (difficulty, count) => pick(generateMulDivReviewQuestions({ difficulty, count, seed: SEED })) },
];

const start = (page: Page, difficulty: Level, count = 20) => {
  renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} />);
  fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId(`tr-count-${count}`));
  fireEvent.click(screen.getByTestId('tr-start'));
};

describe.each(PAGES)('$name practice page', (page) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers the shared setup: three levels, 5/10/20 questions, optional fluency', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} />);
    for (const level of LEVELS) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(page.activity.capabilities.questionCounts).toEqual([5, 10, 20]);
    expect(page.activity.capabilities.supportsChallenge).toBe(true);
    expect(page.activity.capabilities.challengeQuestionCounts.length).toBeGreaterThan(0);
  });

  it.each(LEVELS)('every %s question can be answered correctly through the real UI', async (difficulty) => {
    await useLanguage('en');
    start(page, difficulty);
    for (const question of page.expected(difficulty, 20)) {
      expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback'), question.family).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });

  it('lets a student retry after a wrong answer, with feedback that is not the raw key', async () => {
    await useLanguage('en');
    start(page, 'intermediate', 10);
    const questions = page.expected('intermediate', 10);
    let tried = false;
    for (const question of questions) {
      if (!tried && answerWrongly(question)) {
        tried = true;
        expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
        expect(screen.getByTestId('sn-feedback').textContent).not.toMatch(/signedFoundation\./);
        settle();
        expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      }
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback')).toHaveClass('is-correct');
      settle();
    }
    expect(tried).toBe(true);
  });

  it('shows Hebrew copy with no raw translation keys', async () => {
    await useLanguage('he');
    start(page, 'advanced', 20);
    for (const question of page.expected('advanced', 20)) {
      expect(document.body.textContent, question.family).not.toMatch(/signedFoundation\.|\{\{/);
      answerCorrectly(question);
      expect(document.body.textContent, question.family).not.toMatch(/signedFoundation\.|\{\{/);
      settle();
    }
    expect(document.body.textContent).toMatch(/[\u0590-\u05FF]/);
  });
});

describe('order-of-operations solver on the practice page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('plays a step-by-step solution with a wrong step, a hint, undo and reset', async () => {
    await useLanguage('en');
    const page = PAGES[3];
    renderWithProviders(<SignedPracticePage activity={page.activity} titleKey={page.titleKey} />);
    fireEvent.click(screen.getByTestId('tr-difficulty-basic'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = page.expected('basic', 10);
    const index = questions.findIndex((question) => question.response.type === 'solve' && question.response.guided);
    expect(index).toBeGreaterThanOrEqual(0);
    for (const question of questions.slice(0, index)) {
      answerCorrectly(question);
      settle();
    }
    const q = questions[index];
    if (q.response.type !== 'solve') throw new Error('solve expected');
    expect(screen.getByTestId('solver')).toHaveAttribute('data-mode', 'guided');
    const ops = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="ev-op-"]'));
    expect(ops.length).toBeGreaterThan(1);
    // Tapping an operation that is not ready explains why, and nothing changes.
    const history = () => (screen.queryByTestId('solver-history')?.querySelectorAll('li').length ?? 1) - 1;
    const before = history();
    let blocked = 0;
    for (const op of ops) {
      fireEvent.click(op);
      const feedback = screen.queryByTestId('solver-feedback')?.textContent ?? '';
      if (/Not yet/i.test(feedback)) {
        blocked += 1;
        break;
      }
      if (screen.queryByTestId('solver-step-input')) fireEvent.click(screen.getByTestId('solver-cancel'));
    }
    expect(blocked).toBeGreaterThanOrEqual(1);
    expect(history()).toBe(before);
    // A hint, then a legal operation with a wrong result, undo, reset, then the whole solution.
    fireEvent.click(screen.getByTestId('solver-hint'));
    expect(screen.getByTestId('solver-feedback')).toBeInTheDocument();
    let state = startSolver(q.response.tree);
    const firstPath = readyPaths(state.current)[0];
    fireEvent.click(screen.getByTestId(`ev-op-${pathKey(firstPath)}`));
    fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: '98765' } });
    fireEvent.click(screen.getByTestId('solver-step-check'));
    expect(screen.getByTestId('solver-feedback').textContent).toMatch(/Not quite|different operation|sign/i);
    expect(history()).toBe(before);
    fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: formatRational(resultOf(state.current, firstPath) as never, 'auto') } });
    fireEvent.click(screen.getByTestId('solver-step-check'));
    expect(history()).toBe(before + 1);
    fireEvent.click(screen.getByTestId('solver-undo'));
    expect(history()).toBe(before);
    fireEvent.click(screen.getByTestId('solver-reset'));
    expect(history()).toBe(before);
    while (state.outcome === 'running') {
      const path = readyPaths(state.current)[0];
      const result = resultOf(state.current, path);
      fireEvent.click(screen.getByTestId(`ev-op-${pathKey(path)}`));
      if (isUndefined(result)) fireEvent.click(screen.getByTestId('solver-undefined'));
      else {
        fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: formatRational(result, 'auto') } });
        fireEvent.click(screen.getByTestId('solver-step-check'));
      }
      state = applyStep(state, path, result);
    }
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-correct');
  });
});
