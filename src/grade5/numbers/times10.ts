import { DIVIDE, TIMES, builderFor, createG5Activity, entryOr, fmt, numericQuestion, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 15 chapter B (pp. 10-12): multiplying and dividing by 10, 100, 1,000 and 1,000,000, equal quotients when a
 * divisor or dividend gains zeros, and multiplication by whole tens, hundreds and thousands (300 x 40 = 12 x 1,000).
 * All divisions are exact, all results stay below 10,000,000,000.
 */

export const MAX_RESULT = 9_999_999_999;
const zerosOf = (factor: number): number => String(factor).length - 1;

// --- x 10 / 100 / 1,000 / 1,000,000 ----------------------------------------------------------------------------------------------

export interface ScaleSpec {
  form: 'result' | 'missing';
  /** The number that is scaled (the multiplicand, or the quotient of a division). */
  n: number;
  factor: number;
  /** The product (mul) or the dividend (div). */
  big: number;
  /** For mul: the factor comes first (100 x 98,200). */
  factorFirst: boolean;
}

function factorsFor(difficulty: G5Difficulty): number[] {
  return difficulty === 'basic' ? [10, 100] : difficulty === 'intermediate' ? [10, 100, 1000] : [10, 100, 1000, 10000, 1_000_000];
}

function numberFor(difficulty: G5Difficulty, random: RandomSource): number {
  if (difficulty === 'basic') return randomInt(random, 2, 999);
  if (difficulty === 'intermediate') return pick(random, [randomInt(random, 20, 99999), randomInt(random, 2, 99) * 1000 + randomInt(random, 0, 9) * 10, randomInt(random, 4, 99) * 100 + 5]);
  return pick(random, [randomInt(random, 3, 9) * 1000, randomInt(random, 100, 99999), randomInt(random, 3, 9) * 10 ** pick(random, [2, 3, 4])]);
}

export function generateScale(op: 'mul' | 'div', difficulty: G5Difficulty, random: RandomSource): ScaleSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const factor = pick(random, factorsFor(difficulty));
    const n = numberFor(difficulty, random);
    const big = n * factor;
    if (big > MAX_RESULT) continue;
    const form = difficulty !== 'basic' && random() < 0.25 ? 'missing' : 'result';
    return { form, n, factor, big, factorFirst: op === 'mul' && random() < 0.3 };
  }
  return { form: 'result', n: 45, factor: 10, big: 450, factorFirst: false };
}

export function assertSoundScale(op: 'mul' | 'div', spec: ScaleSpec, difficulty: G5Difficulty): void {
  if (spec.big !== spec.n * spec.factor || spec.big > MAX_RESULT) throw new Error('scale: wrong product');
  if (difficulty === 'basic' && spec.factor > 100) throw new Error('scale: basic uses 10 and 100');
  if (difficulty === 'intermediate' && spec.factor > 1000) throw new Error('scale: intermediate stops at 1,000');
  if (spec.form === 'missing' && difficulty === 'basic') throw new Error('scale: the missing factor starts at intermediate');
  if (op === 'div' && spec.factorFirst) throw new Error('scale: division has no factor first');
}

function scaleBuilder(op: 'mul' | 'div'): G5Builder {
  return builderFor((difficulty, random, index) => {
    const spec = generateScale(op, difficulty, random);
    assertSoundScale(op, spec, difficulty);
    const { n, factor, big } = spec;
    const sign = op === 'mul' ? TIMES : DIVIDE;
    if (spec.form === 'missing') {
      const options = [10, 100, 1000, 10000, 1_000_000].filter((value) => value !== factor);
      const math = op === 'mul' ? `${fmt(n)} ${TIMES} ? = ${fmt(big)}` : `${fmt(big)} ${DIVIDE} ? = ${fmt(n)}`;
      return textQuestion({
        id: `g5s-${index}`,
        prompt: math,
        answer: String(factor),
        wrong: options.map(String),
        random,
        payload: { promptKey: `grade5N.times10.q.${op}Missing`, math, explainKey: 'grade5N.times10.x.missing', explainParams: { n, big } },
      });
    }
    const math = op === 'mul' ? (spec.factorFirst ? `${fmt(factor)} ${TIMES} ${fmt(n)} = ?` : `${fmt(n)} ${TIMES} ${fmt(factor)} = ?`) : `${fmt(big)} ${DIVIDE} ${fmt(factor)} = ?`;
    const answer = op === 'mul' ? big : n;
    const z = zerosOf(factor);
    const wrong =
      op === 'mul'
        ? [big * 10, big / 10, n * 10 ** (z + 1), n * 10 ** Math.max(1, z - 1), n + factor, n * (z + 1)]
        : [n * 10, Math.floor(n / 10), big / 10 ** (z + 1), big / 10 ** Math.max(0, z - 1), big - factor, n + 1];
    return numericQuestion({
      id: `g5s-${index}`,
      prompt: math,
      answer,
      wrong: wrong.filter((value) => Number.isInteger(value)),
      range: { min: 0, max: MAX_RESULT * 10 },
      random,
      payload: {
        promptKey: `grade5N.times10.q.${op}`,
        math,
        response: entryOr(difficulty, 'intermediate'),
        explainKey: `grade5N.times10.x.${op}`,
        explainParams: { n: fmt(n), zeros: z, sign },
      },
    });
  });
}

export const mulBuilder = scaleBuilder('mul');
export const divBuilder = scaleBuilder('div');

// --- whole tens, hundreds, thousands -------------------------------------------------------------------------------------------

export interface WholeSpec {
  left: number;
  right: number;
  /** The two parts before the zeros are added: 300 x 40 -> [3, 4] with 3 zeros in total. */
  parts: [number, number];
  zeros: number;
  product: number;
}

const strip = (value: number): number => Number(String(value).replace(/0+$/, '') || '0');

export function generateWhole(difficulty: G5Difficulty, random: RandomSource): WholeSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    let a: number;
    let b: number;
    let zeroA: number;
    let zeroB: number;
    if (difficulty === 'basic') {
      a = randomInt(random, 2, 9);
      b = randomInt(random, 2, 9);
      zeroA = randomInt(random, 0, 2);
      zeroB = randomInt(random, 1, 2);
    } else if (difficulty === 'intermediate') {
      a = pick(random, [randomInt(random, 2, 9), randomInt(random, 11, 99)]);
      b = randomInt(random, 2, 9);
      zeroA = randomInt(random, 0, 2);
      zeroB = randomInt(random, 1, 2);
    } else {
      a = pick(random, [randomInt(random, 2, 9), randomInt(random, 11, 99), randomInt(random, 101, 999)]);
      b = pick(random, [randomInt(random, 2, 9), randomInt(random, 11, 99)]);
      zeroA = randomInt(random, 0, 4);
      zeroB = randomInt(random, 1, 3);
    }
    if (a % 10 === 0 || b % 10 === 0) continue;
    const left = a * 10 ** zeroA;
    const right = b * 10 ** zeroB;
    const product = left * right;
    if (product > MAX_RESULT) continue;
    if (difficulty === 'basic' && product > 100000) continue;
    const swap = random() < 0.5;
    return { left: swap ? right : left, right: swap ? left : right, parts: [a, b], zeros: zeroA + zeroB, product };
  }
  return { left: 300, right: 40, parts: [3, 4], zeros: 3, product: 12000 };
}

export function assertSoundWhole(spec: WholeSpec): void {
  if (spec.left * spec.right !== spec.product || spec.product > MAX_RESULT) throw new Error('whole: wrong product');
  if (strip(spec.left) * strip(spec.right) !== spec.parts[0] * spec.parts[1]) throw new Error('whole: the parts do not match');
  if (String(spec.product).length - String(spec.parts[0] * spec.parts[1]).length !== spec.zeros) throw new Error('whole: zero count');
}

export const wholeBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateWhole(difficulty, random);
  assertSoundWhole(spec);
  const { left, right, product, parts, zeros } = spec;
  const base = parts[0] * parts[1];
  const math = `${fmt(left)} ${TIMES} ${fmt(right)} = ?`;
  return numericQuestion({
    id: `g5w-${index}`,
    prompt: math,
    answer: product,
    wrong: [base * 10 ** (zeros + 1), base * 10 ** Math.max(0, zeros - 1), base, left + right, product * 10],
    range: { min: 0, max: MAX_RESULT * 10 },
    random,
    payload: {
      promptKey: 'grade5N.times10.q.whole',
      math,
      math2: difficulty === 'basic' ? `${parts[0]} ${TIMES} ${parts[1]} = ${base}` : undefined,
      response: entryOr(difficulty, 'intermediate'),
      explainKey: 'grade5N.times10.x.whole',
      explainParams: { a: parts[0], b: parts[1], base: fmt(base), zeros },
    },
  });
});

// --- equal quotients: more zeros in the divisor or the dividend --------------------------------------------------------------------------------

export interface EquivSpec {
  form: 'divisor' | 'dividend';
  dividend: number;
  divisor: number;
  quotient: number;
  shift: number;
  nextDividend: number;
  nextDivisor: number;
  nextQuotient: number;
}

export function generateEquiv(difficulty: G5Difficulty, random: RandomSource): EquivSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const shift = difficulty === 'hard' ? randomInt(random, 1, 3) : 1;
    const form = random() < 0.5 ? 'divisor' : 'dividend';
    const divisor = difficulty === 'basic' ? randomInt(random, 12, 99) : difficulty === 'intermediate' ? randomInt(random, 12, 999) : randomInt(random, 12, 9999);
    if (divisor % 10 === 0) continue;
    const quotient = form === 'divisor' ? randomInt(random, 1, 9) * 10 ** (shift + randomInt(random, 0, 1)) : randomInt(random, 2, difficulty === 'basic' ? 9 : 99) * 10 ** randomInt(random, 0, 1);
    const dividend = quotient * divisor;
    if (dividend > 99_999_999) continue;
    if (form === 'divisor') return { form, dividend, divisor, quotient, shift, nextDividend: dividend, nextDivisor: divisor * 10 ** shift, nextQuotient: quotient / 10 ** shift };
    return { form, dividend, divisor, quotient, shift, nextDividend: dividend * 10 ** shift, nextDivisor: divisor, nextQuotient: quotient * 10 ** shift };
  }
  return { form: 'divisor', dividend: 3400, divisor: 34, quotient: 100, shift: 1, nextDividend: 3400, nextDivisor: 340, nextQuotient: 10 };
}

export function assertSoundEquiv(spec: EquivSpec): void {
  if (spec.dividend !== spec.divisor * spec.quotient) throw new Error('equiv: the first exercise is wrong');
  if (spec.nextDividend !== spec.nextDivisor * spec.nextQuotient || !Number.isInteger(spec.nextQuotient)) throw new Error('equiv: the second exercise is wrong');
}

export const equivBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateEquiv(difficulty, random);
  assertSoundEquiv(spec);
  const { dividend, divisor, quotient, nextDividend, nextDivisor, nextQuotient, form } = spec;
  return numericQuestion({
    id: `g5e-${index}`,
    prompt: `${dividend} ${DIVIDE} ${divisor} = ${quotient}`,
    answer: nextQuotient,
    wrong: [nextQuotient * 10, Math.floor(nextQuotient / 10), quotient, quotient * 10, quotient / 10],
    range: { min: 0, max: MAX_RESULT },
    random,
    payload: {
      promptKey: 'grade5N.times10.q.equiv',
      math: `${fmt(dividend)} ${DIVIDE} ${fmt(divisor)} = ${fmt(quotient)}`,
      math2: `${fmt(nextDividend)} ${DIVIDE} ${fmt(nextDivisor)} = ?`,
      response: entryOr(difficulty, 'intermediate'),
      explainKey: `grade5N.times10.x.equiv.${form}`,
      explainParams: { quotient: fmt(quotient), answer: fmt(nextQuotient) },
    },
  });
});

export const TIMES10_SKILLS = ['g5Mul10', 'g5Div10', 'g5MulWhole', 'g5DivEquiv'] as const;
export const TIMES10_BUILDERS = { g5Mul10: mulBuilder, g5Div10: divBuilder, g5MulWhole: wholeBuilder, g5DivEquiv: equivBuilder };
export const times10Activities = TIMES10_SKILLS.map((id) => createG5Activity(id, `grade5N.times10.skills.${id}`, TIMES10_BUILDERS[id]));
