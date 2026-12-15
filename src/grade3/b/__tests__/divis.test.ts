import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { DIGITS_FOR, DIVIS_BUILDERS, DIVISORS, REASON_KEYS, isDivisible, numberRange, numberWith, reasonHolds } from '../divis';
import { LEVELS, forEachQuestion } from './soundness';

describe('C02 divisibility signs for 2, 5 and 10', () => {
  it('builds sound questions for every activity and level', () => {
    for (const [id, build] of Object.entries(DIVIS_BUILDERS)) forEachQuestion(build, 60, () => undefined, 7, id === 'g3DivisYesNo' ? 2 : 4);
  });

  it('the sign is the last digit', () => {
    for (let n = 10; n < 2000; n += 1) {
      expect(isDivisible(n, 2)).toBe(DIGITS_FOR[2].includes(n % 10));
      expect(isDivisible(n, 5)).toBe(DIGITS_FOR[5].includes(n % 10));
      expect(isDivisible(n, 10)).toBe(DIGITS_FOR[10].includes(n % 10));
    }
  });

  it('numbers stay in the level range and honour the wanted result', () => {
    const random = seededRandom(5);
    for (const level of LEVELS) {
      const { min, max } = numberRange(level);
      for (const divisor of DIVISORS) {
        for (const wanted of [true, false]) {
          for (let i = 0; i < 100; i += 1) {
            const n = numberWith(random, level, divisor, wanted);
            expect(n).toBeGreaterThanOrEqual(min);
            expect(n).toBeLessThanOrEqual(max);
            expect(isDivisible(n, divisor)).toBe(wanted);
          }
        }
      }
    }
    expect(numberRange('hard').max).toBeLessThan(10000);
  });

  it('yes/no answers are correct and balanced', () => {
    let yes = 0;
    forEachQuestion(DIVIS_BUILDERS.g3DivisYesNo, 100, (question) => {
      const divisor = Number(question.payload!.promptParams!.divisor);
      expect(isDivisible(Number(question.prompt), divisor as 2 | 5 | 10)).toBe(question.answer === 'yes');
      if (question.answer === 'yes') yes += 1;
    }, 7, 2);
    expect(yes).toBeGreaterThan(100);
    expect(yes).toBeLessThan(200);
  });

  it('pick: exactly one option is divisible (or exactly one is not, on the hard "not" question)', () => {
    forEachQuestion(DIVIS_BUILDERS.g3DivisPick, 80, (question) => {
      const divisor = Number(question.payload!.promptParams!.divisor) as 2 | 5 | 10;
      const negative = question.payload!.promptKey.endsWith('.not');
      const matching = question.options.filter((option) => isDivisible(Number(option), divisor) !== negative);
      expect(matching).toEqual([question.answer]);
    });
  });

  it('digit: every digit that works is accepted when typed, none that fails', () => {
    forEachQuestion(DIVIS_BUILDERS.g3DivisDigit, 60, (question) => {
      const divisor = Number(question.payload!.promptParams!.divisor) as 2 | 5 | 10;
      const head = Number(question.prompt.replace('?', ''));
      for (let digit = 0; digit <= 9; digit += 1) expect(question.grade!(String(digit))).toBe(isDivisible(head * 10 + digit, divisor));
      expect(question.grade!('12')).toBe(false);
    });
  });

  it('reason: exactly one reason is true and it is the last-digit reason of the divisor', () => {
    forEachQuestion(DIVIS_BUILDERS.g3DivisReason, 100, (question) => {
      const n = Number(question.prompt);
      const divisor = Number(question.payload!.promptParams!.divisor);
      expect(question.answer).toBe(`last${divisor}`);
      const holding = question.options.filter((option) => reasonHolds(option as (typeof REASON_KEYS)[number], n));
      // Only reasons about the divisor's own sign may hold: wrong options never do.
      expect(holding).toEqual([question.answer]);
    });
  });
});
