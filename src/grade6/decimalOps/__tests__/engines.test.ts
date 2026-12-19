import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { G6Builder } from '../common';
import { assertSoundDiv, assertSoundMissing, assertSoundMul, assertSoundUnits, divBuilder, generateDiv, generateMissing, generateMul, generateUnits, missingBuilder, mulBuilder, unitsBuilder, UNIT_PAIRS } from '../shift';
import {
  assertSoundDecimals,
  assertSoundEstimate,
  assertSoundFamily,
  assertSoundWhole,
  decimalsBuilder,
  estimateBuilder,
  familyBuilder,
  generateDecimals,
  generateEstimate,
  generateFamily,
  generateWhole,
  wholeBuilder,
} from '../multiply';
import { eachSpec, expectSound, isProduct, LEVELS, SEEDS, scaled, sameDecimal } from './support';

const BUILDERS: Record<string, G6Builder> = {
  dsMul: mulBuilder,
  dsDiv: divBuilder,
  dsUnits: unitsBuilder,
  dsMissing: missingBuilder,
  dmWhole: wholeBuilder,
  dmDecimals: decimalsBuilder,
  dmFamily: familyBuilder,
  dmEstimate: estimateBuilder,
};

const questions = (build: G6Builder, level: (typeof LEVELS)[number], seed: number, count = 30) => build({ difficultyId: level, count }, seededRandom(seed));

describe('Grade 6 decimal operations: every generated question is sound', () => {
  it('has one right answer, an explanation and keys in its own namespace', () => {
    expectSound({ dsMul: mulBuilder, dsDiv: divBuilder, dsUnits: unitsBuilder, dsMissing: missingBuilder }, 'grade6DecimalOps.shift');
    expectSound({ dmWhole: wholeBuilder, dmDecimals: decimalsBuilder, dmFamily: familyBuilder, dmEstimate: estimateBuilder }, 'grade6DecimalOps.multiply');
  });

  it('is repeatable for a seed and varies between seeds', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      const a = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const b = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(4)).map((q) => q.prompt);
      const c = build({ difficultyId: 'intermediate', count: 10 }, seededRandom(99)).map((q) => q.prompt);
      expect(a, name).toEqual(b);
      expect(a, name).not.toEqual(c);
      expect(new Set(a).size, name).toBeGreaterThan(3);
    }
  });

  it('never states the answer in the question', () => {
    for (const [name, build] of Object.entries(BUILDERS)) {
      for (const level of LEVELS) {
        for (const question of questions(build, level, 3)) {
          const shown = `${question.payload!.math ?? ''} ${question.payload!.math2 ?? ''}`;
          expect(new RegExp(`= ${question.answer.replace('.', '\\.')}$`).test(shown.trim()), `${name} ${question.prompt}`).toBe(false);
        }
      }
    }
  });
});

describe('Grade 6 decimal shift: answers match an independent calculation', () => {
  it('multiply by 10, 100, 1,000: the digits stay and the point moves right', () => {
    for (const level of LEVELS) eachSpec((random) => generateMul(level, random), assertSoundMul);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(mulBuilder, level, seed)) {
          const [, x, power] = question.prompt.split(' ');
          expect(isProduct(question.answer, x, power), question.prompt).toBe(true);
          // the digits of the answer, ignoring the point and zeros at the ends, are the digits of x
          const digits = (text: string) => text.replace('.', '').replace(/^0+/, '').replace(/0+$/, '');
          expect(digits(question.answer), question.prompt).toBe(digits(x));
          if (level === 'basic') expect(['10', '100']).toContain(power);
        }
      }
    }
  });

  it('divide by 10, 100, 1,000: the answer times the divisor is the number', () => {
    for (const level of LEVELS) eachSpec((random) => generateDiv(level, random), assertSoundDiv);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(divBuilder, level, seed)) {
          const [, x, power] = question.prompt.split(' ');
          expect(isProduct(x, question.answer, power), question.prompt).toBe(true);
          expect(scaled(question.answer).s, question.prompt).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it('units: the conversion factor is right for each pair and direction', () => {
    for (const level of LEVELS) eachSpec((random) => generateUnits(level, random), assertSoundUnits);
    const factors: Record<string, number> = {};
    for (const pair of UNIT_PAIRS) factors[`${pair.small}-${pair.big}`] = pair.factor;
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(unitsBuilder, level, seed)) {
          const [, x, from, to] = question.prompt.split(' ');
          const factor = factors[`${from}-${to}`] ?? factors[`${to}-${from}`];
          expect(factor, question.prompt).toBeDefined();
          // `to-from` is a known pair when `to` is the small unit: the number grows by the factor
          if (factors[`${to}-${from}`]) expect(isProduct(question.answer, x, String(factor)), question.prompt).toBe(true);
          else expect(isProduct(x, question.answer, String(factor)), question.prompt).toBe(true);
        }
      }
    }
  });

  it('missing factor: one of 10, 100, 1,000, and below 1 only at the hard level', () => {
    for (const level of LEVELS) eachSpec((random) => generateMissing(level, random), assertSoundMissing);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(missingBuilder, level, seed)) {
          const [, x] = question.prompt.split(' ');
          const [, product] = /\? = (\S+)$/.exec(question.payload!.math!)!;
          expect(isProduct(product, x, question.answer), question.prompt).toBe(true);
          if (level !== 'hard') expect(['10', '100', '1000']).toContain(question.answer);
          if (level !== 'hard') expect(question.options.sort()).toEqual(['10', '100', '1000', '10000'].sort());
        }
      }
    }
  });
});

describe('Grade 6 decimal multiplication: answers match an independent calculation', () => {
  it('decimal times whole number', () => {
    for (const level of LEVELS) eachSpec((random) => generateWhole(level, random), assertSoundWhole);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(wholeBuilder, level, seed)) {
          const [, x, n] = question.prompt.split(' ');
          expect(isProduct(question.answer, x, n), question.prompt).toBe(true);
          expect(scaled(question.answer).s).toBeLessThanOrEqual(scaled(x).s);
        }
      }
    }
  });

  it('decimal times decimal: the places add up, and the digits are those of the whole-number product', () => {
    for (const level of LEVELS) eachSpec((random) => generateDecimals(level, random), (spec) => assertSoundDecimals(spec, level));
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(decimalsBuilder, level, seed)) {
          const [, x, y] = question.prompt.split(' ');
          expect(isProduct(question.answer, x, y), question.prompt).toBe(true);
          expect(scaled(question.answer).s, question.prompt).toBeLessThanOrEqual(scaled(x).s + scaled(y).s);
          if (level === 'hard') expect(scaled(x).s + scaled(y).s).toBe(3);
        }
      }
    }
  });

  it('family: the digits of the known product are the digits of the answer', () => {
    for (const level of LEVELS) eachSpec((random) => generateFamily(level, random), assertSoundFamily);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(familyBuilder, level, seed)) {
          const [, x, y] = question.prompt.split(' ');
          const [, a, b, c] = /^(\d+) × (\d+) = (\d+)$/.exec(question.payload!.math!)!;
          expect(Number(a) * Number(b), question.prompt).toBe(Number(c));
          expect(isProduct(question.answer, x, y), question.prompt).toBe(true);
          expect(sameDecimal(String(scaled(x).n), a)).toBe(true);
          expect(sameDecimal(String(scaled(y).n), b)).toBe(true);
          expect(scaled(x).s + scaled(y).s, question.prompt).toBeGreaterThan(0);
        }
      }
    }
  });

  it('estimate: exactly one option is the product; the others are the same digits with the point elsewhere', () => {
    for (const level of LEVELS) eachSpec((random) => generateEstimate(level, random), assertSoundEstimate);
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of questions(estimateBuilder, level, seed)) {
          const [, x, y] = question.prompt.split(' ');
          expect(question.options.filter((option) => isProduct(option, x, y)), question.prompt).toEqual([question.answer]);
          expect(question.options).toHaveLength(4);
          const digits = (text: string) => text.replace('.', '').replace(/^0+/, '').replace(/0+$/, '');
          for (const option of question.options) expect(digits(option), question.prompt).toBe(digits(question.answer));
        }
      }
    }
  });
});
