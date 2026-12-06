import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { SignedPracticePage } from '../SignedPracticePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import { generateSubtractionQuestions, subtractionActivity } from '../../signedNumbers/units/subtractionQuestions';

const SEED = Math.floor(0.5 * 0x7fffffff);
const expected = (difficulty: 'basic' | 'intermediate' | 'advanced', count: number) =>
  generateSubtractionQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
const page = () => <SignedPracticePage activity={subtractionActivity} titleKey="signedFoundation.subtraction.gameName" />;

describe('Signed Subtraction practice (chapter 8)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers three levels, 5/10/20 questions and the optional challenge', async () => {
    await useLanguage('en');
    renderWithProviders(page());
    for (const level of ['basic', 'intermediate', 'advanced']) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(subtractionActivity.capabilities.supportsChallenge).toBe(true);
  });

  it.each(['basic', 'intermediate', 'advanced'] as const)('every %s question can be answered correctly through the real UI', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(page());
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

  it('shows a misconception message for a known wrong answer', async () => {
    await useLanguage('en');
    renderWithProviders(page());
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('basic', 10)) {
      if (question.response.type === 'numeric' && (question.traps ?? []).length > 0) {
        fireEvent.change(screen.getByTestId('sn-entry'), { target: { value: question.traps![0].answer } });
        fireEvent.click(screen.getByTestId('sn-check'));
        expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
        expect(screen.getByTestId('sn-feedback').querySelector('.sn-feedback-misconception')).not.toBeNull();
        return;
      }
      answerCorrectly(question);
      settle();
    }
    throw new Error('no numeric question with a trap in the session');
  });

  it('builds challenge sessions from direct numeric differences only', async () => {
    const questions = generateSubtractionQuestions({ difficulty: 'basic', count: 10, seed: 3, mode: 'challenge' }).map((q) => q.payload!);
    expect(questions.every((q) => q.response.type === 'numeric')).toBe(true);
  });

  it('keeps the maths left-to-right and leaks no raw key on a Hebrew page', async () => {
    await useLanguage('he');
    renderWithProviders(page());
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('advanced', 20)) {
      for (const line of document.querySelectorAll('.number-line')) expect(line).toHaveAttribute('dir', 'ltr');
      for (const node of document.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      answerCorrectly(question);
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      settle();
    }
  });

  it('keeps the basic and intermediate Hebrew pages free of raw keys too', async () => {
    await useLanguage('he');
    for (const difficulty of ['basic', 'intermediate'] as const) {
      const { unmount } = renderWithProviders(page());
      fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
      fireEvent.click(screen.getByTestId('tr-count-20'));
      fireEvent.click(screen.getByTestId('tr-start'));
      for (const question of expected(difficulty, 20)) {
        expect(document.body.textContent).not.toMatch(/signedFoundation\./);
        answerCorrectly(question);
        settle();
      }
      unmount();
    }
  });
});
