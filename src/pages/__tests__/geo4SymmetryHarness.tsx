import { act, fireEvent, screen } from '@testing-library/react';
import { expect, vi } from 'vitest';
import { answerCorrectly } from '../../test/geo4Driver';
import type { Geo4Difficulty, Geo4Question } from '../../geometry4/question';

/** Shared helpers of the G4G-05 page tests (a session played through the real UI). */
export const SEED = Math.floor(0.5 * 0xffffffff);
export const settle = (ms = 4000) => act(() => void vi.advanceTimersByTime(ms));
export const RAW = /geometry4\.|g4g05\.|\{\{|undefined|NaN/;
export const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];

export function startSession(difficulty: Geo4Difficulty) {
  fireEvent.click(screen.getByTestId(`tr-difficulty-${difficulty}`));
  fireEvent.click(screen.getByTestId('tr-count-20'));
  fireEvent.click(screen.getByTestId('tr-start'));
}

/** A clearly wrong answer through the UI; returns how to clear it before retrying. */
export function answerBadly(q: Geo4Question): () => void {
  const r = q.response;
  const reset = () => {
    const button = screen.queryByTestId('geo4-reset');
    if (button && !(button as HTMLButtonElement).disabled) fireEvent.click(button);
  };
  switch (r.type) {
    case 'choice':
      fireEvent.click(screen.getByTestId(`geo4-option-${r.options.find((o) => !q.evaluate(o.id).correct)!.id}`));
      return () => undefined;
    case 'count':
      fireEvent.change(screen.getByTestId('geo4-count-input'), { target: { value: '999' } });
      fireEvent.click(screen.getByTestId('geo4-check'));
      return () => undefined;
    case 'symgrid': {
      const full = new Set(q.solution === '' ? [] : q.solution.split(';'));
      const extra = [...document.querySelectorAll('[data-testid^="sym-cell-"]')].map((el) => el.getAttribute('data-testid')!.slice(9)).find((key) => !full.has(key) && !r.given.includes(key));
      if (extra) fireEvent.click(screen.getByTestId(`sym-cell-${extra}`));
      fireEvent.click(screen.getByTestId('geo4-check'));
      return reset;
    }
    case 'axes':
      if (q.solution === '') {
        fireEvent.click(document.querySelector('[data-testid^="axis-"]')!);
        fireEvent.click(screen.getByTestId('geo4-check'));
        return reset;
      }
      fireEvent.click(screen.getByTestId('axes-none'));
      return () => undefined;
    case 'multi':
      if (q.solution === '') fireEvent.click(screen.getByTestId(`geo4-multi-${r.options[0].id}`));
      fireEvent.click(screen.getByTestId('geo4-check'));
      return reset;
    case 'turn':
      fireEvent.click(screen.getByTestId('geo4-check'));
      return () => undefined;
    default:
      throw new Error(`no wrong answer for ${r.type}`);
  }
}

/** Plays a whole session: every question is first answered wrongly (and explained), then correctly. */
export function playSession(expected: Geo4Question[], declared: Set<string>) {
  const seen = new Set<string>();
  for (const q of expected) {
    expect(screen.getByTestId('geo4-question')).toHaveAttribute('data-family', q.family);
    expect(document.body.textContent).not.toMatch(RAW);
    seen.add(q.family);
    const clear = answerBadly(q);
    const feedback = screen.getByTestId('geo4-feedback');
    expect(feedback, q.family).toHaveClass('is-wrong');
    expect(feedback.textContent!.length).toBeGreaterThan(8);
    expect(feedback.textContent).not.toMatch(RAW);
    settle(2600);
    clear();
    answerCorrectly(q);
    expect(screen.getByTestId('geo4-feedback'), q.family).toHaveClass('is-correct');
    expect(screen.getByTestId('geo4-feedback').textContent).not.toMatch(RAW);
    settle();
  }
  for (const family of seen) expect(declared.has(family), family).toBe(true);
  expect(screen.getByTestId('tr-results')).toBeInTheDocument();
  return seen;
}
