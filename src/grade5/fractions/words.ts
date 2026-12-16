import { addFrac, compare, fmtFrac, fmtValue, frac, lcm, reduce, sameValue, subFrac, timesWhole, type Frac } from './frac';
import { drawBase } from './equal';
import { drawDenominators } from './compare';
import { builderFor, createG5Activity, entryQuestion, makeQuestion, numericQuestion, pick, randomInt, textChoiceQuestion, wrongFractions, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Word problems with fractions. Parts of a whole (read, painted, filled), ingredient weights for several batches
 * (repeated addition), and a fraction of a quantity. Every story is a template with the numbers as
 * parameters, so the question, the answer and the hint all come from the same numbers.
 */

/* ---------------------------------------------------------------- parts of a whole */

export type PartsKind = 'total' | 'left' | 'difference' | 'lessThan';
export const PARTS_CONTEXTS = ['book', 'wall', 'tank'] as const;
export type PartsContext = (typeof PARTS_CONTEXTS)[number];

export interface PartsSpec {
  kind: PartsKind;
  context: PartsContext;
  a: Frac;
  b: Frac;
  result: Frac;
}

export function generateParts(difficulty: G5Difficulty, random: RandomSource): PartsSpec {
  const kind = pick(random, difficulty === 'basic' ? (['total', 'left', 'difference'] as const) : (['total', 'left', 'difference', 'lessThan'] as const));
  const context = pick(random, PARTS_CONTEXTS);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const [d1, d2] = drawDenominators(difficulty, random);
    let a = drawBase(random, d1, d1);
    let b = drawBase(random, d2, d2);
    if (kind === 'difference' || kind === 'lessThan') {
      const order = compare(a, b);
      if (order === 0) continue;
      if (order < 0) [a, b] = [b, a];
    }
    if (kind === 'total' || kind === 'left') {
      const sum = addFrac(a, b);
      if (kind === 'left' ? sum.n >= sum.d : sum.n > sum.d) continue;
      if (kind === 'total' && difficulty === 'basic' && sum.n >= sum.d) continue;
      return { kind, context, a, b, result: kind === 'total' ? sum : subFrac(frac(1, 1), sum) };
    }
    if (kind === 'difference') return { kind, context, a, b, result: subFrac(a, b) };
    // lessThan: the first took `a`, the second took `b` less than the first; the question is the second's part
    return { kind, context, a, b, result: subFrac(a, b) };
  }
  return { kind: 'total', context, a: frac(1, 3), b: frac(1, 4), result: frac(7, 12) };
}

export function assertSoundParts(spec: PartsSpec): void {
  const sum = addFrac(spec.a, spec.b);
  const expected = spec.kind === 'total' ? sum : spec.kind === 'left' ? subFrac(frac(1, 1), sum) : subFrac(spec.a, spec.b);
  if (!sameValue(expected, spec.result)) throw new Error('parts: wrong result');
  if (spec.result.n <= 0) throw new Error('parts: positive result');
  if (spec.a.n >= spec.a.d || spec.b.n >= spec.b.d) throw new Error('parts: each part is below one whole');
}

export const partsBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateParts(difficulty, random);
  assertSoundParts(spec);
  const answer = reduce(spec.result);
  const id = `g5wp-${index}`;
  const payload = {
    promptKey: `grade5Fractions.words.parts.${spec.kind}.${spec.context}`,
    promptParams: { a: fmtFrac(spec.a), b: fmtFrac(spec.b) },
    visual: { kind: 'none' as const },
    explainKey: `grade5Fractions.words.explain.${spec.kind === 'left' ? 'left' : 'parts'}`,
  };
  if (difficulty === 'basic') {
    const slips = [frac(spec.a.n + spec.b.n, spec.a.d + spec.b.d), frac(spec.a.n + spec.b.n, spec.a.d), frac(Math.abs(spec.a.n - spec.b.n), Math.abs(spec.a.d - spec.b.d) || spec.a.d)].filter((slip) => slip.n > 0 && !sameValue(slip, answer));
    return textChoiceQuestion({ id, prompt: `${spec.kind} ${fmtFrac(spec.a)} ${fmtFrac(spec.b)}`, answer: fmtFrac(answer), wrong: wrongFractions(answer, slips, random).map(fmtFrac), random, payload });
  }
  return entryQuestion({ id, prompt: `${spec.kind} ${fmtFrac(spec.a)} ${fmtFrac(spec.b)}`, answerText: fmtValue(answer), value: answer, payload });
});

/* ---------------------------------------------------------------- weights in boxes */

export const GOODS = ['rice', 'flour', 'sugar', 'lentils'] as const;
export type Good = (typeof GOODS)[number];

export interface WeightsSpec {
  kind: 'boxes' | 'twoKinds' | 'moreThan';
  fruitA: Good;
  fruitB: Good;
  /** Kilograms one tray (or one batch of a recipe) needs, and how many of each. 'moreThan' is the "is the limit enough?" question. */
  boxA: Frac;
  countA: number;
  boxB: Frac;
  countB: number;
  total: Frac;
  /** moreThan: the whole number of kilograms compared with. */
  limit: number;
}

export function generateWeights(difficulty: G5Difficulty, random: RandomSource): WeightsSpec {
  const kind = pick(random, difficulty === 'basic' ? (['boxes'] as const) : difficulty === 'intermediate' ? (['boxes', 'twoKinds', 'moreThan'] as const) : (['twoKinds', 'moreThan', 'twoKinds'] as const));
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const [d1, d2] = drawDenominators(difficulty === 'basic' ? 'basic' : difficulty === 'intermediate' ? 'intermediate' : 'hard', random);
    const boxA = drawBase(random, d1, d1);
    const boxB = drawBase(random, d2, d2);
    const countA = randomInt(random, 2, difficulty === 'hard' ? 4 : 3);
    const countB = kind === 'boxes' ? 0 : randomInt(random, 1, difficulty === 'hard' ? 3 : 2);
    const fruitA = pick(random, GOODS);
    const fruitB = pick(random, GOODS.filter((good) => good !== fruitA));
    const total = kind === 'boxes' ? timesWhole(boxA, countA) : addFrac(timesWhole(boxA, countA), timesWhole(boxB, countB));
    if (total.n / total.d > 5 || total.n / total.d < 0.5) continue;
    if (difficulty === 'basic' && total.n >= total.d) continue;
    const limit = Math.floor(total.n / total.d) + (random() < 0.5 ? 0 : 1);
    if (kind === 'moreThan' && (limit < 1 || total.n === limit * total.d)) continue;
    return { kind, fruitA, fruitB, boxA, countA, boxB, countB, total, limit };
  }
  return { kind: 'boxes', fruitA: 'rice', fruitB: 'flour', boxA: frac(2, 5), countA: 3, boxB: frac(1, 4), countB: 0, total: frac(6, 5), limit: 1 };
}

export function assertSoundWeights(spec: WeightsSpec): void {
  const expected = addFrac(timesWhole(spec.boxA, spec.countA), spec.kind === 'boxes' ? frac(0, 1) : timesWhole(spec.boxB, spec.countB));
  if (!sameValue(expected, spec.total)) throw new Error('weights: wrong total');
  if (spec.fruitA === spec.fruitB && spec.kind !== 'boxes') throw new Error('weights: two different kinds');
}

export const weightsBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateWeights(difficulty, random);
  assertSoundWeights(spec);
  const answer = reduce(spec.total);
  const id = `g5ww-${index}`;
  const params: Record<string, string | number> = {
    a: fmtFrac(spec.boxA),
    b: fmtFrac(spec.boxB),
    ca: spec.countA,
    cb: spec.countB,
    fa: `i18n:grade5Fractions.words.goods.${spec.fruitA}`,
    fb: `i18n:grade5Fractions.words.goods.${spec.fruitB}`,
    limit: spec.limit,
  };
  if (spec.kind === 'moreThan') {
    const enough = compare(spec.total, frac(spec.limit, 1)) < 0;
    return makeQuestion({
      id,
      prompt: `enough ${fmtFrac(spec.boxA)} ${spec.countA} ${fmtFrac(spec.boxB)} ${spec.countB} ${spec.limit}`,
      answer: enough ? 'yes' : 'no',
      options: ['yes', 'no'],
      payload: { promptKey: 'grade5Fractions.words.weights.enough', promptParams: params, visual: { kind: 'none' }, response: 'choice', optionStyle: 'yesno', explainKey: 'grade5Fractions.words.explain.weights' },
    });
  }
  const payload = { promptKey: spec.kind === 'boxes' ? 'grade5Fractions.words.weights.boxes' : 'grade5Fractions.words.weights.twoKinds', promptParams: params, visual: { kind: 'none' as const }, explainKey: 'grade5Fractions.words.explain.weights' };
  if (difficulty === 'basic') {
    const slips = [frac(spec.boxA.n, spec.boxA.d * spec.countA), frac(spec.boxA.n * spec.countA, spec.boxA.d * spec.countA), frac(spec.boxA.n + spec.countA, spec.boxA.d)];
    const choiceAnswer = answer.n >= answer.d ? null : fmtFrac(answer);
    if (choiceAnswer) return textChoiceQuestion({ id, prompt: `boxes ${fmtFrac(spec.boxA)} ${spec.countA}`, answer: choiceAnswer, wrong: wrongFractions(answer, slips.filter((slip) => !sameValue(slip, answer)), random).map(fmtFrac), random, payload });
  }
  return entryQuestion({ id, prompt: `boxes ${fmtFrac(spec.boxA)} ${spec.countA} ${fmtFrac(spec.boxB)} ${spec.countB}`, answerText: fmtValue(answer), value: answer, payload });
});

/* ---------------------------------------------------------------- a fraction of a quantity */

export const QUANTITY_CONTEXTS = ['book', 'box', 'garden'] as const;
export type QuantityContext = (typeof QUANTITY_CONTEXTS)[number];

export interface QuantitySpec {
  kind: 'part' | 'twoParts' | 'rest';
  context: QuantityContext;
  total: number;
  a: Frac;
  b: Frac;
  answer: number;
}

export function generateQuantity(difficulty: G5Difficulty, random: RandomSource): QuantitySpec {
  const kind = pick(random, difficulty === 'basic' ? (['part'] as const) : difficulty === 'intermediate' ? (['part', 'twoParts'] as const) : (['twoParts', 'rest', 'rest'] as const));
  const context = pick(random, QUANTITY_CONTEXTS);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const [d1, d2] = difficulty === 'basic' ? [pick(random, [2, 3, 4, 5, 6]), 2] : drawDenominators(difficulty, random);
    const a = drawBase(random, d1, d1);
    const b = kind === 'part' ? a : drawBase(random, d2, d2);
    if (kind !== 'part' && addFrac(a, b).n >= addFrac(a, b).d) continue;
    const step = kind === 'part' ? a.d : lcm(a.d, b.d);
    const cap = difficulty === 'basic' ? 60 : difficulty === 'intermediate' ? 120 : 360;
    const multiples = Math.floor(cap / step);
    if (multiples < 2) continue;
    const total = step * randomInt(random, 2, Math.min(multiples, difficulty === 'hard' ? 30 : 12));
    const part = (f: Frac) => (total * f.n) / f.d;
    const answer = kind === 'part' ? part(a) : kind === 'twoParts' ? part(a) + part(b) : total - part(a) - part(b);
    if (answer < 1) continue;
    return { kind, context, total, a, b, answer };
  }
  return { kind: 'part', context, total: 24, a: frac(1, 4), b: frac(1, 4), answer: 6 };
}

export function assertSoundQuantity(spec: QuantitySpec): void {
  const part = (f: Frac) => (spec.total * f.n) / f.d;
  const expected = spec.kind === 'part' ? part(spec.a) : spec.kind === 'twoParts' ? part(spec.a) + part(spec.b) : spec.total - part(spec.a) - part(spec.b);
  if (expected !== spec.answer || !Number.isInteger(expected)) throw new Error('quantity: the answer is not a whole number of items');
  if (spec.answer < 1) throw new Error('quantity: positive answer');
}

export const quantityBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateQuantity(difficulty, random);
  assertSoundQuantity(spec);
  const part = (f: Frac) => (spec.total * f.n) / f.d;
  return numericQuestion({
    id: `g5wq-${index}`,
    prompt: `quantity ${spec.total} ${fmtFrac(spec.a)} ${fmtFrac(spec.b)}`,
    answer: spec.answer,
    wrong: spec.kind === 'part' ? [spec.total - spec.answer, spec.total / spec.a.d, spec.answer + spec.a.d, spec.answer * 2] : [part(spec.a), part(spec.b), spec.total - spec.answer, spec.answer + 10],
    range: { min: 1, max: 400 },
    typed: difficulty !== 'basic',
    random,
    payload: {
      promptKey: `grade5Fractions.words.quantity.${spec.kind}.${spec.context}`,
      promptParams: { total: spec.total, a: fmtFrac(spec.a), b: fmtFrac(spec.b) },
      visual: { kind: 'none' },
      explainKey: 'grade5Fractions.words.explain.quantity',
    },
  });
});

export const WORDS_SKILLS = { parts: 'g5WordsParts', weights: 'g5WordsWeights', quantity: 'g5WordsQuantity' } as const;

export const wordsActivities = [
  createG5Activity(WORDS_SKILLS.parts, `grade5Fractions.words.skills.${WORDS_SKILLS.parts}`, partsBuilder),
  createG5Activity(WORDS_SKILLS.weights, `grade5Fractions.words.skills.${WORDS_SKILLS.weights}`, weightsBuilder),
  createG5Activity(WORDS_SKILLS.quantity, `grade5Fractions.words.skills.${WORDS_SKILLS.quantity}`, quantityBuilder),
];
