import { describe, expect, it } from 'vitest';
import { evaluate, parseExpr, toText, bin, grp, num } from '../../../signedNumbers/exprTree';
import { toNumber } from '../../../signedNumbers/rational';
import { seededRandom } from '../../../utils/random';
import { FIRST_SHAPES, ORDER_BUILDERS, ORDER_LIMIT, SHAPES, generateExpression, leftToRight, nextPaths, pairTexts, solve, treeOf, valueOf } from '../order';
import { LEVELS, forEachQuestion } from './soundness';

describe('C05 order of operations on natural numbers', () => {
  it('builds sound questions for every activity and level', () => {
    for (const [id, build] of Object.entries(ORDER_BUILDERS)) forEachQuestion(build, 60, () => undefined, 7, id === 'g3OrderFirst' ? 3 : 4);
  });

  it('prints and walks the classic examples with the rule applied', () => {
    const plain = treeOf([2, 3, 4], { ops: ['+', '×'] });
    expect(toText(plain)).toBe('2 + 3 × 4');
    expect(valueOf(plain)).toBe(14);
    expect(leftToRight(plain)).toBe(20);
    expect(solve(plain, 100)!.map((step) => step.opText)).toEqual(['3 × 4', '2 + 12']);
    const bracket = treeOf([2, 3, 4], { ops: ['+', '×'], group: 0 });
    expect(toText(bracket)).toBe('(2 + 3) × 4');
    expect(valueOf(bracket)).toBe(20);
    expect(solve(bracket, 100)!.map((step) => step.opText)).toEqual(['2 + 3', '5 × 4']);
    // Equal rank goes left to right: 24 ÷ 4 × 3 = 18, not 24 ÷ 12.
    const same = treeOf([24, 4, 3], { ops: ['÷', '×'] });
    expect(valueOf(same)).toBe(18);
    expect(solve(same, 100)!.map((step) => step.result)).toEqual([6, 18]);
    // 20 - 12 / 4.
    expect(valueOf(treeOf([20, 12, 4], { ops: ['-', '÷'] }))).toBe(17);
    // A tree built by hand agrees.
    expect(toNumber(evaluate(bin('×', grp(bin('+', num(2), num(3))), num(4))) as { n: number; d: number })).toBe(20);
  });

  it('a forced first step is reported, and ambiguous ones are not', () => {
    expect(nextPaths(treeOf([2, 3, 4, 5], { ops: ['×', '+', '×'] }))).toHaveLength(2);
    expect(nextPaths(treeOf([2, 3, 4, 5], { ops: ['+', '×', '+'] }))).toHaveLength(1);
  });

  it('every generated expression is Grade 3 safe at every step: whole, never negative, exact, within the limit', () => {
    const random = seededRandom(99);
    for (const level of LEVELS) {
      for (const shapes of [SHAPES[level], FIRST_SHAPES[level]]) {
        for (let i = 0; i < 300; i += 1) {
          const expr = generateExpression(random, shapes, level);
          const steps = solve(expr.node, ORDER_LIMIT[level]);
          expect(steps, expr.text).not.toBeNull();
          for (const step of steps!) {
            expect(Number.isInteger(step.result)).toBe(true);
            expect(step.result).toBeGreaterThanOrEqual(0);
            expect(step.result).toBeLessThanOrEqual(ORDER_LIMIT[level]);
          }
          // The text reads back to the same value (parser and printer agree), and the value matches the last step.
          const parsed = parseExpr(expr.text);
          expect(parsed.ok && toNumber(evaluate(parsed.node) as { n: number; d: number })).toBe(expr.value);
          expect(steps![steps!.length - 1].result).toBe(expr.value);
          if (level === 'basic') expect(expr.text).not.toMatch(/[()÷]/);
        }
      }
    }
  });

  it('levels: brackets and division only above basic, three operations only on hard value questions', () => {
    const random = seededRandom(42);
    let bracketsInter = 0;
    let divisionInter = 0;
    for (let i = 0; i < 200; i += 1) {
      const text = generateExpression(random, SHAPES.intermediate, 'intermediate').text;
      if (text.includes('(')) bracketsInter += 1;
      if (text.includes('÷')) divisionInter += 1;
      expect(text.split(/[+−×÷]/).length).toBeLessThanOrEqual(4);
    }
    expect(bracketsInter).toBeGreaterThan(0);
    expect(divisionInter).toBeGreaterThan(0);
    forEachQuestion(ORDER_BUILDERS.g3OrderValue, 40, (question, level) => {
      const operators = question.payload!.math!.replace(' = ?', '').match(/[+−×÷]/g)!.length;
      if (level === 'basic') expect(operators).toBe(2);
      expect(question.payload!.response).toBe(level === 'hard' ? 'entry' : 'choice');
    });
  });

  it('value questions: the rule-ignoring answer is offered as a wrong option when it differs', () => {
    let seen = 0;
    forEachQuestion(ORDER_BUILDERS.g3OrderValue, 60, (question) => {
      const parsed = parseExpr(question.payload!.math!.replace(' = ?', ''));
      if (!parsed.ok) throw new Error('unreadable');
      expect(String(toNumber(evaluate(parsed.node) as { n: number; d: number }))).toBe(question.answer);
      const naive = String(leftToRight(parsed.node));
      if (naive !== question.answer && question.options.includes(naive)) seen += 1;
    });
    expect(seen).toBeGreaterThan(40);
  });

  it('"which first": exactly one option is the first operation, all options are neighbouring pairs', () => {
    forEachQuestion(
      ORDER_BUILDERS.g3OrderFirst,
      60,
      (question) => {
        const parsed = parseExpr(question.prompt);
        if (!parsed.ok) throw new Error('unreadable');
        expect(question.options).toContain(question.answer);
        expect(question.options).toHaveLength(3);
        // The answer is a real operation of the expression and is the forced first step.
        const steps = solve(parsed.node, 1000)!;
        expect(steps[0].opText).toBe(question.answer);
        expect(steps[0].choices).toBe(1);
      },
      7,
      3,
    );
    const expr = generateExpression(seededRandom(1), FIRST_SHAPES.basic, 'basic', { unique: true });
    expect(pairTexts(expr)).toHaveLength(3);
  });

  it('step questions: the answer is the result of the forced first step', () => {
    forEachQuestion(ORDER_BUILDERS.g3OrderStep, 60, (question) => {
      const parsed = parseExpr(question.payload!.math!);
      if (!parsed.ok) throw new Error('unreadable');
      const steps = solve(parsed.node, 1000)!;
      expect(String(steps[0].result)).toBe(question.answer);
      expect(steps[0].choices).toBe(1);
    });
  });
});
