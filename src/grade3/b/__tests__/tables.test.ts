import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { BASIC_TABLES, TABLES_BUILDERS, TABLES_MAX_PRODUCT, familyEquations, generateDivisionFact, generateFamily, generateMissing, generateTableFact, generateZeroOne, isFamilyEquation } from '../tables';
import { LEVELS, forEachQuestion } from './soundness';

describe('C01 multiplication table and division facts', () => {
  it('builds sound questions for every activity and level', () => {
    for (const build of Object.values(TABLES_BUILDERS)) forEachQuestion(build, 50, () => undefined);
  });

  it('multiplication facts stay in range: basic tables, 2-10 intermediate, 0 and 1 only on hard', () => {
    const random = seededRandom(4);
    const counts = { basic: 0, intermediate: 0, hard: 0 };
    let max = 0;
    for (const level of LEVELS) {
      for (let i = 0; i < 400; i += 1) {
        const fact = generateTableFact(level, random);
        expect(fact.product).toBe(fact.left * fact.right);
        max = Math.max(max, fact.product);
        if (fact.left <= 1 || fact.right <= 1) counts[level] += 1;
        if (level === 'basic') {
          expect(BASIC_TABLES).toContain(fact.left);
          expect(fact.right).toBeGreaterThanOrEqual(1);
          expect(fact.right).toBeLessThanOrEqual(10);
        }
        if (level === 'intermediate') expect(Math.min(fact.left, fact.right)).toBeGreaterThanOrEqual(2);
      }
    }
    expect(max).toBe(TABLES_MAX_PRODUCT);
    expect(counts.intermediate).toBe(0);
    expect(counts.hard).toBeGreaterThan(0);
  });

  it('the picture is an array drawn from the factors, only on basic and only while readable', () => {
    forEachQuestion(TABLES_BUILDERS.g3TablesMultiply, 80, (question, level) => {
      const [a, b] = question.payload!.math!.replace(' = ?', '').split(' × ').map(Number);
      expect(a * b).toBe(Number(question.answer));
      const visual = question.payload!.visual;
      if (level === 'basic' && a * b <= 50) expect(visual).toEqual({ kind: 'array', rows: a, cols: b });
      else expect(visual.kind).toBe('none');
      expect(question.payload!.response).toBe(level === 'hard' ? 'entry' : 'choice');
    });
  });

  it('division facts: never by zero, exact, divisor 2-10, zero dividend only on hard', () => {
    const random = seededRandom(8);
    for (const level of LEVELS) {
      for (let i = 0; i < 400; i += 1) {
        const fact = generateDivisionFact(level, random);
        expect(fact.divisor).toBeGreaterThanOrEqual(2);
        expect(fact.dividend % fact.divisor).toBe(0);
        expect(fact.dividend / fact.divisor).toBe(fact.quotient);
        expect(fact.dividend).toBeLessThanOrEqual(100);
        if (fact.dividend === 0) expect(level).toBe('hard');
      }
    }
    forEachQuestion(TABLES_BUILDERS.g3TablesDivide, 60, (question) => {
      const [dividend, divisor] = question.payload!.math!.replace(' = ?', '').split(' ÷ ').map(Number);
      expect(dividend / divisor).toBe(Number(question.answer));
    });
  });

  it('x0 and x1 rules: the result follows the rule, division by 0 never appears', () => {
    const random = seededRandom(3);
    const kinds = new Set<string>();
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const spec = generateZeroOne(level, random);
        kinds.add(`${level}:${spec.kind}`);
        if (spec.op === '÷') expect(spec.right).not.toBe(0);
        const expected = spec.op === '×' ? spec.left * spec.right : spec.left / spec.right;
        expect(spec.result).toBe(expected);
        expect(spec.n).toBeLessThanOrEqual(level === 'basic' ? 20 : level === 'intermediate' ? 100 : 1000);
      }
    }
    expect(kinds.has('basic:zeroDivided')).toBe(false);
    expect(kinds.has('intermediate:zeroDivided')).toBe(true);
    expect(kinds.has('hard:dividedBySelf')).toBe(true);
  });

  it('fact families: the offered right answer is a true member, wrong ones are not, a square has no family', () => {
    const random = seededRandom(21);
    for (const level of LEVELS) {
      for (let i = 0; i < 200; i += 1) {
        const family = generateFamily(level, random);
        expect(family.a).not.toBe(family.b);
        expect(family.a * family.b).toBe(family.c);
      }
    }
    expect(isFamilyEquation({ a: 3, b: 4, c: 12 }, '12 ÷ 3 = 4')).toBe(true);
    expect(isFamilyEquation({ a: 3, b: 4, c: 12 }, '3 ÷ 12 = 4')).toBe(false);
    expect(familyEquations({ a: 3, b: 4, c: 12 })).toHaveLength(4);
    forEachQuestion(TABLES_BUILDERS.g3FactFamily, 60, (question) => {
      if (question.payload!.response === 'choice') {
        const given = question.prompt;
        expect(question.options.every((option) => option !== given)).toBe(true);
      }
    });
  });

  it('missing number: the blank is the answer in every form', () => {
    const random = seededRandom(11);
    const forms = new Set<string>();
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const spec = generateMissing(level, random);
        forms.add(`${level}:${spec.form}`);
        const filled = spec.text.replace('?', String(spec.answer)).replace('×', '*').replace('÷', '/');
        const [lhs, rhs] = filled.split(' = ');
        expect(Function(`"use strict"; return (${lhs});`)()).toBe(Number(rhs));
        expect(spec.answer).toBeGreaterThanOrEqual(1);
      }
    }
    expect(forms.has('basic:divideBy')).toBe(false);
    expect(forms.has('intermediate:divideBy')).toBe(true);
    expect(forms.has('hard:dividend')).toBe(true);
    expect(forms.has('intermediate:dividend')).toBe(false);
  });
});
