import { shuffle } from '../../utils/shuffle';
import { fmtFrac, frac, gcd, sameValue, type Frac } from './frac';
import { builderFor, createG5Activity, entryQuestion, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions, textChoiceQuestion, wrongFractions, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 14 chapters A-D: equal fractions (A), expansion (B), reduction (C), expansion and reduction together (D).
 * Expanding multiplies the numerator and the denominator by the same number, reducing divides both; the value of the
 * fraction does not change.
 */

const range = (lo: number, hi: number): number[] => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

/** A fraction below one whole (or, when `improper`, up to twice a whole) with a denominator in the range. */
export function drawBase(random: RandomSource, dLo: number, dHi: number, improper = false, simplest = true): Frac {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const d = randomInt(random, dLo, dHi);
    const n = randomInt(random, 1, improper ? 2 * d - 1 : d - 1);
    if (n === d) continue;
    if (simplest && gcd(n, d) !== 1) continue;
    return frac(n, d);
  }
  return frac(1, dLo);
}

/** Wrong "equal" fractions made by the typical slips: adding instead of multiplying, changing only one part. */
export function expandSlips(base: Frac, k: number): Frac[] {
  return [frac(base.n + k, base.d + k), frac(base.n * k, base.d), frac(base.n, base.d * k), frac(base.n + k, base.d * k), frac(base.n * k, base.d * k + 1)];
}

/* ---------------------------------------------------------------- A: equal fractions from a picture */

export type EqualPictureKind = 'refine' | 'fill' | 'names';

export interface EqualPictureSpec {
  kind: EqualPictureKind;
  base: Frac;
  k: number;
}

export function generateEqualPicture(difficulty: G5Difficulty, random: RandomSource): EqualPictureSpec {
  const limits = { basic: { d: [2, 4], k: [2, 3] }, intermediate: { d: [2, 6], k: [2, 4] }, hard: { d: [3, 8], k: [2, 5] } }[difficulty];
  const base = drawBase(random, limits.d[0], limits.d[1]);
  const k = randomInt(random, limits.k[0], limits.k[1]);
  const kind: EqualPictureKind = difficulty === 'basic' ? pick(random, ['refine', 'fill'] as const) : pick(random, ['refine', 'fill', 'names'] as const);
  return { kind, base, k };
}

export function assertSoundEqualPicture(spec: EqualPictureSpec): void {
  if (spec.base.d * spec.k > 40) throw new Error('equalPicture: too many cells');
  if (spec.base.n >= spec.base.d) throw new Error('equalPicture: the shaded part is below one whole');
}

export const equalPictureBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateEqualPicture(difficulty, random);
  assertSoundEqualPicture(spec);
  const { base, k } = spec;
  const fine = frac(base.n * k, base.d * k);
  const id = `g5ep-${index}`;
  if (spec.kind === 'refine') {
    const wrong = wrongFractions(fine, expandSlips(base, k), random);
    return textChoiceQuestion({
      id,
      prompt: `refine ${fmtFrac(base)} ${k}`,
      answer: fmtFrac(fine),
      wrong: wrong.map(fmtFrac),
      random,
      payload: { promptKey: 'grade5Fractions.equal.prompt.refine', promptParams: { n: base.n, d: base.d, k }, visual: { kind: 'bar', parts: base.d, shaded: base.n, split: k }, explainKey: 'grade5Fractions.equal.explain.refine' },
    });
  }
  if (spec.kind === 'fill') {
    return numericQuestion({
      id,
      prompt: `fill ${fmtFrac(base)} ${fmtFrac(fine)}`,
      answer: fine.n,
      wrong: [base.n + k, base.n * k + 1, base.n * k - 1, fine.d - base.d],
      range: { min: 1, max: fine.d },
      typed: difficulty === 'hard',
      random,
      payload: { promptKey: 'grade5Fractions.equal.prompt.fill', math: `${fmtFrac(base)} = ?/${fine.d}`, visual: difficulty === 'hard' ? { kind: 'none' } : { kind: 'bar', parts: fine.d, shaded: fine.n, split: 1 }, explainKey: 'grade5Fractions.equal.explain.fill' },
    });
  }
  const wrong = wrongFractions(base, [frac(base.n + k, base.d + k), frac(fine.n, base.d), frac(base.n, fine.d), frac(fine.n + 1, fine.d)].filter((value) => !sameValue(value, base)), random);
  return textChoiceQuestion({
    id,
    prompt: `names ${fmtFrac(fine)}`,
    answer: fmtFrac(base),
    wrong: wrong.map(fmtFrac),
    random,
    payload: { promptKey: 'grade5Fractions.equal.prompt.names', promptParams: { n: fine.n, d: fine.d }, visual: { kind: 'bar', parts: fine.d, shaded: fine.n, split: 1 }, explainKey: 'grade5Fractions.equal.explain.names' },
  });
});

/* ---------------------------------------------------------------- B: expansion */

export type ExpandKind = 'numerator' | 'denominator' | 'factor' | 'pickEqual';

export interface ExpandSpec {
  kind: ExpandKind;
  base: Frac;
  k: number;
}

const EXPAND_LIMITS = {
  basic: { d: [2, 6], k: [2, 3], improper: false, maxD: 24 },
  intermediate: { d: [2, 10], k: [2, 5], improper: false, maxD: 50 },
  hard: { d: [2, 12], k: [2, 10], improper: true, maxD: 99 },
} as const;

export function generateExpand(difficulty: G5Difficulty, random: RandomSource): ExpandSpec {
  const limits = EXPAND_LIMITS[difficulty];
  const kind: ExpandKind = pick(random, ['numerator', 'denominator', 'factor', 'pickEqual'] as const);
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const base = drawBase(random, limits.d[0], limits.d[1], limits.improper);
    const k = randomInt(random, limits.k[0], limits.k[1]);
    if (base.d * k <= limits.maxD) return { kind, base, k };
  }
  return { kind, base: frac(1, 2), k: 2 };
}

export function assertSoundExpand(spec: ExpandSpec, difficulty: G5Difficulty): void {
  const limits = EXPAND_LIMITS[difficulty];
  if (spec.base.d * spec.k > limits.maxD) throw new Error('expand: denominator too large');
  if (spec.k < limits.k[0] || spec.k > limits.k[1]) throw new Error('expand: factor outside the level');
}

export const expandBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateExpand(difficulty, random);
  assertSoundExpand(spec, difficulty);
  const { base, k } = spec;
  const big = frac(base.n * k, base.d * k);
  const id = `g5ex-${index}`;
  const typed = difficulty !== 'basic';
  const showArrows = difficulty === 'basic';
  const explainKey = 'grade5Fractions.equal.explain.expand';
  if (spec.kind === 'numerator' || spec.kind === 'denominator') {
    const hideNumerator = spec.kind === 'numerator';
    const answer = hideNumerator ? big.n : big.d;
    const right = hideNumerator ? `?/${big.d}` : `${big.n}/?`;
    return numericQuestion({
      id,
      prompt: `expand ${fmtFrac(base)} ${right}`,
      answer,
      wrong: hideNumerator ? [base.n + k, base.n * k + 1, base.n * k - 1, big.d] : [base.d + k, base.d * k + 1, base.d * k - 1, big.n],
      range: { min: 1, max: 200 },
      typed,
      random,
      payload: {
        promptKey: 'grade5Fractions.equal.prompt.expandFill',
        math: `${fmtFrac(base)} = ${right}`,
        visual: showArrows ? { kind: 'arrows', left: fmtFrac(base), right, op: '×', factor: String(k) } : { kind: 'none' },
        explainKey,
      },
    });
  }
  if (spec.kind === 'factor') {
    return numericQuestion({
      id,
      prompt: `expand factor ${fmtFrac(base)} ${fmtFrac(big)}`,
      answer: k,
      wrong: [k + 1, k - 1, big.n - base.n, 2 * k],
      range: { min: 2, max: 12 },
      typed,
      random,
      payload: { promptKey: 'grade5Fractions.equal.prompt.expandFactor', math: `${fmtFrac(base)} = ${fmtFrac(big)}`, visual: { kind: 'arrows', left: fmtFrac(base), right: fmtFrac(big), op: '×', factor: '?' }, explainKey },
    });
  }
  const wrong = wrongFractions(big, expandSlips(base, k), random);
  return textChoiceQuestion({
    id,
    prompt: `expand pick ${fmtFrac(base)}`,
    answer: fmtFrac(big),
    wrong: wrong.map(fmtFrac),
    random,
    payload: { promptKey: 'grade5Fractions.equal.prompt.pickEqual', promptParams: { n: base.n, d: base.d }, math: fmtFrac(base), visual: { kind: 'none' }, explainKey: 'grade5Fractions.equal.explain.pickEqual' },
  });
});

/* ---------------------------------------------------------------- C: reduction */

export type ReduceKind = 'numerator' | 'denominator' | 'factor' | 'simplest' | 'isSimplest' | 'pickReduced';

export interface ReduceSpec {
  kind: ReduceKind;
  /** The fraction in lowest terms. */
  small: Frac;
  /** The factor it was multiplied by to make `big`. */
  k: number;
  big: Frac;
  /** `isSimplest` only: the fraction that is asked about (the lowest-terms one, or `big`). */
  asked: Frac;
}

const REDUCE_LIMITS = {
  basic: { d: [2, 6], k: [2, 3], maxD: 24, kinds: ['numerator', 'denominator', 'factor', 'pickReduced'] as ReduceKind[] },
  intermediate: { d: [2, 9], k: [2, 6], maxD: 54, kinds: ['numerator', 'denominator', 'factor', 'simplest', 'isSimplest', 'pickReduced'] as ReduceKind[] },
  hard: { d: [2, 12], k: [2, 9], maxD: 99, kinds: ['simplest', 'simplest', 'isSimplest', 'factor', 'numerator', 'denominator'] as ReduceKind[] },
} as const;

export function generateReduce(difficulty: G5Difficulty, random: RandomSource): ReduceSpec {
  const limits = REDUCE_LIMITS[difficulty];
  const kind = pick(random, limits.kinds);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const small = drawBase(random, limits.d[0], limits.d[1], difficulty === 'hard');
    const k = randomInt(random, limits.k[0], limits.k[1]);
    if (small.d * k > limits.maxD) continue;
    const big = frac(small.n * k, small.d * k);
    // "is it in lowest terms": half of the time ask about a fraction that really is, built the other way round
    const asked = kind === 'isSimplest' && random() < 0.45 ? small : big;
    return { kind, small, k, big, asked };
  }
  return { kind, small: frac(1, 2), k: 2, big: frac(2, 4), asked: frac(2, 4) };
}

export function assertSoundReduce(spec: ReduceSpec): void {
  if (!sameValue(spec.small, spec.big)) throw new Error('reduce: values differ');
  if (gcd(spec.small.n, spec.small.d) !== 1) throw new Error('reduce: not in lowest terms');
  if (gcd(spec.big.n, spec.big.d) !== spec.k) throw new Error('reduce: the common factor is not k');
}

export const reduceBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateReduce(difficulty, random);
  assertSoundReduce(spec);
  const { small, big, k } = spec;
  const id = `g5rd-${index}`;
  const typed = difficulty !== 'basic';
  const explainKey = 'grade5Fractions.equal.explain.reduce';
  if (spec.kind === 'numerator' || spec.kind === 'denominator') {
    const hideNumerator = spec.kind === 'numerator';
    const right = hideNumerator ? `?/${small.d}` : `${small.n}/?`;
    return numericQuestion({
      id,
      prompt: `reduce ${fmtFrac(big)} ${right}`,
      answer: hideNumerator ? small.n : small.d,
      wrong: hideNumerator ? [big.n - k, small.n + 1, small.n - 1, big.n - big.d + small.d] : [big.d - k, small.d + 1, small.d - 1, small.d * 2],
      range: { min: 1, max: 200 },
      typed,
      random,
      payload: {
        promptKey: 'grade5Fractions.equal.prompt.reduceFill',
        math: `${fmtFrac(big)} = ${right}`,
        visual: difficulty === 'basic' ? { kind: 'arrows', left: fmtFrac(big), right, op: '÷', factor: String(k) } : { kind: 'none' },
        explainKey,
      },
    });
  }
  if (spec.kind === 'factor') {
    return numericQuestion({
      id,
      prompt: `reduce factor ${fmtFrac(big)} ${fmtFrac(small)}`,
      answer: k,
      wrong: [k + 1, k - 1, big.n - small.n, 2 * k],
      range: { min: 2, max: 12 },
      typed,
      random,
      payload: { promptKey: 'grade5Fractions.equal.prompt.reduceFactor', math: `${fmtFrac(big)} = ${fmtFrac(small)}`, visual: { kind: 'arrows', left: fmtFrac(big), right: fmtFrac(small), op: '÷', factor: '?' }, explainKey },
    });
  }
  if (spec.kind === 'simplest') {
    return entryQuestion({
      id,
      prompt: `simplest ${fmtFrac(big)}`,
      answerText: fmtFrac(small),
      value: small,
      grading: 'simplest',
      payload: { promptKey: 'grade5Fractions.equal.prompt.simplest', math: fmtFrac(big), visual: { kind: 'none' }, explainKey: 'grade5Fractions.equal.explain.simplest' },
    });
  }
  if (spec.kind === 'isSimplest') {
    const answer = gcd(spec.asked.n, spec.asked.d) === 1 ? 'yes' : 'no';
    return makeQuestion({
      id,
      prompt: `isSimplest ${fmtFrac(spec.asked)}`,
      answer,
      options: ['yes', 'no'],
      payload: { promptKey: 'grade5Fractions.equal.prompt.isSimplest', math: fmtFrac(spec.asked), visual: { kind: 'none' }, response: 'choice', optionStyle: 'yesno', explainKey: 'grade5Fractions.equal.explain.isSimplest' },
    });
  }
  // pickReduced: reduce by the given factor and pick the result
  const wrong = wrongFractions(small, [frac(big.n - k, big.d - k), frac(small.n, big.d), frac(big.n, small.d), frac(big.n - k, small.d)], random);
  return textChoiceQuestion({
    id,
    prompt: `reduce pick ${fmtFrac(big)} ${k}`,
    answer: fmtFrac(small),
    wrong: wrong.map(fmtFrac),
    random,
    payload: { promptKey: 'grade5Fractions.equal.prompt.reducePick', promptParams: { n: big.n, d: big.d, k }, math: fmtFrac(big), visual: { kind: 'none' }, explainKey },
  });
});

/* ---------------------------------------------------------------- D: expansion and reduction together */

export type MixKind = 'chain' | 'whichOp' | 'equalOrNot' | 'oddOne';

export interface MixSpec {
  kind: MixKind;
  base: Frac;
  /** chain: expand by `m`, then reduce by `q` (q divides m). whichOp: the operation that took `base` to `result`. */
  m: number;
  q: number;
  result: Frac;
  op: 'x' | 'd';
  factor: number;
  /** equalOrNot: the second fraction and whether it is equal. */
  other: Frac;
  equal: boolean;
}

export function generateMix(difficulty: G5Difficulty, random: RandomSource): MixSpec {
  const kinds: MixKind[] = difficulty === 'basic' ? ['chain', 'whichOp', 'whichOp'] : difficulty === 'intermediate' ? ['chain', 'whichOp', 'equalOrNot'] : ['chain', 'equalOrNot', 'oddOne', 'whichOp'];
  const kind = pick(random, kinds);
  const dMax = difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 8 : 12;
  const base = drawBase(random, 2, dMax);
  // chain: m = q * t, so expanding by m and reducing by q equals expanding by t
  const t = randomInt(random, 2, difficulty === 'basic' ? 3 : 5);
  const q = pick(random, difficulty === 'basic' ? [2, 3] : [2, 3, 4, 5]);
  const m = q * t;
  let result = frac(base.n * t, base.d * t);
  let op: 'x' | 'd' = 'x';
  let factor = t;
  if (kind === 'whichOp') {
    const reduceIt = difficulty !== 'basic' && random() < 0.5;
    if (reduceIt) {
      const k = randomInt(random, 2, 6);
      const big = frac(base.n * k, base.d * k);
      return { kind, base: big, m, q, result: base, op: 'd', factor: k, other: base, equal: true };
    }
    result = frac(base.n * t, base.d * t);
    op = 'x';
    factor = t;
  }
  let other = result;
  let equal = true;
  if (kind === 'equalOrNot') {
    if (random() < 0.5) {
      other = frac(base.n + t, base.d + t);
      equal = false;
    } else {
      other = frac(base.n * t, base.d * t);
    }
  }
  return { kind, base, m, q, result, op, factor, other, equal };
}

export function assertSoundMix(spec: MixSpec): void {
  if (spec.m % spec.q !== 0) throw new Error('mix: q must divide m');
  if (spec.kind === 'whichOp' && !sameValue(spec.base, spec.result)) throw new Error('mix: values differ');
  if (spec.kind === 'equalOrNot' && sameValue(spec.base, spec.other) !== spec.equal) throw new Error('mix: wrong equality flag');
}

export const mixBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMix(difficulty, random);
  assertSoundMix(spec);
  const { base } = spec;
  const id = `g5mx-${index}`;
  if (spec.kind === 'chain') {
    const t = spec.m / spec.q;
    const answer = frac(base.n * t, base.d * t);
    if (difficulty === 'basic') {
      const wrong = wrongFractions(answer, [frac(base.n * spec.m, base.d * spec.m), frac(base.n * spec.m - spec.q, base.d * spec.m - spec.q), frac(base.n * spec.q, base.d * spec.q), frac(base.n + t, base.d + t)], random);
      return textChoiceQuestion({
        id,
        prompt: `chain ${fmtFrac(base)} ${spec.m} ${spec.q}`,
        answer: fmtFrac(answer),
        wrong: wrong.map(fmtFrac),
        random,
        payload: { promptKey: 'grade5Fractions.equal.prompt.chain', promptParams: { m: spec.m, q: spec.q }, math: fmtFrac(base), visual: { kind: 'none' }, explainKey: 'grade5Fractions.equal.explain.chain' },
      });
    }
    return entryQuestion({
      id,
      prompt: `chain ${fmtFrac(base)} ${spec.m} ${spec.q}`,
      answerText: fmtFrac(answer),
      value: answer,
      payload: { promptKey: 'grade5Fractions.equal.prompt.chain', promptParams: { m: spec.m, q: spec.q }, math: fmtFrac(base), visual: { kind: 'none' }, explainKey: 'grade5Fractions.equal.explain.chain' },
    });
  }
  if (spec.kind === 'whichOp') {
    const answer = `${spec.op}${spec.factor}`;
    const wrongOps = new Set<string>();
    const other = spec.op === 'x' ? 'd' : 'x';
    for (const candidate of [`${other}${spec.factor}`, `${spec.op}${spec.factor + 1}`, `${spec.op}${Math.max(2, spec.factor - 1)}`, `${other}${spec.factor + 1}`, `${spec.op}${spec.factor + 2}`]) {
      if (candidate !== answer) wrongOps.add(candidate);
    }
    return makeQuestion({
      id,
      prompt: `whichOp ${fmtFrac(base)} ${fmtFrac(spec.result)}`,
      answer,
      options: shuffledOptions(answer, [...wrongOps].slice(0, 3), random),
      payload: { promptKey: 'grade5Fractions.equal.prompt.whichOp', math: `${fmtFrac(base)} = ${fmtFrac(spec.result)}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'op', explainKey: 'grade5Fractions.equal.explain.whichOp' },
    });
  }
  if (spec.kind === 'equalOrNot') {
    return makeQuestion({
      id,
      prompt: `equalOrNot ${fmtFrac(base)} ${fmtFrac(spec.other)}`,
      answer: spec.equal ? 'yes' : 'no',
      options: ['yes', 'no'],
      payload: { promptKey: 'grade5Fractions.equal.prompt.equalOrNot', math: `${fmtFrac(base)} ? ${fmtFrac(spec.other)}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'yesno', explainKey: 'grade5Fractions.equal.explain.equalOrNot' },
    });
  }
  // oddOne: three fractions equal to base, one that only looks like it
  const trio = shuffle(range(2, 9).filter((k) => base.d * k <= 99), random)
    .slice(0, 3)
    .map((k) => frac(base.n * k, base.d * k));
  const k2 = pick(random, [2, 3, 4]);
  const odd = frac(base.n * k2 + 1, base.d * k2);
  const all = shuffledOptions(fmtFrac(odd), trio.map(fmtFrac), random);
  return makeQuestion({
    id,
    prompt: `oddOne ${all.join(' ')}`,
    answer: fmtFrac(odd),
    options: all,
    payload: { promptKey: 'grade5Fractions.equal.prompt.oddOne', visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade5Fractions.equal.explain.oddOne' },
  });
});

export const EQUAL_SKILLS = { picture: 'g5EqualPicture', expand: 'g5Expand', reduce: 'g5Reduce', mix: 'g5ExpandReduce' } as const;

export const equalActivities = [
  createG5Activity(EQUAL_SKILLS.picture, `grade5Fractions.equal.skills.${EQUAL_SKILLS.picture}`, equalPictureBuilder),
  createG5Activity(EQUAL_SKILLS.expand, `grade5Fractions.equal.skills.${EQUAL_SKILLS.expand}`, expandBuilder),
  createG5Activity(EQUAL_SKILLS.reduce, `grade5Fractions.equal.skills.${EQUAL_SKILLS.reduce}`, reduceBuilder),
  createG5Activity(EQUAL_SKILLS.mix, `grade5Fractions.equal.skills.${EQUAL_SKILLS.mix}`, mixBuilder),
];
