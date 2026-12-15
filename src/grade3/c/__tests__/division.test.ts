import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import { DIV_BUILDERS, layoutAnswers, longDivision, partialSplit, quotientSpec, twoDigitSpec } from '../division';
import { forEachQuestion, LEVELS } from './soundness';

describe('long division steps', () => {
  it('matches paper long division for known examples', () => {
    expect(longDivision(72, 3)).toEqual([
      { endCol: 0, quotientDigit: 2, product: 6, remainder: 1 },
      { endCol: 1, quotientDigit: 4, product: 12, remainder: 0 },
    ]);
    expect(longDivision(84, 4)).toEqual([
      { endCol: 0, quotientDigit: 2, product: 8, remainder: 0 },
      { endCol: 1, quotientDigit: 1, product: 4, remainder: 0 },
    ]);
    // First digit smaller than the divisor: the first step uses two digits.
    expect(longDivision(156, 3)).toEqual([
      { endCol: 1, quotientDigit: 5, product: 15, remainder: 0 },
      { endCol: 2, quotientDigit: 2, product: 6, remainder: 0 },
    ]);
    expect(layoutAnswers(longDivision(72, 3))).toEqual([2, 6, 1, 4, 12, 0]);
    // A zero in the quotient.
    expect(longDivision(618, 3).map((step) => step.quotientDigit)).toEqual([2, 0, 6]);
  });

  it('always ends with remainder 0 and builds the quotient from its digits, for every exact division in range', () => {
    for (let divisor = 2; divisor <= 9; divisor += 1) {
      for (let quotient = 10; quotient * divisor < 1000; quotient += 1) {
        const steps = longDivision(quotient * divisor, divisor);
        expect(steps[steps.length - 1].remainder).toBe(0);
        expect(Number(steps.map((step) => step.quotientDigit).join(''))).toBe(quotient);
      }
    }
  });
});

describe('division specs by level', () => {
  it('two-digit quotient specs: exact, in range, never a zero ones digit', () => {
    for (const level of LEVELS) {
      const random = seededRandom(8);
      for (const layout of [false, true]) {
        for (let i = 0; i < 200; i += 1) {
          const spec = twoDigitSpec(level, random, layout);
          expect(spec.dividend).toBe(spec.divisor * spec.quotient);
          expect(spec.quotient % 10).not.toBe(0);
          expect(spec.divisor).toBeGreaterThanOrEqual(2);
          expect(spec.divisor).toBeLessThanOrEqual(level === 'basic' ? 5 : 9);
          if (level === 'hard') {
            expect(spec.dividend).toBeGreaterThanOrEqual(100);
            expect(spec.dividend).toBeLessThan(1000);
            expect(spec.quotient).toBeLessThan(100);
          } else {
            expect(spec.dividend).toBeGreaterThanOrEqual(10);
            expect(spec.dividend).toBeLessThan(100);
          }
        }
      }
    }
  });

  it('the hard whole-quotient level has three-digit quotients, about half with a zero', () => {
    const random = seededRandom(9);
    const specs = Array.from({ length: 300 }, () => quotientSpec('hard', random));
    for (const spec of specs) {
      expect(spec.quotient).toBeGreaterThanOrEqual(100);
      expect(spec.dividend).toBeLessThan(1000);
      expect(spec.dividend).toBe(spec.divisor * spec.quotient);
    }
    expect(specs.filter((spec) => String(spec.quotient).includes('0')).length).toBeGreaterThan(80);
  });

  it('partial split: two multiples of the divisor that add up to the dividend', () => {
    const random = seededRandom(10);
    for (const level of LEVELS) {
      for (let i = 0; i < 100; i += 1) {
        const spec = twoDigitSpec(level, random, false);
        const [first, second] = partialSplit(spec);
        expect(first + second).toBe(spec.dividend);
        expect(first % spec.divisor).toBe(0);
        expect(second % spec.divisor).toBe(0);
        expect(second).toBeGreaterThan(0);
      }
    }
  });
});

describe('division activities', () => {
  it('partial: the bar and the boxes come from the same split', () => {
    forEachQuestion(DIV_BUILDERS.g3DivPartial, 40, (question) => {
      const payload = question.payload!;
      expect(payload.visual.kind).toBe('bar');
      if (payload.visual.kind !== 'bar') return;
      const [q1, q2, total] = payload.answers!;
      const divisor = Number(/÷ (\d)/.exec(question.prompt)![1]);
      expect(q1 * divisor).toBe(payload.visual.parts[0]);
      expect(q2 * divisor).toBe(payload.visual.parts[1]);
      expect(total).toBe(q1 + q2);
      expect(total * divisor).toBe(payload.visual.total);
    });
  });

  it('long: six boxes in step order, the layout is built from the answer steps; no carry on basic', () => {
    forEachQuestion(DIV_BUILDERS.g3DivLong, 40, (question, level) => {
      const payload = question.payload!;
      expect(payload.visual.kind).toBe('longdiv');
      if (payload.visual.kind !== 'longdiv') return;
      expect(payload.visual.mode).toBe('input');
      expect(payload.answers).toEqual(layoutAnswers(payload.visual.steps));
      expect(payload.answers).toHaveLength(6);
      expect(payload.visual.steps[payload.visual.steps.length - 1].remainder).toBe(0);
      if (level === 'basic') expect(payload.visual.steps[0].remainder).toBe(0);
      if (level === 'intermediate') expect(payload.visual.steps[0].endCol).toBe(0);
      if (level === 'hard') expect(payload.visual.steps[0].endCol).toBe(1);
    });
  });

  it('quotient: one box, frame only, answer is the exact quotient', () => {
    forEachQuestion(DIV_BUILDERS.g3DivQuotient, 40, (question) => {
      const payload = question.payload!;
      expect(payload.response).toBe('entry');
      expect(payload.visual.kind === 'longdiv' && payload.visual.mode).toBe('frame');
      const [dividend, divisor] = question.prompt.split(' ÷ ').map(Number);
      expect(dividend / divisor).toBe(Number(question.answer));
    });
  });

  it('story: choice on basic, typed on the other levels, the answer divides the numbers of the story', () => {
    forEachQuestion(DIV_BUILDERS.g3DivStory, 40, (question, level) => {
      const payload = question.payload!;
      expect(payload.response).toBe(level === 'basic' ? 'choice' : 'entry');
      const { total, n } = payload.promptParams as { total: number; n: number };
      expect(total / n).toBe(Number(question.answer));
      expect(Number.isInteger(total / n)).toBe(true);
    });
  });
});
