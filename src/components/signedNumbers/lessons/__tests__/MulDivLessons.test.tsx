import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SignedOpsLessonPage, type OpsLessonMode } from '../../../../pages/SignedOpsLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../../test/testUtils';

const next = () => fireEvent.click(screen.getByTestId('lesson-next'));
const click = (id: string) => fireEvent.click(screen.getByTestId(id));
const text = (id: string) => screen.getByTestId(id).textContent ?? '';

describe('multiplication, division and order-of-operations lessons', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  it.each([
    ['multiplication', 5],
    ['division', 5],
    ['orderOps', 6],
  ] as [OpsLessonMode, number][])('%s is a %i-step lesson that ends with a link to its practice', async (mode, steps) => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode={mode} />);
    expect(screen.getAllByTestId(/^lesson-dot-/)).toHaveLength(steps);
    for (let index = 1; index < steps; index += 1) next();
    expect(screen.getByTestId('lesson-to-practice')).toBeInTheDocument();
  });

  it.each(['en', 'he'] as const)('has no raw translation keys on any step in %s', async (language) => {
    await useLanguage(language);
    for (const [mode, steps] of [['multiplication', 5], ['division', 5], ['orderOps', 6]] as [OpsLessonMode, number][]) {
      const view = renderWithProviders(<SignedOpsLessonPage mode={mode} />);
      for (let index = 0; index < steps; index += 1) {
        expect(document.body.textContent, `${mode} step ${index}`).not.toMatch(/signedFoundation\.|\{\{/);
        if (index < steps - 1) next();
      }
      view.unmount();
    }
  });

  it('multiplication: the pattern goes on past zero, the sign rule and parity respond to taps', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="multiplication" />);
    for (let row = 0; row < 4; row += 1) click('mdl-pattern-next');
    expect(text('mdl-pattern')).toContain('0 × (−2) = 0');
    expect(text('mdl-pattern')).toContain('(−1) × (−2) = 2');
    expect(text('mdl-pattern-note')).toMatch(/negative times a negative is a positive/);
    next();
    expect(text('mdl-sign-equation')).toContain('6 × 4 = 24');
    click('mdl-sign-first');
    expect(text('mdl-sign-equation')).toContain('(−6) × 4 = -24'.replace('-24', '−24'));
    expect(text('mdl-sign-explain')).toMatch(/different/);
    click('mdl-sign-second');
    expect(text('mdl-sign-equation')).toContain('(−6) × (−4) = 24');
    expect(text('mdl-sign-explain')).toMatch(/same/);
    next();
    click('mdl-parity-1');
    expect(text('mdl-parity-note')).toMatch(/Negative factors: 2, an even number/);
    expect(text('mdl-parity-product')).toMatch(/= 60/);
    next();
    click('mdl-factor-1/2');
    expect(text('mdl-magnitude-note')).toMatch(/smaller/);
    click('mdl-factor-0');
    expect(text('mdl-magnitude-note')).toMatch(/0/);
    click('mdl-factor--2');
    expect(text('mdl-magnitude-equation')).toContain('= −12');
    next();
    click('mdl-laws-smart');
    expect(text('mdl-laws-lines')).toContain('100 × 7');
    expect(text('mdl-laws-lines')).toContain('700');
  });

  it('division: fact families, reciprocal versus opposite, zero and the non-laws', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="division" />);
    expect(text('mdl-family')).toContain('(−12) ÷ (−3) = 4');
    click('mdl-fact-1');
    expect(text('mdl-family')).toContain('10 ÷ (−5) = −2');
    next();
    click('mdl-sign-second');
    expect(text('mdl-sign-equation')).toContain('12 ÷ (−3) = −4');
    next();
    click('mdl-recip--4');
    expect(text('mdl-recip-table')).toContain('4');
    click('mdl-recip-0');
    expect(screen.getByTestId('mdl-recip-none')).toBeInTheDocument();
    next();
    click('mdl-zero-overZero');
    expect(text('mdl-zero-result')).toMatch(/5 ÷ 0 = undefined/);
    expect(text('mdl-zero-note')).toMatch(/undefined/);
    click('mdl-zero-zeroOver');
    expect(text('mdl-zero-result')).toMatch(/= 0/);
    next();
    click('mdl-notlaw-associative');
    expect(text('mdl-notlaw-left')).toContain('= 3');
    expect(text('mdl-notlaw-right')).toContain('= 12');
  });

  it('order of operations: the solver is guided and forces multiplication first', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="orderOps" />);
    click('mdl-op-×');
    expect(text('mdl-op-equation')).toContain('(−12) × 4 = −48');
    next();
    expect(screen.queryByTestId('solver-mode-final')).toBeNull();
    const ops = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="ev-op-"]'));
    fireEvent.click(ops.find((op) => op.getAttribute('data-testid') === 'ev-op-root')!);
    expect(text('solver-feedback')).toMatch(/multiplication and division come before/i);
    fireEvent.click(screen.getByTestId('ev-op-1'));
    fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: '6' } });
    fireEvent.click(screen.getByTestId('solver-step-check'));
    fireEvent.click(screen.getByTestId('ev-op-root'));
    fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: '2' } });
    fireEvent.click(screen.getByTestId('solver-step-check'));
    expect(screen.getByTestId('mdl-solver-done')).toBeInTheDocument();
    next();
    fireEvent.click(screen.getByTestId('ev-op-root'));
    expect(text('solver-feedback')).toMatch(/left to right/i);
    next();
    click('mdl-minus-diff');
    expect(text('mdl-minus-lines')).toContain('9');
    next();
    expect(screen.getAllByTestId(/^ev-op-/).length).toBeGreaterThanOrEqual(3);
    next();
    fireEvent.click(screen.getByTestId('ev-op-1.0'));
    fireEvent.click(screen.getByTestId('solver-undefined'));
    expect(screen.getByTestId('mdl-solver-done')).toBeInTheDocument();
    expect(text('solver')).toMatch(/Undefined/);
  });
});
