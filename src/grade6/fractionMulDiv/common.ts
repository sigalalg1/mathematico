import { fmtMixed, fromMixed, reduce, toMixed, type Frac, type Mixed } from '../../grade5/fractions/frac';

export { builderFor, createG5Activity as createG6Activity, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions } from '../../grade5/fractions/common';
export type { G5Builder as G6Builder, RandomSource } from '../../grade5/fractions/common';
export type { G5Difficulty as G6Difficulty, G5Payload as G6Payload } from '../../grade5/fractions/types';
export { fractionChoice, fractionEntry } from '../fractions/common';

export const NS = 'grade6FracMulDiv';

/** Exact product and quotient of two fractions (not reduced). */
export const mulFrac = (a: Frac, b: Frac): Frac => ({ n: a.n * b.n, d: a.d * b.d });
export const divFrac = (a: Frac, b: Frac): Frac => ({ n: a.n * b.d, d: a.d * b.n });

/** A mixed number (whole part, proper fraction) as the value it stands for. */
export const valueOfMixed = (m: Mixed): Frac => fromMixed(m);

/** Shows a fraction value in lowest terms, as a mixed number from one whole up (`2_1/2`). */
export const showSimplest = (f: Frac): string => {
  const r = reduce(f);
  return r.n >= r.d ? fmtMixed(toMixed(r)) : `${r.n}/${r.d}`;
};
