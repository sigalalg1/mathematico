import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { parseQuotientRemainder } from '../common';
import { REMAINDER_BUILDERS, REM_MAX_DIVIDEND, checkEquation, generateRem, isQuotientRemainder, statementIsTrue } from '../remainder';
import { LEVELS, forEachQuestion } from './soundness';

describe('C06 division with remainder', () => {
  it('builds sound questions for every activity and level', () => {
    for (const build of Object.values(REMAINDER_BUILDERS)) forEachQuestion(build, 60, () => undefined);
  });

  it('generated divisions are consistent: remainder smaller than the divisor, dividend up to 100, real remainder on basic', () => {
    const random = seededRandom(6);
    const seen = { basic: new Set<number>(), intermediate: new Set<number>(), hard: new Set<number>() };
    for (const level of LEVELS) {
      for (let i = 0; i < 500; i += 1) {
        const spec = generateRem(level, random);
        expect(spec.dividend).toBe(spec.divisor * spec.quotient + spec.remainder);
        expect(spec.remainder).toBeGreaterThanOrEqual(0);
        expect(spec.remainder).toBeLessThan(spec.divisor);
        expect(spec.dividend).toBeLessThanOrEqual(REM_MAX_DIVIDEND);
        expect(spec.divisor).toBeGreaterThanOrEqual(2);
        expect(spec.divisor).toBeLessThanOrEqual(level === 'basic' ? 5 : level === 'intermediate' ? 9 : 10);
        if (level === 'basic') expect(spec.remainder).toBeGreaterThan(0);
        seen[level].add(spec.remainder);
      }
    }
    expect(seen.basic.has(0)).toBe(false);
    expect(seen.intermediate.has(0)).toBe(true);
  });

  it('meaning: the picture has the groups and loose objects the answer counts', () => {
    forEachQuestion(REMAINDER_BUILDERS.g3RemMeaning, 80, (question) => {
      const visual = question.payload!.visual;
      if (visual.kind !== 'remainder') throw new Error('expected the remainder picture');
      expect(visual.total).toBeLessThanOrEqual(50);
      const full = Math.floor(visual.total / visual.per);
      const left = visual.total % visual.per;
      expect(Number(question.answer)).toBe(question.payload!.promptKey.endsWith('.left') ? left : full);
    });
  });

  it('divide: the answer is `q R r`, typed answers accept equivalent spellings, wrong ones are refused', () => {
    forEachQuestion(REMAINDER_BUILDERS.g3RemDivide, 80, (question, level) => {
      const [dividend, divisor] = question.payload!.math!.replace(' = ?', '').split(' ÷ ').map(Number);
      const parsed = parseQuotientRemainder(question.answer)!;
      expect(divisor * parsed.quotient + parsed.remainder).toBe(dividend);
      expect(parsed.remainder).toBeLessThan(divisor);
      expect(question.payload!.response).toBe(level === 'hard' ? 'pair' : 'choice');
      expect(question.grade!(`${parsed.quotient} r ${parsed.remainder}`)).toBe(true);
      expect(question.grade!(`0${parsed.quotient}R${parsed.remainder}`)).toBe(true);
      expect(question.grade!(`${parsed.quotient + 1} R ${parsed.remainder}`)).toBe(false);
      expect(question.grade!(`${parsed.quotient}`)).toBe(false);
    });
    expect(parseQuotientRemainder('3 R')).toBeNull();
    expect(parseQuotientRemainder('abc')).toBeNull();
    expect(isQuotientRemainder({ dividend: 17, divisor: 5, quotient: 3, remainder: 2 }, '3 R 2')).toBe(true);
  });

  it('check: the right option is the true check; wrong options are false statements', () => {
    forEachQuestion(REMAINDER_BUILDERS.g3RemCheck, 80, (question, level) => {
      if (level === 'hard') {
        const text = question.payload!.math!;
        const filled = text.replace('?', question.answer).replace('×', '*');
        const [lhs, rhs] = filled.split(' = ');
        expect(Function(`"use strict"; return (${lhs});`)()).toBe(Number(rhs));
        return;
      }
      expect(statementIsTrue(question.answer)).toBe(true);
      for (const option of question.options.filter((candidate) => candidate !== question.answer)) expect(statementIsTrue(option), option).toBe(false);
    });
    expect(checkEquation({ dividend: 17, divisor: 5, quotient: 3, remainder: 2 })).toBe('5 × 3 + 2 = 17');
  });

  it('story: answers follow the reading (full bags, left over, bags needed = round up)', () => {
    let need = 0;
    forEachQuestion(REMAINDER_BUILDERS.g3RemStory, 100, (question) => {
      const { total, per } = question.payload!.promptParams as { total: number; per: number };
      const kind = question.payload!.promptKey.split('.').pop();
      const expected = kind === 'groups' ? Math.floor(total / per) : kind === 'left' ? total % per : Math.ceil(total / per);
      expect(Number(question.answer)).toBe(expected);
      if (kind === 'need') {
        need += 1;
        expect(total % per).toBeGreaterThan(0);
      }
    });
    expect(need).toBeGreaterThan(0);
  });
});
