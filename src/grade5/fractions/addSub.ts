import { addFrac, compare, fmtFrac, fmtMixed, fmtValue, frac, fromMixed, reduce, sameValue, subFrac, type Frac } from './frac';
import { drawBase } from './equal';
import { drawDenominators } from './compare';
import { builderFor, createG5Activity, entryQuestion, textChoiceQuestion, wrongFractions, randomInt, pick, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Book 14 chapter F: adding and subtracting fractions and mixed numbers whose denominators differ. The method the
 * book teaches: expand both to a common denominator, then add or subtract the numerators. Results are graded by
 * value, so any equal fraction is accepted (the book does not ask for lowest terms in this chapter).
 */

/* ---------------------------------------------------------------- fractions */

export interface AddSubSpec {
  op: '+' | '−';
  a: Frac;
  b: Frac;
  result: Frac;
}

export function generateAddSub(difficulty: G5Difficulty, random: RandomSource): AddSubSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const [d1, d2] = drawDenominators(difficulty, random);
    let a = drawBase(random, d1, d1);
    let b = drawBase(random, d2, d2);
    const op = random() < 0.5 ? '+' : '−';
    if (op === '−') {
      const order = compare(a, b);
      if (order === 0) continue;
      if (order < 0) [a, b] = [b, a];
    }
    const result = op === '+' ? addFrac(a, b) : subFrac(a, b);
    const above = result.n > result.d;
    if (difficulty === 'basic' && result.n >= result.d) continue;
    if (difficulty === 'intermediate' && above && random() < 0.6) continue;
    return { op, a, b, result };
  }
  return { op: '+', a: frac(1, 2), b: frac(1, 4), result: frac(6, 8) };
}

export function assertSoundAddSub(spec: AddSubSpec, difficulty: G5Difficulty): void {
  const expected = spec.op === '+' ? spec.a.n * spec.b.d + spec.b.n * spec.a.d : spec.a.n * spec.b.d - spec.b.n * spec.a.d;
  if (spec.result.n * spec.a.d * spec.b.d !== expected * spec.result.d) throw new Error('addSub: wrong result');
  if (spec.result.n <= 0) throw new Error('addSub: the result must be positive');
  if (spec.a.d === spec.b.d) throw new Error('addSub: denominators must differ');
  if (difficulty === 'basic' && spec.result.n >= spec.result.d) throw new Error('addSub: basic stays within one whole');
}

export const addSubBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateAddSub(difficulty, random);
  assertSoundAddSub(spec, difficulty);
  const { a, b, op, result } = spec;
  const answer = reduce(result);
  const math = `${fmtFrac(a)} ${op} ${fmtFrac(b)} = ?`;
  const payload = {
    promptKey: op === '+' ? 'grade5Fractions.addSub.prompt.add' : 'grade5Fractions.addSub.prompt.sub',
    math,
    explainKey: 'grade5Fractions.addSub.explain.commonDenominator',
  };
  const id = `g5as-${index}`;
  if (difficulty === 'basic') {
    const sign = op === '+' ? 1 : -1;
    const slips = [frac(a.n + sign * b.n, a.d + b.d), frac(a.n + sign * b.n, Math.max(a.d, b.d)), frac(a.n + sign * b.n, a.d * b.d), frac(result.n + 1, result.d)].filter((slip) => slip.n > 0 && !sameValue(slip, answer));
    const wrong = wrongFractions(answer, slips, random);
    return textChoiceQuestion({
      id,
      prompt: `${math}`,
      answer: fmtFrac(answer),
      wrong: wrong.map(fmtFrac),
      random,
      payload: { ...payload, visual: op === '+' && a.d <= 12 && b.d <= 12 ? { kind: 'jugPair', a: { parts: a.d, level: a.n }, b: { parts: b.d, level: b.n } } : { kind: 'none' } },
    });
  }
  return entryQuestion({ id, prompt: math, answerText: fmtValue(answer), value: answer, payload: { ...payload, visual: { kind: 'none' } } });
});

/* ---------------------------------------------------------------- the missing fraction */

export interface GapSpec {
  kind: 'addend' | 'toOne' | 'minuend';
  known: Frac;
  /** The total (addend), 1 (toOne) or the result (minuend: `start - ? = known`). */
  total: Frac;
  missing: Frac;
}

export function generateGap(difficulty: G5Difficulty, random: RandomSource): GapSpec {
  const kind = pick(random, difficulty === 'basic' ? (['addend', 'toOne'] as const) : (['addend', 'toOne', 'minuend'] as const));
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const [d1, d2] = drawDenominators(difficulty, random);
    const known = drawBase(random, d1, d1);
    if (kind === 'toOne') {
      const missing = frac(known.d - known.n, known.d);
      return { kind, known, total: frac(1, 1), missing };
    }
    const missing = drawBase(random, d2, d2);
    const sum = addFrac(known, missing);
    if (sum.n > sum.d && (difficulty !== 'hard' || sum.n > 2 * sum.d)) continue;
    if (kind === 'addend') return { kind, known, total: sum, missing };
    // minuend: start - missing = known, with start the sum (so "sum - ? = known")
    return { kind, known, total: sum, missing };
  }
  return { kind, known: frac(1, 4), total: frac(3, 4), missing: frac(2, 4) };
}

export function assertSoundGap(spec: GapSpec): void {
  const total = addFrac(spec.known, spec.missing);
  if (!sameValue(total, spec.total)) throw new Error('gap: the parts do not make the total');
  if (spec.missing.n <= 0) throw new Error('gap: positive missing fraction');
}

export const gapBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateGap(difficulty, random);
  assertSoundGap(spec);
  const { known, total, missing } = spec;
  const math =
    spec.kind === 'toOne' ? `${fmtFrac(known)} + ? = 1` : spec.kind === 'addend' ? `${fmtFrac(known)} + ? = ${fmtFrac(total)}` : `${fmtFrac(total)} − ? = ${fmtFrac(known)}`;
  const payload = { promptKey: 'grade5Fractions.addSub.prompt.gap', math, visual: { kind: 'none' as const }, explainKey: 'grade5Fractions.addSub.explain.gap' };
  const id = `g5gp-${index}`;
  const answer = reduce(missing);
  if (difficulty === 'basic') {
    const slips = [frac(Math.abs(total.n - known.n), Math.abs(total.d - known.d) || 1), frac(total.n - known.n, total.d), frac(known.n, known.d + 1)].filter((slip) => slip.n > 0 && slip.d > 1);
    return textChoiceQuestion({ id, prompt: math, answer: fmtFrac(answer), wrong: wrongFractions(answer, slips, random).map(fmtFrac), random, payload });
  }
  return entryQuestion({ id, prompt: math, answerText: fmtValue(answer), value: answer, payload });
});

/* ---------------------------------------------------------------- mixed numbers */

export interface MixedSpec {
  op: '+' | '−';
  a: { w: number; n: number; d: number };
  /** The second operand: a fraction (w = 0) or, on the hard level, a mixed number. */
  b: { w: number; n: number; d: number };
  result: Frac;
  /** A carry (sum of the fraction parts reaches one whole) or a borrow (the top fraction is the smaller one). */
  regroup: boolean;
}

export function generateMixed(difficulty: G5Difficulty, random: RandomSource): MixedSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const [d1, d2] = difficulty === 'basic' ? drawDenominators('basic', random) : drawDenominators(difficulty === 'hard' ? 'hard' : 'intermediate', random);
    const fa = drawBase(random, d1, d1);
    const fb = drawBase(random, d2, d2);
    const op = random() < 0.5 ? '+' : '−';
    const a = { w: randomInt(random, 1, 4), n: fa.n, d: fa.d };
    const b = { w: difficulty === 'hard' && random() < 0.5 ? randomInt(random, 1, 3) : 0, n: fb.n, d: fb.d };
    const fracPartA = frac(a.n, a.d);
    const fracPartB = frac(b.n, b.d);
    const regroup = op === '+' ? compare(addFrac(fracPartA, fracPartB), frac(1, 1)) >= 0 : compare(fracPartA, fracPartB) < 0;
    if (difficulty === 'basic' && regroup) continue;
    if (difficulty !== 'basic' && !regroup && random() < 0.85) continue;
    const total = op === '+' ? addFrac(fromMixed(a), fromMixed(b)) : subFrac(fromMixed(a), fromMixed(b));
    if (total.n <= 0) continue;
    if (op === '−' && b.w >= a.w) continue;
    return { op, a, b, result: total, regroup };
  }
  return { op: '+', a: { w: 1, n: 1, d: 2 }, b: { w: 0, n: 1, d: 4 }, result: frac(7, 4), regroup: false };
}

export function assertSoundMixed(spec: MixedSpec): void {
  const left = fromMixed(spec.a);
  const right = fromMixed(spec.b);
  const expected = spec.op === '+' ? addFrac(left, right) : subFrac(left, right);
  if (!sameValue(expected, spec.result)) throw new Error('mixed: wrong result');
  if (spec.result.n <= 0) throw new Error('mixed: positive result');
  if (spec.a.n >= spec.a.d || spec.b.n >= spec.b.d) throw new Error('mixed: proper fraction parts');
}

const mixedText = (m: { w: number; n: number; d: number }): string => (m.w === 0 ? fmtFrac({ n: m.n, d: m.d }) : fmtMixed(m));

export const mixedBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMixed(difficulty, random);
  assertSoundMixed(spec);
  const math = `${mixedText(spec.a)} ${spec.op} ${mixedText(spec.b)} = ?`;
  const answer = reduce(spec.result);
  return entryQuestion({
    id: `g5mn-${index}`,
    prompt: math,
    answerText: fmtValue(answer),
    value: answer,
    payload: {
      promptKey: spec.op === '+' ? 'grade5Fractions.addSub.prompt.mixedAdd' : 'grade5Fractions.addSub.prompt.mixedSub',
      math,
      visual: { kind: 'none' },
      explainKey: spec.regroup ? (spec.op === '+' ? 'grade5Fractions.addSub.explain.mixedCarry' : 'grade5Fractions.addSub.explain.mixedBorrow') : 'grade5Fractions.addSub.explain.mixedWhole',
    },
  });
});

export const ADDSUB_SKILLS = { addSub: 'g5AddSubFractions', gap: 'g5FractionGap', mixed: 'g5MixedAddSub' } as const;

export const addSubActivities = [
  createG5Activity(ADDSUB_SKILLS.addSub, `grade5Fractions.addSub.skills.${ADDSUB_SKILLS.addSub}`, addSubBuilder),
  createG5Activity(ADDSUB_SKILLS.gap, `grade5Fractions.addSub.skills.${ADDSUB_SKILLS.gap}`, gapBuilder),
  createG5Activity(ADDSUB_SKILLS.mixed, `grade5Fractions.addSub.skills.${ADDSUB_SKILLS.mixed}`, mixedBuilder),
];
