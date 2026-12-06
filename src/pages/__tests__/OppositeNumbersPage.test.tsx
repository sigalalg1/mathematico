import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { OppositeNumbersPage } from '../OppositeNumbersPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';
import { answerCorrectly, answerWrongly } from '../../test/signedDriver';
import { generateOppositeQuestions } from '../../signedNumbers/units/oppositeQuestions';

const SEED = Math.floor(0.5 * 0x7fffffff);
const expected = (difficulty: 'basic' | 'intermediate' | 'advanced', count: number) =>
  generateOppositeQuestions({ difficulty, count, seed: SEED }).map((entry) => entry.payload!);
const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));

describe('Opposite Numbers practice (Unit 3)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });
  afterEach(async () => {
    vi.useRealTimers();
    await resetLanguage();
  });

  it('offers the shared setup: three levels, 5/10/20 questions, no challenge', async () => {
    await useLanguage('en');
    renderWithProviders(<OppositeNumbersPage />);
    for (const level of ['basic', 'intermediate', 'advanced']) expect(screen.getByTestId(`tr-difficulty-${level}`)).toBeInTheDocument();
    for (const count of [5, 10, 20]) expect(screen.getByTestId(`tr-count-${count}`)).toBeInTheDocument();
    expect(screen.queryByText(/personal challenge/i)).not.toBeInTheDocument();
  });

  it.each(['basic', 'intermediate', 'advanced'] as const)(
    'every %s question can be answered correctly through the UI, tapping, typing, ordering or picking',
    async (difficulty) => {
      await useLanguage('en');
      renderWithProviders(<OppositeNumbersPage />);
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

  it('uses more than multiple choice: numbers are typed, points are placed, tables and pairs are completed', async () => {
    const kinds = new Set(
      (['basic', 'intermediate', 'advanced'] as const).flatMap((level) => expected(level, 20).map((question) => question.response.type)),
    );
    for (const kind of ['numeric', 'place', 'table', 'pair', 'pickPoint', 'choice']) expect(kinds.has(kind as never), kind).toBe(true);
  });

  it('shows the worked answer on the line only after the student has answered', async () => {
    await useLanguage('en');
    renderWithProviders(<OppositeNumbersPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('intermediate', 20)) {
      const revealing = (question.line?.reveal ?? []).length > 0;
      if (revealing) {
        // Before answering: no span, hop or correct marker is drawn.
        expect(document.querySelectorAll('.number-line-span, .number-line-hop, .number-line-marker-correct')).toHaveLength(0);
      }
      answerCorrectly(question);
      if (revealing) {
        expect(document.querySelectorAll('.number-line-span, .number-line-hop, .number-line-marker-correct').length).toBeGreaterThan(0);
      }
      settle();
    }
  });

  it('lets a student retry the same question after a wrong answer', async () => {
    await useLanguage('en');
    renderWithProviders(<OppositeNumbersPage />);
    fireEvent.click(screen.getByTestId('tr-start'));
    const questions = expected('basic', 10);
    const index = questions.findIndex((question) => ['choice', 'pickPoint', 'numeric'].includes(question.response.type));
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

  it('keeps every line left-to-right and leaks no raw keys on a Hebrew page', async () => {
    await useLanguage('he');
    renderWithProviders(<OppositeNumbersPage />);
    fireEvent.click(screen.getByTestId('tr-difficulty-intermediate'));
    fireEvent.click(screen.getByTestId('tr-count-20'));
    fireEvent.click(screen.getByTestId('tr-start'));
    for (const question of expected('intermediate', 20)) {
      for (const line of document.querySelectorAll('.number-line')) expect(line).toHaveAttribute('dir', 'ltr');
      for (const node of document.querySelectorAll('.math-text')) expect(node).toHaveAttribute('dir', 'ltr');
      expect(document.body.textContent).not.toMatch(/signedFoundation\./);
      answerCorrectly(question);
      settle();
    }
  });
});
