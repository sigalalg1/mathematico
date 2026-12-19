import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import { gcd, parseAnswer, sameValue } from '../../../grade5/fractions/frac';
import type { G5Payload } from '../../../grade5/fractions/types';
import type { G6Builder, G6Difficulty } from '../common';
import {
  areaBuilder,
  assertSoundArea,
  assertSoundCompare,
  assertSoundCompute as assertTimesCompute,
  assertSoundMixed as assertTimesMixed,
  assertSoundStory as assertTimesStory,
  compareBuilder,
  computeBuilder as timesComputeBuilder,
  generateArea,
  generateCompare,
  generateCompute as generateTimesCompute,
  generateMixed as generateTimesMixed,
  generateStory as generateTimesStory,
  mixedBuilder as timesMixedBuilder,
  productSign,
  storyBuilder as timesStoryBuilder,
} from '../timesFraction';
import {
  assertSoundCompute as assertDivCompute,
  assertSoundFactors,
  assertSoundHowMany,
  assertSoundMixed as assertDivMixed,
  assertSoundStory as assertDivStory,
  computeBuilder as divComputeBuilder,
  factorsBuilder,
  generateCompute as generateDivCompute,
  generateFactors,
  generateHowMany,
  generateMixed as generateDivMixed,
  generateStory as generateDivStory,
  howManyBuilder,
  mixedBuilder as divMixedBuilder,
  storyBuilder as divStoryBuilder,
} from '../divFraction';

const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

const BUILDERS: Record<string, G6Builder> = {
  ffArea: areaBuilder,
  ffCompute: timesComputeBuilder,
  ffMixed: timesMixedBuilder,
  ffCompare: compareBuilder,
  ffStory: timesStoryBuilder,
  fdHowMany: howManyBuilder,
  fdCompute: divComputeBuilder,
  fdFactors: factorsBuilder,
  fdMixed: divMixedBuilder,
  fdStory: divStoryBuilder,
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

/** A fraction, mixed number (`2_1/2` or `2 1/2`) or whole number as a plain number, computed without the app's fraction helpers. */
function numberOf(token: string): number {
  const text = token.trim().replace(' ', '_');
  const match = /^(?:(\d+)_)?(\d+)(?:\/(\d+))?$/.exec(text);
  if (!match) throw new Error(`not a number: ${token}`);
  if (match[3] === undefined) return Number(match[2]);
  return Number(match[1] ?? 0) + Number(match[2]) / Number(match[3]);
}

const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** Recomputes the answer from the text of the question (the expression shown, or the numbers in the story), independently of the engines. */
function recompute(name: string, question: TrainingQuestion<G5Payload>): number | '<' | '=' | '>' {
  const payload = question.payload!;
  const math = payload.math ?? '';
  const params = (payload.promptParams ?? {}) as Record<string, string | number>;
  if (name === 'ffCompare') {
    const [left, right] = math.split(' ? ');
    const [factor, multiplier] = left.split(' × ');
    expect(factor).toBe(right);
    const product = numberOf(factor) * numberOf(multiplier);
    return close(product, numberOf(factor)) ? '=' : product < numberOf(factor) ? '<' : '>';
  }
  if (name === 'ffStory') return numberOf(String(params.f)) * numberOf(String(params.g));
  if (name === 'fdStory') return numberOf(String(params.total)) / numberOf(String(params.part));
  if (name === 'fdFactors') {
    const [left, product] = math.split(' = ');
    const [known] = left.split(' × ');
    return numberOf(product) / numberOf(known);
  }
  const [expression] = math.split(' = ');
  if (expression.includes(' × ')) {
    const [a, b] = expression.split(' × ');
    return numberOf(a) * numberOf(b);
  }
  const [a, b] = expression.split(' ÷ ');
  return numberOf(a) / numberOf(b);
}

describe('Grade 6 fraction multiplication and division: every generated question is sound', () => {
  it('has one right answer among distinct options, or a typed answer that is graded by value', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      expect(new Set(question.options).size, label).toBe(question.options.length);
      expect(question.options, label).toContain(question.answer);
      if (payload.response === 'choice') {
        expect(question.options.length, label).toBeGreaterThanOrEqual(3);
        if (payload.optionStyle === 'text') {
          const answer = parseAnswer(question.answer);
          expect(answer, label).not.toBeNull();
          const same = question.options.filter((option) => {
            const value = parseAnswer(option);
            return value !== null && sameValue(value, answer!);
          });
          expect(same, label).toEqual([question.answer]);
        } else {
          expect(question.options, label).toEqual(['<', '=', '>']);
        }
      } else {
        expect(typeof question.grade, label).toBe('function');
        expect(question.options, label).toEqual([question.answer]);
        expect(question.grade!(question.answer), label).toBe(true);
        const answer = parseAnswer(question.answer);
        if (answer) {
          expect(question.grade!(`${answer.n + 1}/${answer.d}`), label).toBe(false);
          expect(question.grade!(`${answer.n}/${answer.d + 1}`), label).toBe(false);
        }
      }
      expect(payload.explainKey.startsWith('grade6FracMulDiv.'), label).toBe(true);
      expect(payload.promptKey.startsWith('grade6FracMulDiv.'), label).toBe(true);
      for (const token of question.answer.match(/\d+/g) ?? []) expect(Number(token), label).toBeLessThan(1000);
    });
  });

  it('matches an independent recomputation from the text of every question', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      for (const level of LEVELS) {
        for (const seed of SEEDS) {
          for (const question of build({ difficultyId: level, count: 20 }, seededRandom(seed))) {
            const expected = recompute(name, question);
            const label = `${name}/${level}/${seed}/${question.prompt}`;
            if (typeof expected === 'string') {
              expect(question.answer, label).toBe(expected);
            } else {
              const answer = parseAnswer(question.answer);
              expect(answer, label).not.toBeNull();
              expect(close(answer!.n / answer!.d, expected), `${label}: ${question.answer} vs ${expected}`).toBe(true);
            }
          }
        }
      }
    }
  });

  it('shows no answer in the question: the math line never contains the answer text after the equal sign', () => {
    eachQuestion((question, label) => {
      const payload = question.payload!;
      if (payload.response === 'choice' && payload.optionStyle !== 'text') return;
      expect((payload.math ?? '').split(' = ')[1], label).not.toBe(question.answer);
    });
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      if (name !== 'ffCompare') expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(name === 'ffCompare' ? 2 : 4);
    }
  });
});

describe('Grade 6 fraction multiplication: generators stay in range', () => {
  it('area, compute, mixed, compare and story specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateArea(level, random), (spec) => {
        assertSoundArea(spec);
        if (level === 'basic') expect(spec.a).toBe(1);
        else expect(spec.a).toBeGreaterThanOrEqual(2);
      });
      eachSpec((random) => generateTimesCompute(level, random), (spec) => assertTimesCompute(spec, level));
      eachSpec((random) => generateTimesMixed(level, random), (spec) => {
        assertTimesMixed(spec);
        if (level !== 'hard') expect(spec.v).toBe(0);
        else expect(spec.v).toBeGreaterThanOrEqual(1);
      });
      eachSpec((random) => generateCompare(level, random), assertSoundCompare);
      eachSpec((random) => generateTimesStory(level, random), (spec) => {
        assertTimesStory(spec);
        expect(spec.w > 0).toBe(level === 'hard');
      });
    }
  });

  it('the basic compare level never asks about an equal product, and every sign appears at the others', () => {
    eachSpec((random) => generateCompare('basic', random), (spec) => expect(productSign(spec)).not.toBe('='));
    for (const level of ['intermediate', 'hard'] as const) {
      const seen = new Set<string>();
      eachSpec((random) => generateCompare(level, random), (spec) => seen.add(productSign(spec)));
      expect([...seen].sort()).toEqual(['<', '=', '>']);
    }
  });

  it('draws the bar of the area question from the same numbers as the answer', () => {
    for (const seed of SEEDS) {
      for (const level of LEVELS) {
        for (const question of areaBuilder({ difficultyId: level, count: 20 }, seededRandom(seed))) {
          const payload = question.payload!;
          expect(payload.visual.kind).toBe('bar');
          if (payload.visual.kind !== 'bar') continue;
          const { parts, shaded, split } = payload.visual;
          expect(payload.promptParams).toEqual({ c: split });
          const answer = parseAnswer(question.answer)!;
          expect(sameValue(answer, { n: shaded, d: parts * split })).toBe(true);
        }
      }
    }
  });

  it('the hard compute level always has something to cancel, so the answer takes the simplest form', () => {
    for (const seed of SEEDS) {
      for (const question of timesComputeBuilder({ difficultyId: 'hard', count: 20 }, seededRandom(seed))) {
        const answer = parseAnswer(question.answer)!;
        expect(gcd(answer.n, answer.d)).toBe(1);
        expect(question.grade!(`${answer.n * 2}/${answer.d * 2}`)).toBe(false);
      }
    }
  });
});

describe('Grade 6 fraction division: generators stay in range', () => {
  it('how many, compute, factors, mixed and story specs are sound at every level', () => {
    for (const level of LEVELS) {
      eachSpec((random) => generateHowMany(level, random), (spec) => assertSoundHowMany(spec, level));
      eachSpec((random) => generateDivCompute(level, random), (spec) => assertDivCompute(spec, level));
      eachSpec((random) => generateFactors(level, random), (spec) => assertSoundFactors(spec, level));
      eachSpec((random) => generateDivMixed(level, random), (spec) => {
        assertDivMixed(spec);
        expect(spec.v > 0).toBe(level === 'hard');
      });
      eachSpec((random) => generateDivStory(level, random), assertDivStory);
    }
  });

  it('the answer of a story or a whole-number how-many question is a whole number of portions, and the check by multiplication holds', () => {
    for (const seed of SEEDS) {
      for (const level of ['basic', 'intermediate'] as const) {
        for (const question of howManyBuilder({ difficultyId: level, count: 20 }, seededRandom(seed))) {
          const params = question.payload!.promptParams as { total: string; part: string };
          expect(close(numberOf(params.part) * Number(question.answer), numberOf(params.total))).toBe(true);
        }
      }
      for (const level of LEVELS) {
        for (const question of divStoryBuilder({ difficultyId: level, count: 20 }, seededRandom(seed))) {
          const params = question.payload!.promptParams as { total: string; part: string };
          expect(close(numberOf(params.part) * Number(question.answer), numberOf(params.total))).toBe(true);
        }
      }
    }
  });

  it('draws the jug of the basic how-many question from the same numbers as the question', () => {
    for (const seed of SEEDS) {
      for (const question of howManyBuilder({ difficultyId: 'basic', count: 20 }, seededRandom(seed))) {
        const payload = question.payload!;
        expect(payload.visual.kind).toBe('jug');
        if (payload.visual.kind !== 'jug') continue;
        expect(Number(question.answer)).toBe(payload.visual.level);
      }
    }
  });

  it('grades the hard how-many answer by value, and only in the simplest form', () => {
    const [question] = howManyBuilder({ difficultyId: 'hard', count: 1 }, seededRandom(3));
    const answer = parseAnswer(question.answer)!;
    expect(question.grade!(question.answer)).toBe(true);
    expect(question.grade!(`${answer.n * 2}/${answer.d * 2}`)).toBe(false);
  });
});
