import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, screen } from '@testing-library/react';
import { renderWithProviders, resetLanguage } from '../../test/testUtils';
import { setActiveBandOverride } from '../../bands/bands';
import { TrainingResultsScreen } from '../../training/components/TrainingResultsScreen';
import { balanceOf, readFox } from '../foxStore';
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
  it('counts a practice with 5 answered questions once, wrong answers included, and shows what it earned', () => {
    renderResults(result('s1', 2, 3));
    // 5 answered * 2 + 2 correct * 3 = 16
    expect(readFox('guest').count).toBe(1);
    expect(balanceOf(readFox('guest'))).toBe(1016);
    expect(screen.getByTestId('summary-tokens-earned').textContent).toBe('הרווחת 16 אסימונים');
    expect(screen.getByTestId('summary-tokens-balance').textContent).toContain('1016 אסימונים');
    expect(screen.queryByTestId('summary-tokens-cap')).toBeNull();
    // the happy fox celebrates the earn (named, animated once) and the coin sits in the earn line
    expect(screen.getByTestId('fox-happy')).toHaveAttribute('aria-label', 'שועל שמח חוגג');
    expect(screen.getByTestId('fox-happy')).toHaveAttribute('data-animated', 'true');
    expect(screen.getByTestId('summary-tokens-earned').querySelector('img')?.getAttribute('src')).toBe('/brand/primary/tokens/token-coin.webp');
    cleanup();
    // the same summary again (re-render, reload): no second payment, no second earn line, balance unchanged
    renderResults(result('s1', 2, 3));
    expect(readFox('guest').count).toBe(1);
    expect(balanceOf(readFox('guest'))).toBe(1016);
    expect(screen.queryByTestId('summary-tokens-earned')).toBeNull();
    expect(screen.queryByTestId('fox-happy')).toBeNull();
    expect(screen.getByTestId('summary-tokens-balance').textContent).toContain('1016 אסימונים');
    // the balance-only state still links to my fox
    expect(screen.getByTestId('summary-fox-link')).toHaveAttribute('href', '/activity?tab=fox');
  });

  it('turns the balance line into a link to my fox', () => {
    renderResults(result('s9', 4, 5));
    const link = screen.getByTestId('summary-fox-link');
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', '/activity?tab=fox');
    expect(link.textContent).toBe('יש לך 1030 אסימונים · לשועל שלי›');
  });

  it('pluralises the linked balance in he and en', async () => {
    const { default: i18n } = await import('../../i18n');
    for (const [lng, count, text] of [
      ['he', 1, 'יש לך אסימון אחד · לשועל שלי'],
      ['he', 2, 'יש לך שני אסימונים · לשועל שלי'],
      ['he', 1050, 'יש לך 1050 אסימונים · לשועל שלי'],
      ['en', 1, 'You have 1 token · To my fox'],
      ['en', 1050, 'You have 1050 tokens · To my fox'],
    ] as const) {
      expect(i18n.t('myFox.balanceToFox', { lng, tokens: i18n.t('myFox.tokens', { lng, count }) })).toBe(text);
    }
  });

  it('says calmly that the daily limit was reached and still counts the practice', () => {
    renderResults(result('a', 5, 0)); // 25
    cleanup();
    renderResults(result('b', 5, 0));
    cleanup();
    renderResults(result('c', 5, 0));
    cleanup();
    renderResults(result('d', 5, 0)); // 100 today
    cleanup();
    renderResults(result('e', 5, 0));
    expect(readFox('guest').count).toBe(5);
    expect(balanceOf(readFox('guest'))).toBe(1100);
    expect(screen.queryByTestId('summary-tokens-earned')).toBeNull();
    expect(screen.getByTestId('summary-tokens-cap').textContent).toContain('מכסת האסימונים להיום');
  });

  it('does not count fewer than 5 answered questions and pays nothing', () => {
    renderResults(result('s2', 2, 2));
    expect(readFox('guest').count).toBe(0);
    expect(balanceOf(readFox('guest'))).toBe(1000);
    expect(screen.queryByTestId('summary-tokens-earned')).toBeNull();
  });

  it('plays the chosen celebration dance instead of a random one', () => {
    localStorage.setItem('mathematico-fox:v1:guest', JSON.stringify({ v: 1, dance: 'dance-disco' }));
    renderResults(result('s3', 3, 2));
    expect(screen.getByTestId('fox-dance').getAttribute('data-variant')).toBe('2');
  });
});

describe('happy fox with reduced motion', () => {
  it('stays on its first frame (no animation)', () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    try {
      renderResults(result('rm', 5, 0));
      expect(screen.getByTestId('fox-happy')).toHaveAttribute('data-animated', 'false');
    } finally {
      window.matchMedia = original;
    }
  });
});
