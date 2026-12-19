import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import { parseDecimal, UNITS } from '../../../grade5/decimals/dec';
import type { G5Payload } from '../../../grade5/decimals/types';
import type { G6Builder, G6Difficulty } from '../common';
import {
  assertSoundByDecimal,
  assertSoundCompare as assertDivideCompare,
  assertSoundFamily,
  assertSoundStory as assertDivideStory,
  assertSoundWhole,
  byDecimalBuilder,
  compareBuilder as divideCompareBuilder,
  familyBuilder,
  generateByDecimal,
  generateCompare as generateDivideCompare,
  generateFamily,
  generateStory as generateDivideStory,
  generateWhole,
  quotientSign,
  storyBuilder as divideStoryBuilder,
  wholeBuilder,
} from '../divide';
import {
  assertSoundCompare as assertToDecimalCompare,
  assertSoundDivide,
  assertSoundMatch,
  assertSoundRemainder,
  assertSoundStory as assertToDecimalStory,
  compareBuilder as toDecimalCompareBuilder,
  compareSign,
  divideBuilder,
  generateCompare as generateToDecimalCompare,
  generateDivide,
  generateMatch,
  generateRemainder,
  generateStory as generateToDecimalStory,
  matchBuilder,
  remainderBuilder,
  storyBuilder as toDecimalStoryBuilder,
} from '../toDecimal';

const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

const BUILDERS: Record<string, G6Builder> = {
  ddWhole: wholeBuilder,
  ddByDecimal: byDecimalBuilder,
  ddFamily: familyBuilder,
  ddCompare: divideCompareBuilder,
  ddStory: divideStoryBuilder,
  ftdDivide: divideBuilder,
  ftdRemainder: remainderBuilder,
  ftdMatch: matchBuilder,
  ftdCompare: toDecimalCompareBuilder,
  ftdStory: toDecimalStoryBuilder,
};

function eachQuestion(check: (question: TrainingQuestion<G5Payload>, name: string, level: G6Difficulty) => void) {
  for (const [name, build] of Object.entries(BUILDERS)) {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of build({ difficultyId: level, count: 20 }, seededRandom(seed))) check(question, `${name}/${level}/${seed}/${question.prompt}`, level);
      }
    }
  }
}

function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 500) {
  const random = seededRandom(7);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

/** A decimal, fraction (`3/8`) or mixed number (`2 3/8`) as a plain number, computed without the app's helpers. */
function numberOf(text: string): number {
  const match = /^(?:(\d+) )?(\d+)\/(\d+)$/.exec(text.trim());
  if (match) return Number(match[1] ?? 0) + Number(match[2]) / Number(match[3]);
  if (!/^\d+(\.\d+)?$/.test(text.trim())) throw new Error(`not a number: ${text}`);
  return Number(text);
}

const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Recomputes the answer from the text of the question (the expression shown, or the numbers in the story), independently of the engines. */
function recompute(name: string, question: TrainingQuestion<G5Payload>): number | '<' | '=' | '>' {
  const payload = question.payload!;
  const math = payload.math ?? '';
  const params = (payload.promptParams ?? {}) as Record<string, string | number>;
  if (name === 'ddStory') return 'part' in params ? numberOf(String(params.total)) / numberOf(String(params.part)) : numberOf(String(params.total)) / Number(params.n);
  if (name === 'ddFamily') {
    const [left, right] = math.split(' = ');
    const [dividend, divisor] = left.split(' ÷ ');
    const [, newDivisor] = right.split(' ÷ ');
    return (numberOf(dividend) / numberOf(divisor)) * numberOf(newDivisor);
  }
  if (name === 'ddCompare' || name === 'ftdCompare') {
    const [left, right] = math.split(' ○ ');
    const value = name === 'ddCompare' ? numberOf(left.split(' ÷ ')[0]) / numberOf(left.split(' ÷ ')[1]) : numberOf(left);
    const other = numberOf(right);
    return close(value, other) ? '=' : value < other ? '<' : '>';
  }
  if (name === 'ftdMatch') return numberOf(math);
  const [expression] = math.split(' = ');
  if (expression.includes(' ÷ ')) {
    const [a, b] = expression.split(' ÷ ');
    return numberOf(a) / numberOf(b);
  }
  return numberOf(expression);
}

describe('Grade 6 decimal division: every generated question is sound', () => {
  it('has one right answer among distinct options, or a typed answer graded by value', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      expect(new Set(question.options).size, label).toBe(question.options.length);
      expect(question.options, label).toContain(question.answer);
      if (payload.optionStyle === 'sign') {
        expect(question.options, label).toEqual(['<', '=', '>']);
        return;
      }
      expect(question.options.length, label).toBe(4);
      if (payload.response === 'entry') {
        const units = parseDecimal(question.answer)!;
        expect(question.grade!(question.answer), label).toBe(true);
        expect(question.grade!(String((units + 10) / UNITS)), label).toBe(false);
        expect(question.grade!(String((units * 10) / UNITS)), label).toBe(false);
      } else if (payload.promptKey.endsWith('.match')) {
        // fractions: every option stands for a different value, the answer's is the only one equal to the decimal
        const target = numberOf(payload.math!);
        const equal = question.options.filter((option) => close(numberOf(option), target));
        expect(equal, label).toEqual([question.answer]);
      } else {
        const values = question.options.map((option) => parseDecimal(option));
        expect(values.every((value) => value !== null), label).toBe(true);
        expect(new Set(values).size, label).toBe(4);
        expect(question.grade!(question.answer), label).toBe(true);
        for (const option of question.options.filter((candidate) => candidate !== question.answer)) expect(question.grade!(option), label).toBe(false);
      }
      expect(payload.explainKey.startsWith('grade6DecDiv.'), label).toBe(true);
      expect(payload.promptKey.startsWith('grade6DecDiv.'), label).toBe(true);
    });
  });

  it('matches an independent recomputation from the text of every question', () => {
    eachQuestion((question, label) => {
      const name = label.split('/')[0];
      const expected = recompute(name, question);
      if (typeof expected === 'string') {
        expect(question.answer, label).toBe(expected);
      } else {
        expect(close(numberOf(question.answer), expected), `${label}: ${question.answer} vs ${expected}`).toBe(true);
      }
    });
  });

  it('puts no fraction in a prompt sentence (a fraction is drawn on the math line, stacked)', () => {
    eachQuestion((question, label) => {
      const params = question.payload!.promptParams ?? {};
      for (const value of Object.values(params)) expect(String(value).includes('/'), label).toBe(false);
    });
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(2);
    }
  });
});

describe('Grade 6 decimal division: generators stay in range', () => {
  it('whole, by-decimal, family, compare and story specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateWhole(level, random), (spec) => assertSoundWhole(spec, level));
      eachSpec((random) => generateByDecimal(level, random), (spec) => assertSoundByDecimal(spec, level));
      eachSpec((random) => generateFamily(level, random), (spec) => assertSoundFamily(spec, level));
      eachSpec((random) => generateDivideCompare(level, random), (spec) => assertDivideCompare(spec, level));
      eachSpec((random) => generateDivideStory(level, random), (spec) => {
        assertDivideStory(spec);
        if (level === 'basic') expect(spec.kind).toBe('share');
      });
    }
  });

  it('the compare question asks every sign above the basic level, and the sign follows the divisor', () => {
    for (const level of ['intermediate', 'hard'] as const) {
      const seen = new Set<string>();
      eachSpec((random) => generateDivideCompare(level, random), (spec) => {
        seen.add(quotientSign(spec));
        expect(quotientSign(spec)).toBe(spec.d < UNITS ? '>' : spec.d === UNITS ? '=' : '<');
      });
      expect([...seen].sort()).toEqual(['<', '=', '>']);
    }
  });
});

describe('Grade 6 fraction as a decimal: generators stay in range', () => {
  it('divide, remainder, match, compare and story specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateDivide(level, random), assertSoundDivide);
      eachSpec((random) => generateRemainder(level, random), (spec) => assertSoundRemainder(spec, level));
      eachSpec((random) => generateMatch(level, random), (spec) => assertSoundMatch(spec, level));
      eachSpec((random) => generateToDecimalCompare(level, random), assertToDecimalCompare);
      eachSpec((random) => generateToDecimalStory(level, random), (spec) => {
        assertToDecimalStory(spec);
        expect(spec.w > 0).toBe(level === 'hard');
      });
    }
  });

  it('every denominator divides 1,000, so every decimal is exact', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateDivide(level, random), (spec) => expect(1000 % spec.d).toBe(0));
      eachSpec((random) => generateRemainder(level, random), (spec) => expect(1000 % spec.d).toBe(0));
    }
  });

  it('the basic compare level never asks about an equal pair, and the others ask every sign', () => {
    eachSpec((random) => generateToDecimalCompare('basic', random), (spec) => expect(compareSign(spec)).not.toBe('='));
    for (const level of ['intermediate', 'hard'] as const) {
      const seen = new Set<string>();
      eachSpec((random) => generateToDecimalCompare(level, random), (spec) => seen.add(compareSign(spec)));
      expect([...seen].sort()).toEqual(['<', '=', '>']);
    }
  });

  it('the hard match options are all mixed numbers, and the others all proper fractions', () => {
    for (const level of LEVELS) {
      for (const question of matchBuilder({ difficultyId: level, count: 20 }, seededRandom(5))) {
        for (const option of question.options) expect(option.includes(' '), `${level}: ${option}`).toBe(level === 'hard');
      }
    }
  });
});
