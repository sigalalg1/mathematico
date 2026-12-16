import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PercentRing } from '../PercentRing';
import { MistakesReview } from '../MistakesReview';
import { percentCorrect, reviewItemsFromPractice } from '../summaryReview';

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
});
