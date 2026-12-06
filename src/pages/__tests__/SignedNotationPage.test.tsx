import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import { generateNotationQuestions, notationActivity } from '../../signedNumbers/units/notationQuestions';

// The practice page mocks Math.random to 0.5, so the session seed is the same one the page draws.
const SEED = Math.floor(0.5 * 0x7fffffff);
const expected = (difficulty: 'basic' | 'intermediate' | 'advanced', count: number) =>
  generateNotationQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const renderPage = () => renderWithProviders(<SignedPracticePage activity={notationActivity} titleKey="signedFoundation.notation.gameName" />);

describe('Abbreviated notation practice (Chapter 9)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers the shared setup: three levels, 5/10/20 questions and no timed challenge', async () => {
    await useLanguage('en');
    renderPage();
    for (const level of ['basic', 'intermediate', 'advanced']) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/personal challenge/i)).not.toBeInTheDocument();
  });

  it.each(['basic', 'intermediate', 'advanced'] as const)(
    'every %s question can be answered correctly through the UI (tap, choose signs, type, build)',
    async (difficulty) => {
      await useLanguage('en');
      renderPage();
      fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
      fireEvent.click(screen.getByTestId('tr-count-20'));
      fireEvent.click(screen.getByTestId('tr-start'));
      for (const question of expected(difficulty, 20)) {
        expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
        answerCorrectly(question);
        expect(screen.getByTestId('sn-feedback'), question.family).toHaveClass('is-correct');
        settle();
      }
      expect(screen.getByTestId('tr-results')).toBeInTheDocument();
    },
  );

  it('uses signs, typed expressions, built forms, numbers and choices across the tiers', () => {
    const kinds = new Set((['basic', 'intermediate', 'advanced'] as const).flatMap((level) => expected(level, 20).map((question) => question.response.type)));
    for (const kind of ['signs', 'expression', 'build', 'numeric', 'choice']) expect(kinds.has(kind as never), kind).toBe(true);
  });

  it('lets a student retry the same question after a wrong answer, and explains a right total with a wrong rewrite', async () => {
    await useLanguage('en');
    renderPage();
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('intermediate', 10);
    const index = questions.findIndex((question) => question.response.type === 'expression');
    expect(index).toBeGreaterThanOrEqual(0);
    for (const question of questions.slice(0, index)) {
      answerCorrectly(question);
      settle();
    }
    const target = questions[index];
    // Type only the TOTAL of the right terms: the wrong kind of "right".
    if (target.response.type !== 'expression') throw new Error('expression expected');
    const total = target.response.terms.reduce((sum, value) => sum + value.n / value.d, 0);
    fireEvent.change(screen.getByTestId('op-expression'), { target: { value: String(Math.round(total * 1000) / 1000) } });
    fireEvent.click(screen.getByTestId('sn-check'));
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
    expect(screen.getByTestId('sn-feedback').textContent).toMatch(/total is right|Check each term/i);
    settle();
    expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', target.family);
    answerCorrectly(target);
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-correct');
  });

  it('can retry after a wrong choice or sign selection', async () => {
    await useLanguage('en');
    renderPage();
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('basic', 10);
    const index = questions.findIndex((question) => ['choice', 'signs'].includes(question.response.type));
    for (const question of questions.slice(0, index)) {
      answerCorrectly(question);
      settle();
    }
    const target = questions[index];
    expect(answerWrongly(target)).toBe(true);
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
    settle();
    answerCorrectly(target);
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-correct');
  });

  it('keeps the maths left-to-right and leaks no raw key on a Hebrew page', async () => {
    await useLanguage('he');
    renderPage();
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('advanced', 20)) {
      for (const node of document.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      answerCorrectly(question);
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      settle();
    }
  });
});
