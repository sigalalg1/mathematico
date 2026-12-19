import { compare, fmtFrac, fmtMixed, frac, fromMixed, gcd, toMixed, type Frac } from '../../grade5/fractions/frac';
import { builderFor, createG6Activity, fractionChoice, fractionEntry, makeQuestion, mulFrac, NS as ROOT, pick, randomInt, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6FractionTimesFraction`: a fraction times a fraction. A part of a part on a bar, the rule (numerators together,
 * denominators together), mixed numbers, whether the product is smaller or larger than a factor, and short stories. Every
 * question has one exact answer, graded by value.
 */

const NS = `${ROOT}.times`;

/** A proper fraction in lowest terms with a denominator between dMin and dMax. */
export function properFraction(random: RandomSource, dMin: number, dMax: number): Frac {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const d = randomInt(random, dMin, dMax);
    const n = randomInt(random, 1, d - 1);
    if (gcd(n, d) === 1) return frac(n, d);
  }
  return frac(1, dMin);
}

const isProperLowest = (f: Frac): boolean => f.n >= 1 && f.n < f.d && gcd(f.n, f.d) === 1;

/* ---------------------------------------------------------------- a part of a part, on a bar */

export interface AreaSpec {
  a: number;
  b: number;
  c: number;
}

export function generateArea(difficulty: G6Difficulty, random: RandomSource): AreaSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') return { a: 1, b: randomInt(random, 2, 5), c: randomInt(random, 2, 5) };
    if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 6);
      return { a: randomInt(random, 2, b - 1), b, c: randomInt(random, 2, 5) };
    }
    const b = randomInt(random, 4, 8);
    const c = randomInt(random, 2, 5);
    const a = randomInt(random, 2, b - 1);
    if (gcd(a, b * c) > 1) return { a, b, c };
  }
  return { a: 2, b: 6, c: 3 };
}

export function assertSoundArea(spec: AreaSpec): void {
  const { a, b, c } = spec;
  if (a < 1 || a >= b || c < 2 || b * c > 40) throw new Error('area: a proper part a/b, cut into c pieces, with at most 40 cells in the picture');
}

export const areaBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateArea(difficulty, random);
  assertSoundArea(spec);
  const { a, b, c } = spec;
  const value = frac(a, b * c);
  const id = `g6fa-${index}`;
  const payload = { promptKey: `${NS}.prompt.area`, promptParams: { c }, math: `1/${c} × ${fmtFrac(frac(a, b))} = ?`, visual: { kind: 'bar' as const, parts: b, shaded: a, split: c }, explainKey: `${NS}.explain.area` };
  if (difficulty === 'basic') {
    return fractionChoice({ id, prompt: `area ${a} ${b} ${c}`, answer: value, slips: [frac(1, b + c), frac(1, b), frac(1, c), frac(c, b)], form: 'simplest', random, payload });
  }
  return fractionEntry({ id, prompt: `area ${a} ${b} ${c}`, value, simplest: difficulty === 'hard', payload: { ...payload, visual: payload.visual } });
});

/* ---------------------------------------------------------------- a/b x c/d */

export interface ComputeSpec {
  x: Frac;
  y: Frac;
}

export function generateCompute(difficulty: G6Difficulty, random: RandomSource): ComputeSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const [lo, hi] = difficulty === 'basic' ? [2, 5] : difficulty === 'intermediate' ? [3, 9] : [4, 12];
    const x = properFraction(random, lo, hi);
    const y = properFraction(random, lo, hi);
    const product = mulFrac(x, y);
    const simplest = gcd(product.n, product.d) === 1;
    const cancels = gcd(x.n, y.d) > 1 || gcd(y.n, x.d) > 1;
    if (difficulty === 'basic' && simplest) return { x, y };
    if (difficulty === 'intermediate' && x.d !== y.d) return { x, y };
    if (difficulty === 'hard' && cancels) return { x, y };
  }
  return { x: frac(3, 8), y: frac(4, 9) };
}

export function assertSoundCompute(spec: ComputeSpec, difficulty?: G6Difficulty): void {
  if (!isProperLowest(spec.x) || !isProperLowest(spec.y)) throw new Error('compute: two proper fractions in lowest terms');
  const product = mulFrac(spec.x, spec.y);
  if (difficulty === 'basic' && gcd(product.n, product.d) !== 1) throw new Error('compute: the basic product is already in lowest terms');
  if (difficulty === 'hard' && gcd(spec.x.n, spec.y.d) === 1 && gcd(spec.y.n, spec.x.d) === 1) throw new Error('compute: the hard level can cancel before multiplying');
}

export const computeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompute(difficulty, random);
  assertSoundCompute(spec, difficulty);
  const { x, y } = spec;
  const value = mulFrac(x, y);
  const id = `g6fc-${index}`;
  const math = `${fmtFrac(x)} × ${fmtFrac(y)} = ?`;
  if (difficulty === 'basic') {
    return fractionChoice({
      id,
      prompt: `compute ${fmtFrac(x)} ${fmtFrac(y)}`,
      answer: value,
      slips: [frac(x.n + y.n, x.d + y.d), frac(x.n * y.n, x.d + y.d), frac(x.n + y.n, x.d * y.d), frac(x.n * y.d, x.d * y.n)],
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

/* ---------------------------------------------------------------- mixed numbers */

export interface MixedSpec {
  /** A mixed number: whole part and a proper fraction in lowest terms. */
  w: number;
  f: Frac;
  /** The second factor: a proper fraction, or at the hard level another mixed number (v of 1 or more). */
  v: number;
  g: Frac;
}

export function generateMixed(difficulty: G6Difficulty, random: RandomSource): MixedSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const f = properFraction(random, 2, 4);
      const g = properFraction(random, 2, 4);
      return { w: randomInt(random, 1, 2), f, v: 0, g };
    }
    if (difficulty === 'intermediate') {
      return { w: randomInt(random, 1, 4), f: properFraction(random, 2, 8), v: 0, g: properFraction(random, 2, 8) };
    }
    const spec = { w: randomInt(random, 1, 3), f: properFraction(random, 2, 8), v: randomInt(random, 1, 3), g: properFraction(random, 2, 8) };
    if (spec.f.d !== spec.g.d || random() < 0.3) return spec;
  }
  return { w: 1, f: frac(1, 2), v: 1, g: frac(1, 3) };
}

export function assertSoundMixed(spec: MixedSpec): void {
  if (spec.w < 1 || !isProperLowest(spec.f) || !isProperLowest(spec.g) || spec.v < 0) throw new Error('mixed: a mixed number (whole part and a proper fraction) times a proper fraction or a mixed number');
}

const mixedValue = (w: number, f: Frac): Frac => fromMixed({ w, n: f.n, d: f.d });

export const mixedBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMixed(difficulty, random);
  assertSoundMixed(spec);
  const first = fmtMixed({ w: spec.w, n: spec.f.n, d: spec.f.d });
  const second = spec.v > 0 ? fmtMixed({ w: spec.v, n: spec.g.n, d: spec.g.d }) : fmtFrac(spec.g);
  const value = mulFrac(mixedValue(spec.w, spec.f), spec.v > 0 ? mixedValue(spec.v, spec.g) : spec.g);
  const id = `g6fm-${index}`;
  const math = `${first} × ${second} = ?`;
  if (difficulty === 'basic') {
    const x = mixedValue(spec.w, spec.f);
    return fractionChoice({
      id,
      prompt: `mixed ${first} ${second}`,
      answer: value,
      slips: [mulFrac(frac(spec.w, 1), spec.g), frac(spec.f.n * spec.g.n + spec.w * spec.g.d * spec.f.d, spec.f.d * spec.g.d), frac(x.n * spec.g.n, x.d + spec.g.d), frac(spec.w * spec.g.n + spec.f.n * spec.g.n, spec.g.d)],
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

/* ---------------------------------------------------------------- is the product smaller or larger than a factor */

export interface CompareSpec {
  /** The factor kept in the comparison, as a value, and how it is shown. */
  f: Frac;
  fText: string;
  /** The multiplier, as a value, and how it is shown. */
  m: Frac;
  mText: string;
}

/** `<` when the product is smaller than the factor, `=` when equal, `>` when larger. */
export function productSign(spec: CompareSpec): '<' | '=' | '>' {
  const sign = compare(mulFrac(spec.f, spec.m), spec.f);
  return sign < 0 ? '<' : sign === 0 ? '=' : '>';
}

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const d = randomInt(random, 2, difficulty === 'basic' ? 6 : 9);
    const wantsEqual = difficulty !== 'basic' && random() < 0.2;
    const n = wantsEqual ? d : randomInt(random, 1, difficulty === 'basic' ? 2 * d - 1 : 2 * d + d);
    if (difficulty === 'basic' && n === d) continue;
    const f = properFraction(random, 2, difficulty === 'basic' ? 8 : 12);
    const mixedFactor = difficulty === 'hard' && random() < 0.6;
    const fv = mixedFactor ? frac(f.d + f.n, f.d) : f;
    const m = frac(n, d);
    const mText = difficulty === 'hard' && n > d && n % d !== 0 ? fmtMixed(toMixed(m)) : fmtFrac(m);
    if (difficulty === 'hard' && n < d && d - n > 2) continue;
    if (n !== d && gcd(n, d) > 1) continue;
    return { f: fv, fText: mixedFactor ? fmtMixed(toMixed(fv)) : fmtFrac(fv), m, mText };
  }
  return { f: frac(3, 4), fText: '3/4', m: frac(5, 4), mText: '5/4' };
}

export function assertSoundCompare(spec: CompareSpec): void {
  if (spec.f.n < 1 || spec.m.n < 1 || spec.f.d < 2 || spec.m.d < 2) throw new Error('compare: positive fractions');
}

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const answer = productSign(spec);
  return makeQuestion({
    id: `g6fp-${index}`,
    prompt: `${spec.fText} × ${spec.mText}`,
    answer,
    options: ['<', '=', '>'],
    payload: { promptKey: `${NS}.prompt.compare`, math: `${spec.fText} × ${spec.mText} ? ${spec.fText}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'sign', explainKey: `${NS}.explain.compare` },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_SCENES = ['paint', 'juice', 'ribbon'] as const;
export type StoryScene = (typeof STORY_SCENES)[number];

export interface StorySpec {
  scene: StoryScene;
  /** The amount in the container: a whole part (0 for none) and a proper fraction. */
  w: number;
  f: Frac;
  /** The part of it that is used. */
  g: Frac;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const scene = pick(random, STORY_SCENES);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const f = properFraction(random, 2, 5);
      const g = properFraction(random, 2, 5);
      if (gcd(f.n * g.n, f.d * g.d) === 1) return { scene, w: 0, f, g };
    } else if (difficulty === 'intermediate') {
      const f = properFraction(random, 3, 9);
      const g = properFraction(random, 3, 9);
      if (f.d !== g.d) return { scene, w: 0, f, g };
    } else {
      return { scene, w: randomInt(random, 1, 4), f: properFraction(random, 2, 8), g: properFraction(random, 3, 9) };
    }
  }
  return { scene, w: 0, f: frac(2, 3), g: frac(3, 5) };
}

export function assertSoundStory(spec: StorySpec): void {
  if (!isProperLowest(spec.f) || !isProperLowest(spec.g) || spec.w < 0) throw new Error('story: an amount (with a whole part in front or not) and a proper fraction of it');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { scene, w, f, g } = spec;
  const amount = fmtMixed({ w, n: f.n, d: f.d });
  const value = mulFrac(mixedValue(w, f), g);
  const id = `g6fs-${index}`;
  const payload = { promptKey: `${NS}.prompt.story.${scene}`, promptParams: { f: amount, g: fmtFrac(g) }, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.story` };
  if (difficulty === 'basic') {
    return fractionChoice({ id, prompt: `story ${scene} ${amount} ${fmtFrac(g)}`, answer: value, slips: [frac(f.n + g.n, f.d + g.d), frac(f.n * g.n, f.d + g.d), frac(f.n * g.d, f.d * g.n), frac(f.n + g.n, f.d * g.d)], form: 'simplest', random, payload });
  }
  return fractionEntry({ id, prompt: `story ${scene} ${amount} ${fmtFrac(g)}`, value, simplest: difficulty === 'hard', payload });
});

/* ---------------------------------------------------------------- activities */

export const TIMES_SKILLS = {
  area: 'g6FfArea',
  compute: 'g6FfCompute',
  mixed: 'g6FfMixed',
  compare: 'g6FfCompare',
  story: 'g6FfStory',
} as const;

export const timesFractionActivities = [
  createG6Activity(TIMES_SKILLS.area, `${NS}.skills.${TIMES_SKILLS.area}`, areaBuilder),
  createG6Activity(TIMES_SKILLS.compute, `${NS}.skills.${TIMES_SKILLS.compute}`, computeBuilder),
  createG6Activity(TIMES_SKILLS.mixed, `${NS}.skills.${TIMES_SKILLS.mixed}`, mixedBuilder),
  createG6Activity(TIMES_SKILLS.compare, `${NS}.skills.${TIMES_SKILLS.compare}`, compareBuilder),
  createG6Activity(TIMES_SKILLS.story, `${NS}.skills.${TIMES_SKILLS.story}`, storyBuilder),
];
