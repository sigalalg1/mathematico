import { builderFor, createG3Activity, entryOr, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions, type G3Builder, type RandomSource } from './common';
import type { G3Difficulty, G3Payload } from './types';

/**
 * C09 - multiplying and dividing by 10, 100 and 1,000 (the digits move 1, 2 or 3 places), and multiplying by whole
 * tens and hundreds (3 x 20, 4 x 300, 20 x 30). Results stay within 10,000; division is always exact. Needs
 * verification: whether Grade 3 includes tens x tens and the missing factor / divisor questions.
 */

export type Factor = 10 | 100 | 1000;
const ZEROS: Record<Factor, number> = { 10: 1, 100: 2, 1000: 3 };

// --- multiply by 10, 100, 1000 -------------------------------------------------------------------------------------------------

export interface MulSpec {
  form: 'result' | 'missing';
  n: number;
  factor: Factor;
  result: number;
}

export function generateMul(difficulty: G3Difficulty, random: RandomSource): MulSpec {
  const factors: Factor[] = difficulty === 'basic' ? [10] : difficulty === 'intermediate' ? [10, 100] : [10, 100, 1000];
  const factor = pick(random, factors);
  const maxN = factor === 1000 ? 9 : factor === 100 ? 99 : difficulty === 'hard' ? 999 : 99;
  const n = randomInt(random, 2, maxN);
  const form = difficulty === 'hard' && random() < 0.3 ? 'missing' : 'result';
  return { form, n, factor, result: n * factor };
}

export function assertSoundMul(spec: MulSpec, difficulty: G3Difficulty): void {
  if (spec.result !== spec.n * spec.factor || spec.result > 10000) throw new Error('mul: wrong product or above 10,000');
  if (difficulty === 'basic' && spec.factor !== 10) throw new Error('mul: basic multiplies by 10');
  if (difficulty !== 'hard' && spec.factor === 1000) throw new Error('mul: thousand is hard');
  if (spec.form === 'missing' && difficulty !== 'hard') throw new Error('mul: missing factor is hard');
}

export const mulBuilder: G3Builder = builderFor((difficulty, random, index) => {
  const spec = generateMul(difficulty, random);
  assertSoundMul(spec, difficulty);
  const { n, factor, result } = spec;
  const visual: G3Payload['visual'] = difficulty === 'hard' ? { kind: 'none' } : { kind: 'shift', from: n, to: result, dir: 'mul', factor, hideTo: true };
  if (spec.form === 'missing') {
    return makeQuestion({
      id: `g3x-${index}`,
      prompt: `${n} × ? = ${result}`,
      answer: String(factor),
      options: shuffledOptions(String(factor), ([1, 10, 100, 1000] as const).filter((value) => value !== factor).map(String), random),
      payload: { promptKey: 'grade3A.times10.prompt.mulMissing', math: `${n} × ? = ${result}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade3A.times10.explain.mulMissing' },
    });
  }
  return numericQuestion({
    id: `g3x-${index}`,
    prompt: `${n} × ${factor}`,
    answer: result,
    wrong: [result * 10, result / 10, n * (factor === 10 ? 100 : factor === 100 ? 10 : 100), n + factor, n * 1000, n],
    range: { min: 0, max: 100000 },
    random,
    payload: { promptKey: 'grade3A.times10.prompt.mul', math: `${n} × ${factor} = ?`, visual, response: entryOr(difficulty, 'hard'), explainKey: `grade3A.times10.explain.mul${ZEROS[factor]}`, explainParams: { n, zeros: ZEROS[factor] } },
  });
});

// --- divide by 10, 100, 1000 ---------------------------------------------------------------------------------------------------

export interface DivSpec {
  form: 'result' | 'missing';
  dividend: number;
  divisor: Factor;
  result: number;
}

export function generateDiv(difficulty: G3Difficulty, random: RandomSource): DivSpec {
  const divisors: Factor[] = difficulty === 'basic' ? [10] : difficulty === 'intermediate' ? [10, 100] : [10, 100, 1000];
  const divisor = pick(random, divisors);
  const resultMax = difficulty === 'hard' ? (divisor === 1000 ? 10 : divisor === 100 ? 100 : 999) : 99;
  const result = randomInt(random, divisor === 1000 ? 2 : 2, resultMax);
  const form = difficulty === 'hard' && random() < 0.3 ? 'missing' : 'result';
  return { form, dividend: result * divisor, divisor, result };
}

export function assertSoundDiv(spec: DivSpec, difficulty: G3Difficulty): void {
  if (spec.dividend % spec.divisor !== 0 || spec.dividend / spec.divisor !== spec.result) throw new Error('div: not an exact division');
  if (spec.dividend > 10000 || spec.result < 1) throw new Error('div: outside 10,000');
  if (difficulty === 'basic' && spec.divisor !== 10) throw new Error('div: basic divides by 10');
  if (difficulty !== 'hard' && spec.divisor === 1000) throw new Error('div: thousand is hard');
}

export const divBuilder: G3Builder = builderFor((difficulty, random, index) => {
  const spec = generateDiv(difficulty, random);
  assertSoundDiv(spec, difficulty);
  const { dividend, divisor, result } = spec;
  const visual: G3Payload['visual'] = difficulty === 'hard' ? { kind: 'none' } : { kind: 'shift', from: dividend, to: result, dir: 'div', factor: divisor, hideTo: true };
  if (spec.form === 'missing') {
    return makeQuestion({
      id: `g3d-${index}`,
      prompt: `${dividend} ÷ ? = ${result}`,
      answer: String(divisor),
      options: shuffledOptions(String(divisor), ([1, 10, 100, 1000] as const).filter((value) => value !== divisor).map(String), random),
      payload: { promptKey: 'grade3A.times10.prompt.divMissing', math: `${dividend} ÷ ? = ${result}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade3A.times10.explain.divMissing' },
    });
  }
  return numericQuestion({
    id: `g3d-${index}`,
    prompt: `${dividend} ÷ ${divisor}`,
    answer: result,
    wrong: [result * 10, Math.floor(result / 10), dividend / (divisor === 1000 ? 100 : divisor * 10), dividend / (divisor === 10 ? 1 : divisor / 10), dividend - divisor, result + 1],
    range: { min: 0, max: 10000 },
    random,
    payload: { promptKey: 'grade3A.times10.prompt.div', math: `${dividend} ÷ ${divisor} = ?`, visual, response: entryOr(difficulty, 'hard'), explainKey: `grade3A.times10.explain.div${ZEROS[divisor]}`, explainParams: { n: dividend, zeros: ZEROS[divisor] } },
  });
});

// --- whole tens and hundreds -------------------------------------------------------------------------------------------------

export interface WholeSpec {
  /** The two factors in the order shown. */
  left: number;
  right: number;
  /** The single-digit fact behind the exercise, e.g. 3 x 2 for 3 x 20. */
  fact: [number, number];
  product: number;
}

export function generateWhole(difficulty: G3Difficulty, random: RandomSource): WholeSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const a = randomInt(random, 2, 9);
    const k = randomInt(random, 2, 9);
    let unitA = 1;
    let unitB: number;
    if (difficulty === 'basic') {
      unitB = 10;
      if (a * k > 9) continue;
    } else if (difficulty === 'intermediate') {
      unitB = random() < 0.65 ? 10 : 100;
      if (unitB === 100 && a * k > 9) continue;
    } else {
      unitB = pick(random, [10, 100, 10]);
      if (unitB === 10 && random() < 0.5) unitA = 10; // tens x tens
    }
    const bigger = a * unitA;
    const other = k * unitB;
    const product = bigger * other;
    const swap = random() < 0.5;
    return { left: swap ? other : bigger, right: swap ? bigger : other, fact: [a, k], product };
  }
  return { left: 3, right: 20, fact: [3, 2], product: 60 };
}

export function assertSoundWhole(spec: WholeSpec, difficulty: G3Difficulty): void {
  if (spec.left * spec.right !== spec.product || spec.product > 10000) throw new Error('whole: wrong product');
  const stripped = (value: number): number => Number(String(value).replace(/0+$/, '') || '0');
  if (stripped(spec.left) * stripped(spec.right) !== spec.fact[0] * spec.fact[1]) throw new Error('whole: the table fact does not match');
  if (difficulty === 'basic' && spec.product >= 100) throw new Error('whole: basic stays below 100');
  if (difficulty !== 'hard' && spec.left % 10 === 0 && spec.right % 10 === 0) throw new Error('whole: tens x tens is hard');
}

export const wholeBuilder: G3Builder = builderFor((difficulty, random, index) => {
  const spec = generateWhole(difficulty, random);
  assertSoundWhole(spec, difficulty);
  const { left, right, product, fact } = spec;
  const base = fact[0] * fact[1];
  return numericQuestion({
    id: `g3w-${index}`,
    prompt: `${left} × ${right}`,
    answer: product,
    wrong: [base, product * 10, product / 10, left + right, base * 10 === product ? base * 100 : base * 10, base * 1000],
    range: { min: 0, max: 10000 },
    random,
    payload: {
      promptKey: 'grade3A.times10.prompt.whole',
      math: `${left} × ${right} = ?`,
      math2: difficulty === 'basic' ? `${fact[0]} × ${fact[1]} = ${base}` : undefined,
      visual: { kind: 'none' },
      response: entryOr(difficulty, 'hard'),
      explainKey: 'grade3A.times10.explain.whole',
      explainParams: { a: fact[0], b: fact[1], base },
    },
  });
});

export const TIMES10_SKILLS = ['g3Mul10', 'g3Div10', 'g3WholeTens'] as const;
export const TIMES10_BUILDERS = { g3Mul10: mulBuilder, g3Div10: divBuilder, g3WholeTens: wholeBuilder };
export const times10Activities = TIMES10_SKILLS.map((id) => createG3Activity(id, `grade3A.times10.skills.${id}`, TIMES10_BUILDERS[id]));
