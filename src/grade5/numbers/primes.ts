import { TIMES, builderFor, createG5Activity, entryOr, numericQuestion, pick, randomInt, textQuestion, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 15 chapter C, "factoring into primes" (p. 39 and the practice that follows): a prime has exactly two factors
 * (1 and itself), a composite more than two, and 1 is neither. Numbers are written as products of primes.
 */

export function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d += 1) if (n % d === 0) return false;
  return true;
}

/** The prime factors in ascending order, with repeats: 60 -> [2, 2, 3, 5]. */
export function primeFactors(n: number): number[] {
  const factors: number[] = [];
  let rest = n;
  for (let p = 2; p * p <= rest; p += 1) {
    while (rest % p === 0) {
      factors.push(p);
      rest /= p;
    }
  }
  if (rest > 1) factors.push(rest);
  return factors;
}

export function factorsOf(n: number): number[] {
  const result: number[] = [];
  for (let d = 1; d <= n; d += 1) if (n % d === 0) result.push(d);
  return result;
}

export const productText = (factors: readonly number[]): string => factors.join(` ${TIMES} `);

const PRIMES_TO_30 = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];

// --- prime, composite or neither -------------------------------------------------------------------------------------------------------

export interface KindSpec {
  n: number;
  kind: 'prime' | 'composite' | 'neither';
}

export function kindOf(n: number): KindSpec['kind'] {
  return n === 1 ? 'neither' : isPrime(n) ? 'prime' : 'composite';
}

export function generateKind(difficulty: G5Difficulty, random: RandomSource): KindSpec {
  const max = difficulty === 'basic' ? 30 : difficulty === 'intermediate' ? 100 : 200;
  const min = difficulty === 'hard' ? 20 : 2;
  const wanted = pick(random, ['prime', 'composite', 'composite', 'prime'] as const);
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const n = randomInt(random, min, max);
    if (kindOf(n) !== wanted) continue;
    if (difficulty === 'hard' && wanted === 'composite' && n % 2 === 0 && random() < 0.7) continue; // hard composites are the sneaky odd ones
    return { n, kind: wanted };
  }
  return { n: 17, kind: 'prime' };
}

export const kindBuilder: G5Builder = builderFor((difficulty, random, index) => {
  let spec = generateKind(difficulty, random);
  if (difficulty !== 'basic' && random() < 0.12) spec = { n: 1, kind: 'neither' };
  const options = ['prime', 'composite', 'neither'];
  return textQuestion({
    id: `g5k-${index}`,
    prompt: String(spec.n),
    answer: spec.kind,
    wrong: options.filter((option) => option !== spec.kind),
    howMany: 2,
    random,
    payload: {
      promptKey: 'grade5N.primes.q.kind',
      math: String(spec.n),
      optionStyle: 'kind',
      explainKey: `grade5N.primes.x.${spec.kind}`,
      explainParams: { n: spec.n, factors: factorsOf(spec.n).join(', '), first: spec.kind === 'composite' ? factorsOf(spec.n)[1] : 0 },
    },
  });
});

// --- writing as a product of primes ------------------------------------------------------------------------------------------------------

export interface FactorSpec {
  n: number;
  factors: number[];
}

export function generateFactorization(difficulty: G5Difficulty, random: RandomSource): FactorSpec {
  const pool = difficulty === 'basic' ? [2, 3, 5, 7] : difficulty === 'intermediate' ? [2, 3, 5, 7, 11] : [2, 3, 5, 7, 11, 13];
  const parts = difficulty === 'basic' ? randomInt(random, 2, 3) : difficulty === 'intermediate' ? randomInt(random, 2, 4) : randomInt(random, 3, 5);
  const cap = difficulty === 'basic' ? 60 : difficulty === 'intermediate' ? 200 : 1200;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const factors = Array.from({ length: parts }, () => pick(random, pool)).sort((a, b) => a - b);
    const n = factors.reduce((total, value) => total * value, 1);
    if (n > cap || n < 6) continue;
    return { n, factors };
  }
  return { n: 30, factors: [2, 3, 5] };
}

export function assertSoundFactorization(spec: FactorSpec): void {
  if (spec.factors.some((factor) => !isPrime(factor))) throw new Error('factorization: every factor must be prime');
  if (spec.factors.reduce((total, value) => total * value, 1) !== spec.n) throw new Error('factorization: product mismatch');
  if (productText(primeFactors(spec.n)) !== productText(spec.factors)) throw new Error('factorization: not the prime factorization');
}

export const factorizationBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateFactorization(difficulty, random);
  assertSoundFactorization(spec);
  const { n, factors } = spec;
  const answer = productText(factors);
  const wrong: string[] = [];
  // A composite factor left in: the right product but not all prime (4 x 3 x 5 for 60).
  const squares = factors.findIndex((value, i) => i > 0 && value === factors[i - 1]);
  if (squares > 0) wrong.push(productText([...factors.slice(0, squares - 1), factors[squares] * factors[squares - 1], ...factors.slice(squares + 1)]));
  else if (factors.length >= 3) wrong.push(productText([factors[0] * factors[1], ...factors.slice(2)]));
  // Another number: change one prime.
  for (let i = 0; i < factors.length && wrong.length < 5; i += 1) {
    const swap = pick(random, [2, 3, 5, 7, 11].filter((value) => value !== factors[i]));
    const changed = factors.map((value, position) => (position === i ? swap : value)).sort((a, b) => a - b);
    wrong.push(productText(changed));
  }
  wrong.push(productText([...factors, pick(random, [2, 3])].sort((a, b) => a - b)));
  wrong.push(productText(factors.slice(0, -1)));
  const unique = [...new Set(wrong)].filter((text) => text !== answer);
  return textQuestion({
    id: `g5f-${index}`,
    prompt: String(n),
    answer,
    wrong: unique,
    random,
    payload: { promptKey: 'grade5N.primes.q.factorization', math: `${n} = ?`, optionStyle: 'order', explainKey: 'grade5N.primes.x.factorization', explainParams: { n, product: answer } },
  });
});

// --- which numbers are the prime factors ---------------------------------------------------------------------------------------------------

export const factorSetBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateFactorization(difficulty, random);
  const distinct = [...new Set(spec.factors)];
  const answer = distinct.join(', ');
  const wrong: string[] = [];
  const full = factorsOf(spec.n).filter((value) => value !== 1 && value !== spec.n).slice(0, 3);
  if (full.length > 0) wrong.push(full.join(', '));
  wrong.push([1, ...distinct].join(', '));
  wrong.push([...distinct, spec.n].join(', '));
  const other = distinct.map((value) => (PRIMES_TO_30.includes(value + 2) ? value + 2 : value + 1));
  wrong.push(other.join(', '));
  wrong.push(distinct.slice(1).concat(distinct.length === 1 ? [4] : []).join(', '));
  const unique = [...new Set(wrong)].filter((text) => text !== answer);
  return textQuestion({
    id: `g5q-${index}`,
    prompt: String(spec.n),
    answer,
    wrong: unique,
    random,
    payload: { promptKey: 'grade5N.primes.q.factorSet', math: String(spec.n), optionStyle: 'order', explainKey: 'grade5N.primes.x.factorSet', explainParams: { n: spec.n, product: productText(spec.factors) } },
  });
});

// --- how many factors ----------------------------------------------------------------------------------------------------------------------

export function generateFactorCount(difficulty: G5Difficulty, random: RandomSource): number {
  const max = difficulty === 'basic' ? 24 : difficulty === 'intermediate' ? 60 : 100;
  return randomInt(random, 4, max);
}

export const factorCountBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const n = generateFactorCount(difficulty, random);
  const list = factorsOf(n);
  return numericQuestion({
    id: `g5n-${index}`,
    prompt: String(n),
    answer: list.length,
    wrong: [list.length - 1, list.length + 1, list.length - 2, list.length + 2, 2],
    range: { min: 1, max: 20 },
    random,
    payload: {
      promptKey: 'grade5N.primes.q.factorCount',
      math: String(n),
      response: entryOr(difficulty, 'hard'),
      explainKey: 'grade5N.primes.x.factorCount',
      explainParams: { n, list: list.join(', '), count: list.length },
    },
  });
});

export const PRIME_SKILLS = ['g5PrimeKind', 'g5Factorization', 'g5FactorSet', 'g5FactorCount'] as const;
export const PRIME_BUILDERS = { g5PrimeKind: kindBuilder, g5Factorization: factorizationBuilder, g5FactorSet: factorSetBuilder, g5FactorCount: factorCountBuilder };
export const primeActivities = PRIME_SKILLS.map((id) => createG5Activity(id, `grade5N.primes.skills.${id}`, PRIME_BUILDERS[id]));
