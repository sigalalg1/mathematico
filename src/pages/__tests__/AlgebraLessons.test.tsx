import { afterEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { AlgebraLessonPage, type AlgebraLessonMode } from '../AlgebraUnitPages';
import { renderWithProviders, resetLanguage, useLanguage } from '../../test/testUtils';

const RAW = /algebraUnit\.|signedFoundation\.|\{\{/;
const next = () => fireEvent.click(screen.getByTestId('lesson-next'));
const text = (testId: string) => screen.getByTestId(testId).textContent ?? '';

const PRACTICE: Record<AlgebraLessonMode, string> = {
  variable: '/grade/7/algebra/variable-meaning',
  words: '/grade/7/algebra/words-to-expressions',
  patterns: '/grade/7/algebra/number-patterns',
  substitution: '/grade/7/algebra/substituting',
  equality: '/grade/7/algebra/equal-expressions',
};
const MODES = Object.keys(PRACTICE) as AlgebraLessonMode[];
/** Lessons with a fifth step (the compound-substitution and constraint steps); the others have four. */
const STEPS: Partial<Record<AlgebraLessonMode, number>> = { words: 5, substitution: 5 };

describe('algebra lessons', () => {
  afterEach(async () => {
    await resetLanguage();
  });

  const walk = (mode: AlgebraLessonMode, language: 'en' | 'he') => {
    renderWithProviders(<AlgebraLessonPage mode={mode} />);
    expect(screen.getByTestId('algebra-lesson')).toHaveAttribute('data-mode', mode);
    const steps = STEPS[mode] ?? 4;
    for (let step = 0; step < steps; step += 1) {
      expect(document.body.textContent, `${mode} ${language} step ${step}`).not.toMatch(RAW);
      expect(screen.getByTestId(`lesson-dot-${step}`)).toBeInTheDocument();
      if (step < steps - 1) next();
    }
    expect(screen.queryByTestId('lesson-next')).toBeNull();
    expect(screen.getByTestId('lesson-to-practice')).toHaveAttribute('href', PRACTICE[mode]);
    if (language === 'he') expect(document.body.textContent).toMatch(/[֐-׿]/);
  };

  it.each(MODES)('%s: four steps, no raw keys in English, ending with a link to its practice', async (mode) => {
    await useLanguage('en');
    walk(mode, 'en');
  });

  it.each(MODES)('%s: four steps, no raw keys in Hebrew, ending with a link to its practice', async (mode) => {
    await useLanguage('he');
    walk(mode, 'he');
  });

  describe('variable', () => {
    it('the machine shows the output and a growing table of tried inputs', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="variable" />);
      expect(text('alg-machine-line')).toContain('8');
      fireEvent.click(screen.getByTestId('alg-machine-x-5'));
      expect(text('alg-machine-line')).toContain('17');
      fireEvent.click(screen.getByTestId('alg-machine-x--1'));
      const rows = within(screen.getByTestId('alg-machine-table')).getAllByRole('row');
      expect(rows).toHaveLength(4);
      expect(text('alg-machine-line').replace(/\s/g, '')).toContain('−1→×3→+2→−1'.replace(/−/g, text('alg-machine-line').includes('−') ? '−' : '-'));
    });

    it('names the coefficient, the variable and the constant of 5n + 3, and compares 3x, x + 3 and x³', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="variable" />);
      next();
      expect(screen.getByTestId('alg-role-note')).toHaveTextContent('Here it is 5');
      fireEvent.click(screen.getByTestId('alg-role-constant'));
      expect(screen.getByTestId('alg-role-note')).toHaveTextContent('Here it is 3');
      expect(screen.getByTestId('alg-role-expr').querySelectorAll('[data-on="true"]')).toHaveLength(1);
      expect(screen.getByTestId('alg-role-expr').querySelector('[data-on="true"]')).toHaveTextContent('3');
      next();
      expect(text('alg-three-note')).toContain('9');
      expect(text('alg-three-note')).toContain('27');
      fireEvent.click(screen.getByTestId('alg-three-x-4'));
      expect(text('alg-three-table')).toContain('64');
      expect(text('alg-three-table')).toContain('12');
      expect(text('alg-three-table')).toContain('7');
    });

    it('the same letter has the same value everywhere', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="variable" />);
      next();
      next();
      next();
      expect(text('alg-same-out')).toContain('= 9');
      fireEvent.click(screen.getByTestId('alg-same-x-4'));
      fireEvent.click(screen.getByTestId('alg-same-y-8'));
      expect(text('alg-same-out')).toContain('4 + 4 + 8');
      expect(text('alg-same-out')).toContain('= 16');
    });
  });

  describe('words', () => {
    it('shows the expression of a phrase and its value; 5 less than x and x less than 5 are different', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="words" />);
      expect(text('alg-word-expr')).toContain('x + 5');
      fireEvent.click(screen.getByTestId('alg-word-minusRev'));
      expect(text('alg-word-expr')).toContain('5 − x');
      expect(text('alg-word-note')).toContain('1');
      fireEvent.click(screen.getByTestId('alg-word-prodSum'));
      expect(text('alg-word-expr')).toContain('5(x + 3)');
      expect(text('alg-word-note')).toContain('35');
      next();
      expect(text('alg-order-table')).toContain('5 − 8 = -3'.replace('-', text('alg-order-table').includes('−3') ? '−' : '-'));
      expect(text('alg-order-note')).toContain('different');
      fireEvent.click(screen.getByTestId('alg-order-x-5'));
      expect(text('alg-order-note')).toContain('happen to give the same number');
    });

    it('twice the sum differs from the sum of twice', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="words" />);
      next();
      next();
      expect(text('alg-brackets-table')).toContain('14');
      expect(text('alg-brackets-table')).toContain('11');
      fireEvent.click(screen.getByTestId('alg-brackets-x-6'));
      expect(text('alg-brackets-table')).toContain('18');
      expect(text('alg-brackets-table')).toContain('15');
    });
  });

  describe('patterns', () => {
    it('draws the stage chosen and counts its dots', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="patterns" />);
      expect(screen.getByTestId('alg-pat-figure')).toHaveAttribute('data-dots', '7');
      expect(screen.getByTestId('alg-stage')).toHaveAttribute('data-dots', '7');
      expect(text('alg-pat-count')).toContain('7');
      fireEvent.click(screen.getByTestId('alg-pat-stage-5'));
      expect(screen.getByTestId('alg-stage')).toHaveAttribute('data-dots', '11');
      expect(within(screen.getByTestId('alg-pat-table')).getAllByRole('row')).toHaveLength(6);
    });

    it('the numbering changes the rule; 2n + 2 and 2(n + 1) always agree', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="patterns" />);
      next();
      expect(text('alg-dec-equation')).toContain('= 9');
      next();
      expect(text('alg-num-rule')).toContain('2n + 1');
      fireEvent.click(screen.getByTestId('alg-num-0'));
      expect(text('alg-num-rule')).toContain('2n + 3');
      expect(text('alg-num-table')).toContain('3');
      next();
      for (const n of [1, 3, 5, 8]) {
        fireEvent.click(screen.getByTestId(`alg-samepat-n-${n}`));
        expect(text('alg-samepat-table')).toContain(`= ${2 * n + 2}`);
        expect(text('alg-samepat-table')).toContain(`= ${2 * (n + 1)}`);
      }
    });
  });

  describe('substitution', () => {
    it('2x² − 3x at x = −2 is 14, and both occurrences are highlighted with brackets', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="substitution" />);
      expect(text('alg-sub-line')).toContain('(−2)');
      expect(screen.getByTestId('alg-sub-line').querySelectorAll('.al-hl')).toHaveLength(2);
      expect(text('alg-sub-note')).toMatch(/appears:\s*\u2066?2/);
      expect(text('alg-sub-note')).toContain('14');
      expect(screen.getByTestId('alg-sub-steps').textContent).toContain('14');
      fireEvent.click(screen.getByTestId('alg-sub-expr-2'));
      expect(screen.getByTestId('alg-sub-line').querySelectorAll('.al-hl')).toHaveLength(1);
      expect(text('alg-sub-note')).toContain('7');
    });

    it('brackets make the difference, a zero denominator is undefined, and a table reveals each output', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="substitution" />);
      next();
      expect(text('alg-br-line')).toContain('= 4');
      fireEvent.click(screen.getByTestId('alg-br-without'));
      expect(text('alg-br-line')).toContain('−4');
      next();
      expect(text('alg-undef-note')).toContain('undefined');
      fireEvent.click(screen.getByTestId('alg-undef-x-5'));
      expect(text('alg-undef-note')).toContain('has a value');
      expect(text('alg-undef-line')).toContain('= 2');
      next();
      fireEvent.click(screen.getByTestId('alg-table-reveal--2'));
      expect(text('alg-table-row--2')).toContain('14');
      fireEvent.click(screen.getByTestId('alg-table-reveal-1'));
      expect(text('alg-table-row-1')).toMatch(/−1|-1/);
    });

    it('compound step: 2(a + b) is 6 for every pair with a + b = 3, while 2a + b changes', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="substitution" />);
      next();
      next();
      next();
      next();
      expect(text('alg-cmp-given')).toContain('a + b = 3');
      const seen = new Set<string>();
      for (const [index, mixed] of [[0, 4], [1, 3], [2, 8], [3, -1]]) {
        fireEvent.click(screen.getByTestId(`alg-cmp-pair-${index}`));
        const table = text('alg-cmp-table');
        expect(table).toContain('2 · 3 = 6');
        const row = within(screen.getByTestId('alg-cmp-table')).getByText(/^2 · .*\+/).textContent ?? '';
        expect(row.replace(/−/g, '-')).toContain(`= ${mixed}`);
        seen.add(String(mixed));
        expect(text('alg-cmp-note')).toContain('always');
      }
      expect(seen.size).toBe(4);
      // A negative number is bracketed in the substitution line.
      fireEvent.click(screen.getByTestId('alg-cmp-pair-2'));
      expect(text('alg-cmp-table')).toContain('(−2)');
    });
  });

  describe('words: the constraint step', () => {
    it('50 seedlings in two greenhouses: a in A means 50 − a in B and 2a + 3(50 − a) kg', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="words" />);
      next();
      next();
      next();
      next();
      expect(text('alg-con-table')).toContain('50 − 20 = 30');
      expect(text('alg-con-table')).toContain('= 130');
      for (const a of [10, 30, 40]) {
        fireEvent.click(screen.getByTestId(`alg-con-a-${a}`));
        expect(text('alg-con-table')).toContain(`50 − ${a} = ${50 - a}`);
        expect(text('alg-con-table')).toContain(`= ${2 * a + 3 * (50 - a)}`);
        expect(text('alg-con-note')).toContain(String(50 - a));
      }
    });
  });

  describe('equality', () => {
    it('x² and 2x agree at 2 but not at 3: one example proves nothing', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="equality" />);
      expect(text('alg-eq-note')).toContain('different');
      fireEvent.click(screen.getByTestId('alg-eq-x-2'));
      expect(text('alg-eq-note')).toContain('equal');
      expect(text('alg-eq-note')).toContain('only one value');
      fireEvent.click(screen.getByTestId('alg-eq-x-3'));
      expect(text('alg-eq-note')).toContain('different');
    });

    it('a counterexample for 3x + 1 = 2x + 3 exists, the value 2 does not give one', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="equality" />);
      next();
      fireEvent.click(screen.getByTestId('alg-counter-x-2'));
      expect(text('alg-counter-result')).toContain('Equal here');
      fireEvent.click(screen.getByTestId('alg-counter-x-0'));
      expect(text('alg-counter-result')).toContain('statement is false');
    });

    it('the rectangle shows 3(x + 2) = 3x + 6 for the chosen x', async () => {
      await useLanguage('en');
      renderWithProviders(<AlgebraLessonPage mode="equality" />);
      next();
      next();
      expect(screen.getByTestId('alg-struct-fig')).toHaveAttribute('data-dots', '6');
      next();
      expect(screen.getByTestId('alg-rect')).toBeInTheDocument();
      expect(text('alg-dist-a')).toContain('= 15');
      expect(text('alg-dist-b')).toContain('= 15');
      fireEvent.click(screen.getByTestId('alg-dist-x-5'));
      expect(text('alg-dist-a')).toContain('= 21');
      expect(text('alg-dist-b')).toContain('= 21');
    });
  });
});
