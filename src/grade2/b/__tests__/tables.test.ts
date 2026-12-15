import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { TABLES_BUILDERS, TABLES_MAX_PRODUCT, TABLE_NUMBERS, generateDivisionFact, generateSkip, generateTableFact } from '../tables';
import { LEVELS, forEachQuestion } from './soundness';

describe('B08 the 2, 4, 5 and 10 tables', () => {
  it('builds sound questions for every activity and level', () => {
    for (const build of Object.values(TABLES_BUILDERS)) forEachQuestion(build, 50, () => undefined);
  });

  it('multiplication facts: only the four tables, products up to 100, 0 and 1 only above basic', () => {
    const random = seededRandom(4);
    const zeroOrOne = { basic: 0, intermediate: 0, hard: 0 };
    let max = 0;
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const fact = generateTableFact(level, random);
        expect(fact.product).toBe(fact.left * fact.right);
        expect(TABLE_NUMBERS).toContain(fact.table);
        expect([fact.left, fact.right]).toContain(fact.table);
        max = Math.max(max, fact.product);
        if (fact.product === 0) zeroOrOne[level] += 1;
        if (level === 'basic') {
          expect([2, 5, 10]).toContain(fact.table);
          expect(fact.left).toBeGreaterThanOrEqual(1);
          expect(fact.left).toBeLessThanOrEqual(5);
          expect(fact.right).toBe(fact.table);
        }
      }
    }
    expect(max).toBeLessThanOrEqual(TABLES_MAX_PRODUCT);
    expect(max).toBe(100);
    expect(zeroOrOne.basic).toBe(0);
    expect(zeroOrOne.intermediate).toBeGreaterThan(0);
    expect(zeroOrOne.hard).toBeGreaterThan(0);
  });

  it('multiplication questions: picture on basic only, the array is drawn from the factors', () => {
    forEachQuestion(TABLES_BUILDERS.g2TablesMultiply, 60, (question, level) => {
      const { visual, response, math } = question.payload!;
      const [left, right] = math!.replace(' = ?', '').split(' × ').map(Number);
      expect(left * right).toBe(Number(question.answer));
      expect(response).toBe(level === 'hard' ? 'entry' : 'choice');
      if (level === 'basic') expect(visual).toEqual({ kind: 'array', rows: left, cols: right });
      else expect(visual.kind).toBe('none');
    });
  });

  it('division facts: never by zero, no remainder, zero dividend only on hard', () => {
    const random = seededRandom(8);
    let zeroOnHard = 0;
    for (const level of LEVELS) {
      for (let i = 0; i < 300; i += 1) {
        const fact = generateDivisionFact(level, random);
        expect(fact.divisor).toBeGreaterThan(0);
        expect(fact.dividend % fact.divisor).toBe(0);
        expect(fact.dividend / fact.divisor).toBe(fact.quotient);
        expect(fact.dividend).toBeLessThanOrEqual(TABLES_MAX_PRODUCT);
        expect(TABLE_NUMBERS).toContain(fact.divisor);
        if (fact.dividend === 0) {
          expect(level).toBe('hard');
          zeroOnHard += 1;
        }
      }
    }
    expect(zeroOnHard).toBeGreaterThan(0);
    forEachQuestion(TABLES_BUILDERS.g2TablesDivide, 60, (question, level) => {
      const [dividend, divisor] = question.payload!.math!.replace(' = ?', '').split(' ÷ ').map(Number);
      expect(dividend / divisor).toBe(Number(question.answer));
      if (level === 'basic') expect(question.payload!.visual).toEqual({ kind: 'array', rows: divisor, cols: Number(question.answer) });
    });
  });

  it('skip counting: the strip is the table, with one blank that is the answer', () => {
    const random = seededRandom(13);
    for (const level of LEVELS) {
      for (let i = 0; i < 100; i += 1) {
        const skip = generateSkip(level, random);
        skip.terms.forEach((term, index) => expect(term).toBe((skip.from + index) * skip.table));
        expect(skip.terms[skip.terms.length - 1]).toBeLessThanOrEqual(TABLES_MAX_PRODUCT - (level === 'basic' ? 50 : 0));
        if (level === 'basic') expect(skip.blank).toBeGreaterThan(0);
      }
    }
    forEachQuestion(TABLES_BUILDERS.g2TablesSkip, 50, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind !== 'sequence') throw new Error('expected a sequence');
      expect(visual.terms.filter((term) => term === null)).toHaveLength(1);
      const blank = visual.terms.indexOf(null);
      const step = Number(question.payload!.promptParams!.table);
      const known = visual.terms.findIndex((term) => term !== null);
      expect(Number(question.answer)).toBe((visual.terms[known] as number) + (blank - known) * step);
    });
  });
});
