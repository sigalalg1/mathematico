import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../test/testUtils';
import { setActiveBandOverride } from '../../bands/bands';
import { TrainingResultsScreen } from '../../training/components/TrainingResultsScreen';
import { readFox } from '../foxStore';
import type { TrainingSessionResult } from '../../types/training';

beforeEach(() => {
  localStorage.clear();
  setActiveBandOverride('primary');
});
afterEach(async () => {
  setActiveBandOverride(undefined);
  await resetLanguage();
});

function result(id: string, correct: number, incorrect: number): TrainingSessionResult {
  return {
    id,
    totalQuestions: correct + incorrect,
    correctCount: correct,
    incorrectCount: incorrect,
    accuracy: correct / Math.max(1, correct + incorrect),
    longestStreak: 3,
    averageMsPerQuestion: 2000,
    totalDurationMs: 20000,
  } as unknown as TrainingSessionResult;
}

function renderResults(r: TrainingSessionResult) {
  return renderWithProviders(
    <TrainingResultsScreen result={r} mode="practice" improvement={null} personalBest={null} onRetrySameConfiguration={() => {}} onChangeSettings={() => {}} backTo="/" backLabel="back" />,
  );
}

describe('practice summary rewards', () => {
  it('counts a practice with 5 answered questions once, wrong answers included, and announces the unlock', () => {
    renderResults(result('s1', 2, 3));
    expect(readFox('guest').count).toBe(1);
    expect(screen.getByTestId('fox-unlock').textContent).toContain('כדורגל');
    expect(screen.getByTestId('summary-fox-progress').textContent).toContain('עוד אימון אחד');
    cleanup();
    // the same summary again (re-render, reload): no second count, no second notice
    renderResults(result('s1', 2, 3));
    expect(readFox('guest').count).toBe(1);
    expect(screen.queryByTestId('fox-unlock')).toBeNull();
  });

  it('does not count fewer than 5 answered questions', () => {
    renderResults(result('s2', 2, 2));
    expect(readFox('guest').count).toBe(0);
    expect(screen.queryByTestId('fox-unlock')).toBeNull();
  });

  it('plays the chosen celebration dance instead of a random one', () => {
    localStorage.setItem('mathematico-fox:v1:guest', JSON.stringify({ v: 1, dance: 'dance-disco' }));
    renderResults(result('s3', 3, 2));
    expect(screen.getByTestId('fox-dance').getAttribute('data-variant')).toBe('2');
  });
});
