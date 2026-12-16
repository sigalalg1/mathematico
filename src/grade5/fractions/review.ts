import { addFrac, fmtFrac, fmtMixed, fmtValue, frac, fromMixed, reduce, sameValue, subFrac, toMixed, type Frac } from './frac';
import { drawBase } from './equal';
import { builderFor, createG5Activity, entryQuestion, makeQuestion, numericQuestion, pick, randomInt, textChoiceQuestion, wrongFractions, type G5Builder, type RandomSource } from './common';
import type { G5Difficulty } from './types';

/**
 * Review of the fractions of book 13 part A that the later chapters rely on and that the Grade 4 fractions unit does
 * not practise: mixed numbers and improper fractions, adding and subtracting with equal denominators, a fraction of
 * a quantity, and a fraction as a division. Scope taken from the contents page of book 13 only: needs verification.
 */

/* ---------------------------------------------------------------- mixed numbers and improper fractions */

export type MixedNumbersKind = 'toMixed' | 'toImproper' | 'between';

export interface MixedNumbersSpec {
  kind: MixedNumbersKind;
  improper: Frac;
}

export function generateMixedNumbers(difficulty: G5Difficulty, random: RandomSource): MixedNumbersSpec {
  const kind = pick(random, difficulty === 'basic' ? (['toMixed', 'toImproper'] as const) : (['toMixed', 'toImproper', 'between'] as const));
  const dMax = difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 9 : 12;
  const wholeMax = difficulty === 'basic' ? 3 : difficulty === 'intermediate' ? 6 : 9;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const d = randomInt(random, 2, dMax);
    const w = randomInt(random, 1, wholeMax);
    const n = randomInt(random, 1, d - 1);
    return { kind, improper: frac(w * d + n, d) };
  }
  return { kind, improper: frac(7, 4) };
}

export function assertSoundMixedNumbers(spec: MixedNumbersSpec): void {
  if (spec.improper.n <= spec.improper.d || spec.improper.n % spec.improper.d === 0) throw new Error('mixedNumbers: an improper fraction that is not a whole number');
}

export const mixedNumbersBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateMixedNumbers(difficulty, random);
  assertSoundMixedNumbers(spec);
  const { improper } = spec;
  const mixed = toMixed(improper);
  const id = `g5mi-${index}`;
  if (spec.kind === 'toMixed') {
    return entryQuestion({ id, prompt: `toMixed ${fmtFrac(improper)}`, answerText: fmtMixed(mixed), value: improper, grading: 'mixedForm', payload: { promptKey: 'grade5Fractions.review.prompt.toMixed', math: fmtFrac(improper), visual: { kind: 'none' }, explainKey: 'grade5Fractions.review.explain.toMixed' } });
  }
  if (spec.kind === 'toImproper') {
    return numericQuestion({
      id,
      prompt: `toImproper ${fmtMixed(mixed)}`,
      answer: improper.n,
      wrong: [mixed.w + mixed.n, mixed.w * mixed.n + mixed.d, improper.n - mixed.d, improper.n + mixed.d],
      range: { min: 2, max: 200 },
      typed: difficulty !== 'basic',
      random,
      payload: { promptKey: 'grade5Fractions.review.prompt.toImproper', math: `${fmtMixed(mixed)} = ?/${mixed.d}`, visual: { kind: 'none' }, explainKey: 'grade5Fractions.review.explain.toImproper' },
    });
  }
  const answer = `${mixed.w}`;
  const wrongs = [...new Set([mixed.w + 1, mixed.w - 1, Math.round(improper.n / 2), mixed.w + 2, mixed.w + 3].filter((value) => value >= 1 && value !== mixed.w))];
  return makeQuestion({
    id,
    prompt: `between ${fmtFrac(improper)}`,
    answer,
    options: [answer, ...wrongs.slice(0, 3).map(String)].sort((x, y) => Number(x) - Number(y)),
    payload: { promptKey: 'grade5Fractions.review.prompt.between', math: fmtFrac(improper), visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: 'grade5Fractions.review.explain.between' },
  });
});

/* ---------------------------------------------------------------- equal denominators */

export interface SameDenominatorSpec {
  op: '+' | '−';
  a: { w: number; n: number; d: number };
  b: { w: number; n: number; d: number };
  result: Frac;
}

export function generateSameDenominator(difficulty: G5Difficulty, random: RandomSource): SameDenominatorSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const d = randomInt(random, 3, difficulty === 'basic' ? 8 : difficulty === 'intermediate' ? 12 : 20);
    const op = random() < 0.5 ? '+' : '−';
    const mixed = difficulty === 'hard' || (difficulty === 'intermediate' && random() < 0.4);
    const a = { w: mixed ? randomInt(random, 1, 5) : 0, n: randomInt(random, 1, d - 1), d };
    const b = { w: mixed && random() < 0.6 ? randomInt(random, 1, 3) : 0, n: randomInt(random, 1, d - 1), d };
    const x = fromMixed(a);
    const y = fromMixed(b);
    const result = op === '+' ? addFrac(x, y) : subFrac(x, y);
    if (result.n <= 0) continue;
    if (difficulty === 'basic' && op === '+' && result.n >= result.d) continue;
    return { op, a, b, result };
  }
  return { op: '+', a: { w: 0, n: 1, d: 5 }, b: { w: 0, n: 2, d: 5 }, result: frac(3, 5) };
}

export function assertSoundSameDenominator(spec: SameDenominatorSpec): void {
  const x = fromMixed(spec.a);
  const y = fromMixed(spec.b);
  const expected = spec.op === '+' ? addFrac(x, y) : subFrac(x, y);
  if (!sameValue(expected, spec.result) || spec.result.n <= 0) throw new Error('sameDenominator: wrong result');
  if (spec.a.d !== spec.b.d) throw new Error('sameDenominator: equal denominators');
}

const partText = (m: { w: number; n: number; d: number }): string => (m.w === 0 ? fmtFrac({ n: m.n, d: m.d }) : fmtMixed(m));

export const sameDenominatorBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateSameDenominator(difficulty, random);
  assertSoundSameDenominator(spec);
  const math = `${partText(spec.a)} ${spec.op} ${partText(spec.b)} = ?`;
  const answer = reduce(spec.result);
  const payload = { promptKey: spec.op === '+' ? 'grade5Fractions.review.prompt.sameAdd' : 'grade5Fractions.review.prompt.sameSub', math, visual: { kind: 'none' as const }, explainKey: 'grade5Fractions.review.explain.same' };
  const id = `g5sd-${index}`;
  if (difficulty === 'basic') {
    const x = fromMixed(spec.a);
    const y = fromMixed(spec.b);
    const sign = spec.op === '+' ? 1 : -1;
    const slips = [frac(x.n + sign * y.n, x.d + y.d), frac(x.n + sign * y.n, x.d * y.d), frac(x.n * y.n, x.d)].filter((slip) => slip.n > 0 && !sameValue(slip, answer));
    return textChoiceQuestion({ id, prompt: math, answer: fmtFrac(answer), wrong: wrongFractions(answer, slips, random).map(fmtFrac), random, payload });
  }
  return entryQuestion({ id, prompt: math, answerText: fmtValue(answer), value: answer, payload });
});

/* ---------------------------------------------------------------- a fraction of a quantity */

export interface OfQuantitySpec {
  kind: 'of' | 'whole';
  fraction: Frac;
  total: number;
  part: number;
}

export function generateOfQuantity(difficulty: G5Difficulty, random: RandomSource): OfQuantitySpec {
  const kind = pick(random, difficulty === 'basic' ? (['of'] as const) : (['of', 'whole'] as const));
  const dMax = difficulty === 'basic' ? 5 : difficulty === 'intermediate' ? 8 : 12;
  const cap = difficulty === 'basic' ? 40 : difficulty === 'intermediate' ? 90 : 240;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const fraction = drawBase(random, 2, dMax, false, difficulty === 'basic');
    const unit = randomInt(random, 2, Math.max(2, Math.floor(cap / fraction.d)));
    const total = unit * fraction.d;
    return { kind, fraction, total, part: unit * fraction.n };
  }
  return { kind, fraction: frac(1, 2), total: 20, part: 10 };
}

export function assertSoundOfQuantity(spec: OfQuantitySpec): void {
  if ((spec.total * spec.fraction.n) / spec.fraction.d !== spec.part) throw new Error('ofQuantity: part does not match');
  if (!Number.isInteger(spec.part) || spec.part < 1) throw new Error('ofQuantity: whole number of items');
}

export const ofQuantityBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateOfQuantity(difficulty, random);
  assertSoundOfQuantity(spec);
  const { fraction, total, part } = spec;
  const unit = total / fraction.d;
  if (spec.kind === 'of') {
    return numericQuestion({
      id: `g5oq-${index}`,
      prompt: `of ${fmtFrac(fraction)} ${total}`,
      answer: part,
      wrong: [unit, total - part, part + fraction.d, unit * (fraction.n + 1)],
      range: { min: 1, max: 400 },
      typed: difficulty !== 'basic',
      random,
      payload: { promptKey: 'grade5Fractions.review.prompt.of', promptParams: { total, a: fmtFrac(fraction) }, visual: { kind: 'none' }, explainKey: 'grade5Fractions.review.explain.of' },
    });
  }
  return numericQuestion({
    id: `g5oq-${index}`,
    prompt: `whole ${fmtFrac(fraction)} ${part}`,
    answer: total,
    wrong: [part * fraction.d, part + fraction.d, part * fraction.n, total - unit],
    range: { min: 2, max: 500 },
    typed: true,
    random,
    payload: { promptKey: 'grade5Fractions.review.prompt.whole', promptParams: { part, a: fmtFrac(fraction) }, visual: { kind: 'none' }, explainKey: 'grade5Fractions.review.explain.whole' },
  });
});

/* ---------------------------------------------------------------- a fraction as a division */

export interface QuotientSpec {
  kind: 'share' | 'division';
  k: number;
  m: number;
}

export function generateQuotient(difficulty: G5Difficulty, random: RandomSource): QuotientSpec {
  const kind = pick(random, difficulty === 'basic' ? (['share'] as const) : (['share', 'division'] as const));
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const m = randomInt(random, 2, difficulty === 'basic' ? 6 : difficulty === 'intermediate' ? 8 : 12);
    const k = randomInt(random, 1, difficulty === 'basic' ? m - 1 : difficulty === 'intermediate' ? 2 * m : 4 * m);
    if (k % m === 0) continue;
    return { kind, k, m };
  }
  return { kind: 'share', k: 3, m: 4 };
}

export function assertSoundQuotient(spec: QuotientSpec): void {
  if (spec.k % spec.m === 0) throw new Error('quotient: the result is a fraction, not a whole number');
}

export const quotientBuilder: G5Builder = builderFor((difficulty, random, index) => {
  const spec = generateQuotient(difficulty, random);
  assertSoundQuotient(spec);
  const value = frac(spec.k, spec.m);
  const id = `g5qt-${index}`;
  if (spec.kind === 'share') {
    return entryQuestion({
      id,
      prompt: `share ${spec.k} ${spec.m}`,
      answerText: fmtValue(reduce(value)),
      value,
      payload: { promptKey: 'grade5Fractions.review.prompt.share', promptParams: { k: spec.k, m: spec.m }, visual: { kind: 'none' }, explainKey: 'grade5Fractions.review.explain.share' },
    });
  }
  const answer = fmtFrac(value);
  const wrong = [fmtFrac(frac(spec.m, spec.k)), fmtFrac(frac(spec.k, spec.m + 1)), fmtFrac(frac(spec.k + 1, spec.m))].filter((text) => text !== answer && !sameValue(parseFrac(text), value));
  return textChoiceQuestion({
    id,
    prompt: `division ${spec.k} ${spec.m}`,
    answer,
    wrong,
    random,
    payload: { promptKey: 'grade5Fractions.review.prompt.division', math: `${spec.k} ÷ ${spec.m} = ?`, visual: { kind: 'none' }, explainKey: 'grade5Fractions.review.explain.division' },
  });
});

function parseFrac(text: string): Frac {
  const [n, d] = text.split('/').map(Number);
  return { n, d };
}

export const REVIEW_SKILLS = { mixed: 'g5MixedNumbers', same: 'g5SameDenominator', ofQuantity: 'g5FractionOfQuantity', quotient: 'g5FractionQuotient' } as const;

export const reviewActivities = [
  createG5Activity(REVIEW_SKILLS.mixed, `grade5Fractions.review.skills.${REVIEW_SKILLS.mixed}`, mixedNumbersBuilder),
  createG5Activity(REVIEW_SKILLS.same, `grade5Fractions.review.skills.${REVIEW_SKILLS.same}`, sameDenominatorBuilder),
  createG5Activity(REVIEW_SKILLS.ofQuantity, `grade5Fractions.review.skills.${REVIEW_SKILLS.ofQuantity}`, ofQuantityBuilder),
  createG5Activity(REVIEW_SKILLS.quotient, `grade5Fractions.review.skills.${REVIEW_SKILLS.quotient}`, quotientBuilder),
];
