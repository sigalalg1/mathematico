import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { AbsoluteValuePage } from '../AbsoluteValuePage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import { generateAbsoluteQuestions } from '../../signedNumbers/units/absoluteQuestions';

/** With Math.random fixed at 0.5 the session seed is known, so the questions can be predicted. */
const SEED = Math.floor(0.5 * 0x7fffffff);
const expected = (difficulty: 'basic' | 'intermediate' | 'advanced', count: number) =>
  generateAbsoluteQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);

const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));

describe('Absolute Value practice (Unit 2)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers three levels and 5/10/20 questions, with no speed challenge', async () => {
    await useLanguage('en');
    renderWithProviders(<AbsoluteValuePage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Absolute Value' })).toBeInTheDocument();
    for (const level of ['basic', 'intermediate', 'advanced']) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/personal challenge/i)).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Signed Numbers/i })).toHaveAttribute('href', '/grade/7/signed-numbers');
  });

  it('plays a whole session of generated questions, whatever answer type each one needs, to the results screen', async () => {
    await useLanguage('en');
    renderWithProviders(<AbsoluteValuePage />);
    fireEvent.click(screen.getByTestId('tr-count-5'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('basic', 5)) {
      expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', question.family);
      answerCorrectly(question);
      expect(screen.getByTestId('sn-feedback')).toHaveClass('is-correct');
      settle();
    }
    expect(screen.getByTestId('tr-results')).toBeInTheDocument();
    expect(screen.getByTestId('tr-results')).toHaveTextContent('5');
  });

  it.each(['intermediate', 'advanced'] as const)('every %s question can be answered correctly through the UI', async (difficulty) => {
    await useLanguage('en');
    renderWithProviders(<AbsoluteValuePage />);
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

  it('explains a wrong answer, keeps the same question, and only moves on after the right answer', async () => {
    await useLanguage('en');
    renderWithProviders(<AbsoluteValuePage />);
    fireEvent.click(screen.getByTestId('tr-start'));
    const [first] = expected('basic', 10);
    expect(answerWrongly(first)).toBe(true);
    expect(screen.getByTestId('sn-feedback')).toHaveClass('is-wrong');
    expect(screen.getByTestId('sn-feedback')).toHaveTextContent('Not quite.');
    settle(); // back to the same question, ready for another try
    expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', first.family);
    expect(screen.queryByTestId('tr-results')).not.toBeInTheDocument();
    answerCorrectly(first);
    settle();
    const [, second] = expected('basic', 10);
    expect(screen.getByTestId('sn-scene')).toHaveAttribute('data-family', second.family);
  });

  it('keeps every mathematical expression left-to-right on a Hebrew page and leaks no raw keys', async () => {
    await useLanguage('he');
    renderWithProviders(<AbsoluteValuePage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-advanced'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    let mathNodes = 0;
    for (const question of expected('advanced', 20)) {
      const math = document.querySelectorAll('.math-text');
      mathNodes += math.length;
      for (const node of math) expect(node).toHaveAttribute('dir', 'ltr');
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      for (const line of document.querySelectorAll('.number-line')) expect(line).toHaveAttribute('dir', 'ltr');
      answerCorrectly(question);
      for (const node of document.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      settle();
    }
    expect(mathNodes).toBeGreaterThan(10);
  });
});
