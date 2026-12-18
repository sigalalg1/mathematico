import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PercentRing } from '../PercentRing';
import { MistakesReview } from '../MistakesReview';
import { looksInternal, percentCorrect, resolveReviewPrompt, reviewItemsFromPractice } from '../summaryReview';

describe('summary review', () => {
  it('computes the rounded percent', () => {
    expect(percentCorrect(4, 5)).toBe(80);
    expect(percentCorrect(0, 0)).toBe(0);
    expect(percentCorrect(1, 3)).toBe(33);
  });

  it('exposes the ring as an image with its label', () => {
    render(<PercentRing percent={80} label="80% נכונות" testId="ring" />);
    expect(screen.getByRole('img', { name: '80% נכונות' })).toBeTruthy();
  });

  it.each([
    [0, '0%'],
    [40, '40%'],
    [100, '100%'],
    [66.6, '67%'],
    [33.4, '33%'],
    [140, '100%'],
    [-5, '0%'],
  ])('ring shows %s as %s and fills the matching arc', (percent, shown) => {
    render(<PercentRing percent={percent} label="x" testId="ring" />);
    expect(screen.getByTestId('ring').textContent).toBe(shown);
    const dash = document.querySelector('.sr-ring-fill')!.getAttribute('stroke-dasharray')!;
    const filled = Number(dash.split(' ')[0]);
    const circ = 2 * Math.PI * 42;
    expect(filled / circ).toBeCloseTo(Number(shown.replace('%', '')) / 100, 3);
  });

  it('keeps only wrong practice answers and renders the correct answer', () => {
    const items = reviewItemsFromPractice([
      { questionId: 'a', prompt: '2+2', answer: '4', correctAnswer: '4', isCorrect: true, elapsedMs: 1 },
      { questionId: 'b', prompt: '3+3', answer: '7', correctAnswer: '6', isCorrect: false, elapsedMs: 1 },
    ]);
    expect(items).toHaveLength(1);
    render(<MistakesReview items={items} />);
    expect(screen.getByTestId('review-correct').textContent).toContain('6');
    expect(screen.getByTestId('review-mine').textContent).toContain('7');
  });

  describe('resolveReviewPrompt', () => {
    const dict: Record<string, string> = { 'k.pairs': 'מצאו זוג שבו {{amount}} פעמים', 'k.unit': 'אורך {{u}}', 'unit.cm': 'ס״מ' };
    const t = (key: string, params?: Record<string, unknown>) => (dict[key] ?? key).replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(params?.[name]));
    const exists = (key: string) => key in dict;

    it('shows the translated promptKey with its params when the raw prompt is internal', () => {
      expect(resolveReviewPrompt({ prompt: 'times 5', promptKey: 'k.pairs', promptParams: { amount: 5 } }, t, exists)).toBe('מצאו זוג שבו 5 פעמים');
    });

    it('translates "i18n:" param values', () => {
      expect(resolveReviewPrompt({ prompt: 'unit book', promptKey: 'k.unit', promptParams: { u: 'i18n:unit.cm' } }, t, exists)).toBe('אורך ס״מ');
    });

    it('falls back to the raw prompt without a key, with a missing key, or when the prompt is already plain math', () => {
      expect(resolveReviewPrompt({ prompt: 'times 5' }, t, exists)).toBe('times 5');
      expect(resolveReviewPrompt({ prompt: 'times 5', promptKey: 'k.missing' }, t, exists)).toBe('times 5');
      expect(resolveReviewPrompt({ prompt: '20 + 30 = ?', promptKey: 'k.pairs', promptParams: { amount: 1 } }, t, exists)).toBe('20 + 30 = ?');
      expect(resolveReviewPrompt({ prompt: 'XVI − VI', promptKey: 'k.pairs' }, t, exists)).toBe('XVI − VI');
    });

    it('tells internal strings from readable ones', () => {
      expect(looksInternal('times 5')).toBe(true);
      expect(looksInternal('grade5N.compare.q.pairs.times')).toBe(true);
      expect(looksInternal('7 × 8')).toBe(false);
      expect(looksInternal('3 cm')).toBe(false);
      expect(looksInternal('מה המספר?')).toBe(false);
    });

    it('carries promptKey from a practice record, and old records without it still work', () => {
      const items = reviewItemsFromPractice([
        { questionId: 'a', prompt: 'times 5', promptKey: 'k.pairs', promptParams: { amount: 5 }, answer: '(1, 2)', correctAnswer: '(3, 15)', isCorrect: false, elapsedMs: 1 },
        { questionId: 'b', prompt: 'old', answer: 'x', correctAnswer: 'y', isCorrect: false, elapsedMs: 1 },
      ]);
      expect(items[0].promptKey).toBe('k.pairs');
      expect(items[1].promptKey).toBeUndefined();
    });
  });
});
