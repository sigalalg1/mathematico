import { fmtFrac, fmtMixed, frac, fromMixed, gcd, reduce, type Frac } from '../../grade5/fractions/frac';
import { builderFor, createG6Activity, divFrac, fractionChoice, fractionEntry, mulFrac, NS as ROOT, numericQuestion, pick, randomInt, showSimplest, type G6Builder, type G6Difficulty, type RandomSource } from './common';
import { properFraction } from './timesFraction';

/**
 * Topic `grade6FractionDivFraction`: dividing by a fraction. How many times a fraction fits into another, the rule (turn the
 * divisor over and multiply), the missing factor, mixed numbers, and short stories. Every question has one exact answer.
 */

const NS = `${ROOT}.div`;

const isWhole = (f: Frac): boolean => f.n % f.d === 0;
const mixedOf = (w: number, f: Frac): Frac => fromMixed({ w, n: f.n, d: f.d });
const mixedText = (w: number, f: Frac): string => fmtMixed({ w, n: f.n, d: f.d });

/* ---------------------------------------------------------------- how many times does it fit */

export interface HowManySpec {
  /** The amount being measured and the size of one measure, as values. */
  total: Frac;
  part: Frac;
  /** How many times the part fits: a whole number at the first two levels, any value at the hard one. */
  times: Frac;
}

export function generateHowMany(difficulty: G6Difficulty, random: RandomSource): HowManySpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (difficulty === 'basic') {
      const d = randomInt(random, 3, 8);
      const m = randomInt(random, 2, d - 1);
      return { total: frac(m, d), part: frac(1, d), times: frac(m, 1) };
    }
    if (difficulty === 'intermediate') {
      const part = properFraction(random, 2, 8);
      const k = randomInt(random, 2, 9);
      const total = reduce(mulFrac(part, frac(k, 1)));
      if (total.d <= 20 && total.n / total.d <= 6) return { total, part, times: frac(k, 1) };
    } else {
      const total = properFraction(random, 3, 9);
      const part = properFraction(random, 3, 9);
      const times = reduce(divFrac(total, part));
      if (!isWhole(times) && times.n > times.d && times.n < 40 && times.d <= 12 && total.d !== part.d) return { total, part, times };
    }
  }
  return { total: frac(3, 4), part: frac(1, 4), times: frac(3, 1) };
}

export function assertSoundHowMany(spec: HowManySpec, difficulty?: G6Difficulty): void {
  const q = reduce(divFrac(spec.total, spec.part));
  if (q.n !== reduce(spec.times).n || q.d !== reduce(spec.times).d) throw new Error('howMany: the answer is the total divided by the part');
  if (difficulty !== 'hard' && !isWhole(q)) throw new Error('howMany: a whole number of times at the first two levels');
  if (difficulty === 'hard' && isWhole(q)) throw new Error('howMany: a part of a measure is left at the hard level');
  if (difficulty === 'hard' ? q.n <= q.d : q.n < 2) throw new Error('howMany: at least two times (more than one at the hard level)');
}

export const howManyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateHowMany(difficulty, random);
  assertSoundHowMany(spec, difficulty);
  const { total, part, times } = spec;
  const id = `g6dh-${index}`;
  const totalText = showSimplest(total);
  const partText = fmtFrac(part);
  const params = { total: totalText, part: partText };
  const math = `${totalText} ÷ ${partText} = ?`;
  if (difficulty === 'basic') {
    return numericQuestion({
      id,
      prompt: `howmany ${totalText} ${partText}`,
      answer: times.n,
      wrong: [times.n + 1, times.n - 1, part.d, times.n * part.d, total.n + part.d],
      range: { min: 1, max: 99 },
      random,
      payload: { promptKey: `${NS}.prompt.howMany`, promptParams: params, math, visual: { kind: 'jug', parts: total.d, level: total.n }, explainKey: `${NS}.explain.howMany` },
    });
  }
  if (difficulty === 'intermediate') {
    return numericQuestion({
      id,
      prompt: `howmany ${totalText} ${partText}`,
      answer: times.n,
      wrong: [times.n + 1, times.n - 1, total.n * part.d, total.n + part.d],
      range: { min: 1, max: 9999 },
      typed: true,
      random,
      payload: { promptKey: `${NS}.prompt.howMany`, promptParams: params, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.howMany` },
    });
  }
  return fractionEntry({
    id,
    prompt: `howmany ${totalText} ${partText}`,
    value: times,
    simplest: true,
    payload: { promptKey: `${NS}.prompt.howManyPart`, promptParams: params, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.howMany` },
  });
});

/* ---------------------------------------------------------------- a/b ÷ c/d */

export interface ComputeSpec {
  x: Frac;
  y: Frac;
}

export function generateCompute(difficulty: G6Difficulty, random: RandomSource): ComputeSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (difficulty === 'basic') return { x: properFraction(random, 2, 6), y: frac(1, randomInt(random, 2, 6)) };
    if (difficulty === 'intermediate') {
      const x = properFraction(random, 3, 9);
      const y = properFraction(random, 3, 9);
      if (x.n !== y.n || x.d !== y.d) return { x, y };
    } else {
      const x = properFraction(random, 4, 12);
      const y = properFraction(random, 4, 12);
      if (gcd(x.n, y.n) > 1 || gcd(x.d, y.d) > 1) return { x, y };
    }
  }
  return { x: frac(3, 8), y: frac(9, 10) };
}

export function assertSoundCompute(spec: ComputeSpec, difficulty?: G6Difficulty): void {
  const { x, y } = spec;
  if (x.n < 1 || x.n >= x.d || y.n < 1 || y.n >= y.d || gcd(x.n, x.d) !== 1 || gcd(y.n, y.d) !== 1) throw new Error('compute: two proper fractions in lowest terms');
  if (difficulty === 'basic' && y.n !== 1) throw new Error('compute: the basic divisor is a unit fraction');
  if (difficulty === 'hard' && gcd(x.n, y.n) === 1 && gcd(x.d, y.d) === 1) throw new Error('compute: the hard level can cancel');
}

export const computeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompute(difficulty, random);
  assertSoundCompute(spec, difficulty);
  const { x, y } = spec;
  const value = divFrac(x, y);
  const id = `g6dc-${index}`;
  const math = `${fmtFrac(x)} ÷ ${fmtFrac(y)} = ?`;
  if (difficulty === 'basic') {
    return fractionChoice({
      id,
      prompt: `compute ${fmtFrac(x)} ${fmtFrac(y)}`,
      answer: value,
      slips: [frac(x.n, x.d * y.d), frac(x.n * y.d, x.d), frac(x.n + 1, x.d * y.d), mulFrac(x, y)],
      form: 'simplest',
      random,
      payload: { promptKey: `${NS}.prompt.compute`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
    });
  }
  return fractionEntry({
    id,
    prompt: `compute ${fmtFrac(x)} ${fmtFrac(y)}`,
    value,
    simplest: difficulty === 'hard',
    payload: { promptKey: difficulty === 'hard' ? `${NS}.prompt.computeSimplest` : `${NS}.prompt.compute`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
  });
});

/* ---------------------------------------------------------------- the missing factor */

export interface FactorsSpec {
  /** The known factor, the product, and the missing factor (a whole number at the basic level). */
  y: Frac;
  missing: Frac;
  product: Frac;
  /** A whole part in front of the missing factor's fraction at the hard level (0 for none). */
  w: number;
}

export function generateFactors(difficulty: G6Difficulty, random: RandomSource): FactorsSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const y = properFraction(random, 2, difficulty === 'basic' ? 6 : 9);
    if (difficulty === 'basic') {
      const k = randomInt(random, 2, 8);
      const product = reduce(mulFrac(y, frac(k, 1)));
      return { y, missing: frac(k, 1), product, w: 0 };
    }
    if (difficulty === 'intermediate') {
      const missing = properFraction(random, 2, 9);
      const product = reduce(mulFrac(y, missing));
      if (product.d <= 60) return { y, missing, product, w: 0 };
    } else {
      const f = properFraction(random, 2, 8);
      const w = randomInt(random, 1, 3);
      const missing = mixedOf(w, f);
      const product = reduce(mulFrac(y, missing));
      if (product.d <= 60 && product.n < 99) return { y, missing, product, w };
    }
  }
  return { y: frac(2, 3), missing: frac(3, 4), product: frac(1, 2), w: 0 };
}

export function assertSoundFactors(spec: FactorsSpec, difficulty?: G6Difficulty): void {
  const check = reduce(mulFrac(spec.y, spec.missing));
  if (check.n !== spec.product.n || check.d !== spec.product.d) throw new Error('factors: the product is the two factors multiplied');
  if (difficulty === 'basic' && spec.missing.d !== 1) throw new Error('factors: a whole number at the basic level');
  if (difficulty === 'hard' && spec.w < 1) throw new Error('factors: a mixed number at the hard level');
}

export const factorsBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateFactors(difficulty, random);
  assertSoundFactors(spec, difficulty);
  const { y, missing, product } = spec;
  const id = `g6dx-${index}`;
  const math = `${fmtFrac(y)} × ? = ${showSimplest(product)}`;
  const payload = { promptKey: `${NS}.prompt.factors`, math, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.factors` };
  if (difficulty === 'basic') {
    return numericQuestion({ id, prompt: `factors ${math}`, answer: missing.n, wrong: [missing.n + 1, missing.n - 1, product.n, y.d, missing.n * y.d], range: { min: 2, max: 9999 }, random, payload });
  }
  return fractionEntry({ id, prompt: `factors ${math}`, value: missing, simplest: difficulty === 'hard', payload });
});

/* ---------------------------------------------------------------- mixed numbers */

export interface MixedSpec {
  w: number;
  f: Frac;
  /** The divisor: a proper fraction (v = 0) or a mixed number. */
  v: number;
  g: Frac;
}

export function generateMixed(difficulty: G6Difficulty, random: RandomSource): MixedSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') return { w: randomInt(random, 1, 3), f: properFraction(random, 2, 4), v: 0, g: frac(1, randomInt(random, 2, 4)) };
    if (difficulty === 'intermediate') return { w: randomInt(random, 1, 4), f: properFraction(random, 2, 8), v: 0, g: properFraction(random, 2, 8) };
    const spec = { w: randomInt(random, 1, 4), f: properFraction(random, 2, 8), v: randomInt(random, 1, 2), g: properFraction(random, 2, 8) };
    if (reduce(divFrac(mixedOf(spec.w, spec.f), mixedOf(spec.v, spec.g))).d <= 60) return spec;
  }
  return { w: 1, f: frac(1, 2), v: 0, g: frac(1, 3) };
}

export function assertSoundMixed(spec: MixedSpec): void {
  if (spec.w < 1 || spec.f.n >= spec.f.d || spec.g.n >= spec.g.d || spec.v < 0) throw new Error('mixed: a mixed number divided by a proper fraction or a mixed number');
}

export const mixedBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMixed(difficulty, random);
  assertSoundMixed(spec);
  const first = mixedText(spec.w, spec.f);
  const second = spec.v > 0 ? mixedText(spec.v, spec.g) : fmtFrac(spec.g);
  const divisor = spec.v > 0 ? mixedOf(spec.v, spec.g) : spec.g;
  const value = divFrac(mixedOf(spec.w, spec.f), divisor);
  const id = `g6dm-${index}`;
  const math = `${first} ÷ ${second} = ?`;
  if (difficulty === 'basic') {
    const x = mixedOf(spec.w, spec.f);
    return fractionChoice({
      id,
      prompt: `mixed ${first} ${second}`,
      answer: value,
      slips: [frac(x.n, x.d * spec.g.d), frac(spec.w * spec.g.d + spec.f.n * spec.g.d, spec.f.d), mulFrac(x, frac(1, spec.g.d + 1)), frac(spec.w * spec.g.d, 1)],
      form: 'simplest',
      random,
      payload: { promptKey: `${NS}.prompt.mixed`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.mixed` },
    });
  }
  return fractionEntry({
    id,
    prompt: `mixed ${first} ${second}`,
    value,
    simplest: difficulty === 'hard',
    payload: { promptKey: difficulty === 'hard' ? `${NS}.prompt.mixedSimplest` : `${NS}.prompt.mixed`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.mixed` },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_SCENES = ['bottles', 'pieces', 'bags'] as const;
export type StoryScene = (typeof STORY_SCENES)[number];

export interface StorySpec {
  scene: StoryScene;
  /** The size of one portion (a whole part in front, or 0) and how many portions fit. */
  w: number;
  g: Frac;
  k: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const scene = pick(random, STORY_SCENES);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') return { scene, w: 0, g: frac(1, randomInt(random, 2, 6)), k: randomInt(random, 3, 9) };
    if (difficulty === 'intermediate') return { scene, w: 0, g: properFraction(random, 3, 8), k: randomInt(random, 3, 9) };
    const spec = { scene, w: randomInt(random, 1, 2), g: properFraction(random, 2, 6), k: randomInt(random, 3, 10) };
    if (reduce(mulFrac(mixedOf(spec.w, spec.g), frac(spec.k, 1))).d <= 12) return spec;
  }
  return { scene, w: 0, g: frac(1, 4), k: 6 };
}

export function assertSoundStory(spec: StorySpec): void {
  if (spec.g.n < 1 || spec.g.n >= spec.g.d || spec.k < 2 || spec.w < 0) throw new Error('story: a portion (proper fraction, with a whole part in front or not) that fits a whole number of times');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { scene, w, g, k } = spec;
  const portion = mixedOf(w, g);
  const total = reduce(mulFrac(portion, frac(k, 1)));
  const totalText = showSimplest(total);
  const portionText = w > 0 ? mixedText(w, g) : fmtFrac(g);
  const id = `g6ds-${index}`;
  const payload = { promptKey: `${NS}.prompt.story.${scene}`, promptParams: { total: totalText, part: portionText }, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.story` };
  return numericQuestion({
    id,
    prompt: `story ${scene} ${totalText} ${portionText}`,
    answer: k,
    wrong: [k + 1, k - 1, k * g.d, total.n, k + g.d],
    range: { min: 2, max: 9999 },
    typed: difficulty !== 'basic',
    random,
    payload,
  });
});

/* ---------------------------------------------------------------- activities */

export const DIV_SKILLS = {
  howMany: 'g6FdHowMany',
  compute: 'g6FdCompute',
  factors: 'g6FdFactors',
  mixed: 'g6FdMixed',
  story: 'g6FdStory',
} as const;

export const divFractionActivities = [
  createG6Activity(DIV_SKILLS.howMany, `${NS}.skills.${DIV_SKILLS.howMany}`, howManyBuilder),
  createG6Activity(DIV_SKILLS.compute, `${NS}.skills.${DIV_SKILLS.compute}`, computeBuilder),
  createG6Activity(DIV_SKILLS.factors, `${NS}.skills.${DIV_SKILLS.factors}`, factorsBuilder),
  createG6Activity(DIV_SKILLS.mixed, `${NS}.skills.${DIV_SKILLS.mixed}`, mixedBuilder),
  createG6Activity(DIV_SKILLS.story, `${NS}.skills.${DIV_SKILLS.story}`, storyBuilder),
];
