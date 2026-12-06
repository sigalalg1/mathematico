import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { SignedOpsLessonPage, type OpsLessonMode } from '../../../../pages/SignedOpsLessonPage';
import { renderWithProviders, resetLanguage, useLanguage } from '../../../../test/testUtils';
import { applyStep, readyPaths, resultOf, startSolver } from '../../../../signedNumbers/exprSolver';
import { formatRational } from '../../../../signedNumbers/rational';
import { isUndefined, parseExpr, pathKey } from '../../../../signedNumbers/exprTree';

const next = () => fireEvent.click(screen.getByTestId('lesson-next'));
const click = (id: string) => fireEvent.click(screen.getByTestId(id));
// The lesson sentences wrap maths in left-to-right isolates; the tests read the visible characters.
const text = (id: string) => (screen.getByTestId(id).textContent ?? '').replace(/[⁦-⁩]/g, '');

describe('powers and square-roots lessons', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  it.each([
    ['powers', 6],
    ['roots', 6],
  ] as [OpsLessonMode, number][])('%s is a %i-step lesson that ends with a link to its practice', async (mode, steps) => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode={mode} />);
    expect(screen.getAllByTestId(/^lesson-dot-/)).toHaveLength(steps);
    for (let index = 1; index < steps; index += 1) next();
    const link = screen.getByTestId('lesson-to-practice');
    expect(link.getAttribute('href')).toBe(mode === 'powers' ? '/grade/7/signed-numbers/powers' : '/grade/7/signed-numbers/square-roots');
  });

  it.each(['en', 'he'] as const)('has no raw translation keys on any step in %s', async (language) => {
    await useLanguage(language);
    for (const mode of ['powers', 'roots'] as OpsLessonMode[]) {
      const view = renderWithProviders(<SignedOpsLessonPage mode={mode} />);
      for (let index = 0; index < 6; index += 1) {
        expect(document.body.textContent, `${mode} step ${index}`).not.toMatch(/signedFoundation\.|\{\{/);
        if (index < 5) next();
      }
      view.unmount();
    }
  });

  it('powers: area grid, repeated multiplication, brackets, parity, growth and the order of operations', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="powers" />);
    expect(screen.getByTestId('prl-area-grid')).toHaveAttribute('data-side', '3');
    expect(screen.getByTestId('prl-area-grid').children).toHaveLength(9);
    click('prl-side-5');
    expect(screen.getByTestId('prl-area-grid').children).toHaveLength(25);
    expect(text('prl-area-equation')).toContain('= 5 × 5 = 25');
    expect(screen.getByTestId('prl-area-equation').querySelector('sup.math-exp')?.textContent).toBe('2');
    next();
    expect(text('prl-repeated-equation')).toContain('3 × 3 × 3 × 3 = 81');
    expect(text('prl-not-product')).toContain('= 81');
    expect(text('prl-not-product')).toContain('= 12');
    click('prl-base-5');
    click('prl-exp-3');
    expect(text('prl-repeated-equation')).toContain('5 × 5 × 5 = 125');
    next();
    expect(text('prl-bracket-lines')).toContain('9');
    click('prl-bracket-outside');
    expect(text('prl-bracket-lines')).toContain('−9');
    expect(text('prl-bracket-note')).toMatch(/No brackets/);
    click('prl-bracket-inside');
    expect(text('prl-bracket-note')).toMatch(/inside the base/);
    next();
    click('prl-parity-next');
    click('prl-parity-next');
    expect(text('prl-parity-rows')).toContain('−8');
    expect(text('prl-parity-note')).toMatch(/negative: the number of negative factors is 3/);
    click('prl-parity-next');
    expect(text('prl-parity-note')).toMatch(/positive: the number of negative factors is 4/);
    click('prl-parity-reset');
    expect(screen.getByTestId('prl-parity-rows').children).toHaveLength(1);
    next();
    click('prl-grow--1');
    expect(text('prl-grow-note')).toMatch(/jumps between −1 and 1/);
    click('prl-grow-1/2');
    expect(text('prl-grow-note')).toMatch(/shrinks/);
    click('prl-grow-3');
    expect(text('prl-grow-note')).toMatch(/grows/);
    next();
    // The order-of-operations solver: the power must be done before the product, and the minus after the power.
    const ops = () => Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="ev-op-"]'));
    expect(ops().length).toBeGreaterThanOrEqual(3);
    const parsed = parseExpr('-2^2 + 3 × (-2)');
    if (!parsed.ok) throw new Error('lesson expression');
    let state = startSolver(parsed.node);
    // The opposite is not ready while the power under it is pending.
    fireEvent.click(screen.getByTestId('ev-op-0'));
    expect(text('solver-feedback')).toMatch(/Not yet/i);
    while (state.outcome === 'running') {
      const path = readyPaths(state.current)[0];
      const result = resultOf(state.current, path);
      fireEvent.click(screen.getByTestId(`ev-op-${pathKey(path)}`));
      fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: isUndefined(result) ? 'undefined' : formatRational(result, 'auto') } });
      fireEvent.click(screen.getByTestId('solver-step-check'));
      state = applyStep(state, path, result);
    }
    expect(screen.getByTestId('mdl-solver-done')).toBeInTheDocument();
    expect(text('solver')).toContain('−10');
  });

  it('powers: a wrong typed power result is rejected with feedback and does not advance the solution', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="powers" />);
    for (let index = 0; index < 5; index += 1) next();
    const parsed = parseExpr('-2^2 + 3 × (-2)');
    if (!parsed.ok) throw new Error('lesson expression');
    const [power] = readyPaths(startSolver(parsed.node).current);
    fireEvent.click(screen.getByTestId(`ev-op-${pathKey(power)}`));
    fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: '5' } });
    fireEvent.click(screen.getByTestId('solver-step-check'));
    expect(screen.getByTestId('solver-feedback').textContent).not.toMatch(/signedFoundation\./);
    expect(screen.getByTestId('solver-feedback').textContent?.length).toBeGreaterThan(10);
    expect(screen.queryByTestId('mdl-solver-done')).toBeNull();
    expect(screen.getByTestId('solver-step-input')).toBeInTheDocument();
  });

  it('roots: side from area, principal root, perfect squares, bounds, the bar and a negative radicand', async () => {
    await useLanguage('en');
    renderWithProviders(<SignedOpsLessonPage mode="roots" />);
    expect(screen.getByTestId('prl-root-grid')).toHaveAttribute('data-side', '4');
    click('prl-area-25');
    expect(screen.getByTestId('prl-root-grid')).toHaveAttribute('data-side', '5');
    expect(text('prl-side-equation')).toContain('= 5');
    expect(text('prl-side-note')).toContain('the side is 5');
    next();
    expect(text('prl-principal-equation')).toContain('√16 = 4');
    click('prl-principal-solve');
    expect(text('prl-principal-solutions')).toContain('x = 4');
    expect(text('prl-principal-solutions')).toContain('x = −4');
    next();
    expect(text('prl-perfect-note')).toMatch(/numerator and of the denominator/);
    click('prl-perfect-0.49');
    expect(text('prl-perfect-equation')).toContain('= 0.7');
    expect(text('prl-perfect-note')).toMatch(/one decimal place/);
    click('prl-perfect-0');
    expect(text('prl-perfect-note')).toMatch(/0 × 0 = 0/);
    next();
    click('prl-between-30');
    expect(text('prl-between-note')).toContain('25 < 30 < 36');
    expect(text('prl-between-note')).toContain('5 < √30 < 6');
    next();
    expect(text('prl-bar-lines')).toContain('5');
    click('prl-bar-apart');
    expect(text('prl-bar-lines')).toContain('7');
    expect(screen.getByTestId('prl-bar-lines').querySelector('.math-root')).not.toBeNull();
    next();
    // √(5 − 14): the root is not ready until the radicand is calculated; then "undefined" is the right answer.
    fireEvent.click(screen.getByTestId('ev-op-root'));
    expect(text('solver-feedback')).toMatch(/Not yet/i);
    fireEvent.click(screen.getByTestId('ev-op-0'));
    fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: '-9' } });
    fireEvent.click(screen.getByTestId('solver-step-check'));
    fireEvent.click(screen.getByTestId('ev-op-root'));
    fireEvent.change(screen.getByTestId('solver-step-input'), { target: { value: '3' } });
    fireEvent.click(screen.getByTestId('solver-step-check'));
    expect(text('solver-feedback')).toMatch(/no square root/i);
    expect(screen.queryByTestId('mdl-solver-done')).toBeNull();
    fireEvent.click(screen.getByTestId('solver-undefined'));
    expect(screen.getByTestId('mdl-solver-done')).toBeInTheDocument();
  });

  it('roots in Hebrew: the lesson renders with right-to-left text and the radical bar', async () => {
    await useLanguage('he');
    renderWithProviders(<SignedOpsLessonPage mode="roots" />);
    expect(document.body.textContent).toMatch(/[֐-׿]/);
    next();
    next();
    click('prl-perfect-4/9');
    expect(document.querySelector('.math-root')).not.toBeNull();
  });
});
