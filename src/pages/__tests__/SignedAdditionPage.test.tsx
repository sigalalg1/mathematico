import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import { ADDITION_FAMILIES, additionActivity, generateAdditionQuestions, FLUENCY_FAMILIES } from '../../signedNumbers/units/additionQuestions';

const SEED = Math.floor(0.5 * 0x7fffffff);
const expected = (difficulty: 'basic' | 'intermediate' | 'advanced', count: number, mode: 'practice' | 'challenge' = 'practice') =>
  generateAdditionQuestions({ difficulty, count, seed: SEED, mode }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const page = () => <SignedPracticePage activity={additionActivity} titleKey="signedFoundation.addition.gameName" />;

describe('Signed addition practice (chapter 7)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers the shared setup: three levels, 5/10/20 questions and the optional fluency challenge', async () => {
    await useLanguage('en');
    renderWithProviders(page());
    for (const level of ['basic', 'intermediate', 'advanced']) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.getByTestId('tr-mode-challenge')).toBeInTheDocument();
  });

  it.each(['basic', 'intermediate', 'advanced'] as const)(
    'every %s question can be answered correctly through the real UI (all 20)',
    async (difficulty) => {
      await useLanguage('en');
      renderWithProviders(page());
      fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
      fireEvent.click(screen.getByTestId('tr-count-20'));
      fireEvent.click(screen.getByTestId('tr-start'));
      const questions = expected(difficulty, 20);
      expect(new Set(questions.map((q) => q.family))).toEqual(new Set(ADDITION_FAMILIES[difficulty]));
      for (const question of questions) {
        expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
        expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-unit', 'addition');
        answerCorrectly(question);
        expect(screen.getByTestId('sn-feedback'), question.family).toHaveClass('is-correct');
        settle();
      }
      expect(screen.getByTestId('tr-results')).toBeInTheDocument();
    },
  );

  it('uses many kinds of response, not only multiple choice', () => {
    const kinds = new Set(
      (['basic', 'intermediate', 'advanced'] as const).flatMap((level) => expected(level, 20).map((question) => question.response.type)),
    );
    for (const kind of ['numeric', 'place', 'choice']) expect(kinds.has(kind as never), kind).toBe(true);
    const counters = expected('basic', 20).filter((question) => question.counters);
    expect(counters.length).toBeGreaterThan(0);
  });

  it('shows counters for the counter questions and the worked hop on the line only after answering', async () => {
    await useLanguage('en');
    renderWithProviders(page());
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    let sawCounters = false;
    let sawHop = false;
    for (const question of expected('basic', 20)) {
      if (question.counters) {
        sawCounters = true;
        expect(screen.getByTestId('op-counters')).toBeInTheDocument();
      }
      const revealing = (question.line?.reveal ?? []).some((annotation) => annotation.kind === 'hop' && annotation.from.n !== annotation.to.n);
      if (revealing) {
        expect(document.querySelectorAll('.number-line-hop')).toHaveLength(0);
        sawHop = true;
      }
      answerCorrectly(question);
      if (revealing) expect(document.querySelectorAll('.number-line-hop').length).toBeGreaterThan(0);
      settle();
    }
    expect(sawCounters).toBe(true);
    expect(sawHop).toBe(true);
  });

  it('lets a student retry the same question after a wrong answer', async () => {
    await useLanguage('en');
    renderWithProviders(page());
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('basic', 10);
    const index = questions.findIndex((question) => ['choice', 'numeric'].includes(question.response.type));
    for (const question of questions.slice(0, index)) {
      answerCorrectly(question);
      settle();
    }
    const target = questions[index];
    expect(answerWrongly(target)).toBe(true);
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
    settle();
    expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', target.family);
    answerCorrectly(target);
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-correct');
  });

  it.each(['intermediate', 'advanced'] as const)('keeps maths left-to-right and leaks no raw key on a Hebrew page (%s)', async (difficulty) => {
    await useLanguage('he');
    renderWithProviders(page());
    fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected(difficulty, 20)) {
      for (const line of document.querySelectorAll('.number-line')) expect(line).toHaveAttribute('dir', 'ltr');
      for (const node of document.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      answerCorrectly(question);
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      settle();
    }
  });

  it('runs the timed challenge with direct numeric sums only', async () => {
    await useLanguage('en');
    renderWithProviders(page());
    fireEvent.click(screen.getByTestId('tr-mode-challenge'));
    fireEvent.click(screen.getByTestId('tr-count-10'));
    fireEvent.click(screen.getByTestId('tr-start'));
    expect(screen.getByTestId('tr-timer')).toBeInTheDocument();
    for (const question of expected('basic', 10, 'challenge')) {
      expect(FLUENCY_FAMILIES).toContain(question.family);
      expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      answerCorrectly(question);
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  });
});
