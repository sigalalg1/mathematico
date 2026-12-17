import { fmtFrac, fmtMixed, frac, fromMixed, gcd, type Frac } from '../../grade5/fractions/frac';
import { builderFor, createG6Activity, fractionChoice, fractionEntry, numericQuestion, pick, randomInt, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6FractionTimesWhole`: a fraction times a whole number. `n × 1/b` as n jumps of one b-th, `a/b × n`, a mixed
 * number times a whole number, cancelling before multiplying, and short stories. The numbers come from the generators;
 * every question has one exact answer, graded by value.
 */

const NS = 'grade6Fractions.timesWhole';

const timesWhole = (f: Frac, n: number): Frac => ({ n: f.n * n, d: f.d });

/* ---------------------------------------------------------------- n jumps of one b-th */

export interface UnitSpec {
  n: number;
  b: number;
}

export function generateUnit(difficulty: G6Difficulty, random: RandomSource): UnitSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 3, 8);
      const n = randomInt(random, 2, b - 1);
      if (gcd(n, b) === 1) return { n, b };
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 2, 10);
      const n = randomInt(random, 2, 12);
      if (n % b !== 0 && n !== b + 1) return { n, b };
    } else {
      const b = randomInt(random, 4, 12);
      const n = randomInt(random, 4, 20);
      if (n % b !== 0 && gcd(n, b) > 1) return { n, b };
    }
  }
  return { n: 3, b: 5 };
}

export function assertSoundUnit(spec: UnitSpec): void {
  if (spec.n < 2 || spec.b < 2 || !Number.isInteger(spec.n) || !Number.isInteger(spec.b)) throw new Error('unit: n and b are whole numbers of at least 2');
  if (spec.n % spec.b === 0) throw new Error('unit: the product is a whole number');
}

export const unitBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateUnit(difficulty, random);
  assertSoundUnit(spec);
  const { n, b } = spec;
  const value = frac(n, b);
  const id = `g6wu-${index}`;
  const math = `${n} × 1/${b} = ?`;
  if (difficulty === 'basic') {
    return fractionChoice({
      id,
      prompt: `unit ${n} ${b}`,
      answer: value,
      slips: [frac(1, n * b), frac(1, b + n), frac(n + 1, b), frac(n, b + 1), frac(b, n)],
      form: 'simplest',
      random,
      payload: { promptKey: `${NS}.prompt.unit`, math, visual: { kind: 'bar', parts: b, shaded: n, split: 1 }, explainKey: `${NS}.explain.unit` },
    });
  }
  return fractionEntry({
    id,
    prompt: `unit ${n} ${b}`,
    value,
    simplest: difficulty === 'hard',
    payload: { promptKey: difficulty === 'hard' ? `${NS}.prompt.unitSimplest` : `${NS}.prompt.unit`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.unit` },
  });
});

/* ---------------------------------------------------------------- a/b x n */

export interface ComputeSpec {
  a: number;
  b: number;
  n: number;
}

export function generateCompute(difficulty: G6Difficulty, random: RandomSource): ComputeSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 3, 6);
      const a = randomInt(random, 2, b - 1);
      const n = randomInt(random, 2, 6);
      if (gcd(a, b) === 1 && (a * n) % b !== 0) return { a, b, n };
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 10);
      const a = randomInt(random, 2, b - 1);
      const n = randomInt(random, 2, 12);
      if (gcd(a, b) === 1) return { a, b, n };
    } else {
      const b = randomInt(random, 5, 12);
      const a = randomInt(random, 2, b - 1);
      const n = randomInt(random, 6, 25);
      if (gcd(a, b) === 1 && (a * n) % b !== 0) return { a, b, n };
    }
  }
  return { a: 3, b: 4, n: 5 };
}

export function assertSoundCompute(spec: ComputeSpec): void {
  if (spec.a < 2 || spec.a >= spec.b || spec.n < 2) throw new Error('compute: a proper fraction with a numerator of at least 2, times a whole number of at least 2');
}

export const computeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompute(difficulty, random);
  assertSoundCompute(spec);
  const { a, b, n } = spec;
  const value = timesWhole(frac(a, b), n);
  const id = `g6wc-${index}`;
  const math = `${fmtFrac(frac(a, b))} × ${n} = ?`;
  if (difficulty === 'basic') {
    return fractionChoice({
      id,
      prompt: `compute ${a} ${b} ${n}`,
      answer: value,
      slips: [frac(a, b * n), frac(a * n, b * n), frac(a + n, b), frac(a * n, b + n)],
      form: 'simplest',
      random,
      payload: { promptKey: `${NS}.prompt.compute`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
    });
  }
  return fractionEntry({
    id,
    prompt: `compute ${a} ${b} ${n}`,
    value,
    simplest: difficulty === 'hard',
    payload: { promptKey: difficulty === 'hard' ? `${NS}.prompt.computeSimplest` : `${NS}.prompt.compute`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
  });
});

/* ---------------------------------------------------------------- a mixed number times a whole number */

export interface MixedSpec {
  w: number;
  a: number;
  b: number;
  n: number;
}

export function generateMixed(difficulty: G6Difficulty, random: RandomSource): MixedSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 2, 4);
      const spec = { w: randomInt(random, 1, 3), a: randomInt(random, 1, b - 1), b, n: randomInt(random, 2, 5) };
      if ((spec.a * spec.n) % b !== 0) return spec;
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 8);
      const spec = { w: randomInt(random, 1, 5), a: randomInt(random, 1, b - 1), b, n: randomInt(random, 3, 9) };
      if ((spec.a * spec.n) % b !== 0) return spec;
    } else {
      const b = randomInt(random, 4, 12);
      const spec = { w: randomInt(random, 2, 9), a: randomInt(random, 1, b - 1), b, n: randomInt(random, 4, 15) };
      if ((spec.a * spec.n) % b !== 0) return spec;
    }
  }
  return { w: 2, a: 1, b: 3, n: 4 };
}

export function assertSoundMixed(spec: MixedSpec): void {
  if (spec.w < 1 || spec.a < 1 || spec.a >= spec.b || spec.n < 2) throw new Error('mixed: a mixed number with a proper fraction part, times a whole number of at least 2');
}

export const mixedBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMixed(difficulty, random);
  assertSoundMixed(spec);
  const mixed = { w: spec.w, n: spec.a, d: spec.b };
  const value = timesWhole(fromMixed(mixed), spec.n);
  const text = fmtMixed(mixed);
  return fractionEntry({
    id: `g6wm-${index}`,
    prompt: `mixed ${text} ${spec.n}`,
    value,
    simplest: difficulty === 'hard',
    payload: { promptKey: difficulty === 'hard' ? `${NS}.prompt.mixedSimplest` : `${NS}.prompt.mixed`, math: `${text} × ${spec.n} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.mixed` },
  });
});

/* ---------------------------------------------------------------- cancel first, and the missing factor */

export interface CancelSpec {
  kind: 'cancel' | 'missing';
  a: number;
  b: number;
  n: number;
}

export function generateCancel(difficulty: G6Difficulty, random: RandomSource): CancelSpec {
  const wantsMissing = difficulty !== 'basic' && random() < (difficulty === 'hard' ? 0.5 : 0.35);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (wantsMissing) {
      const b = randomInt(random, 3, difficulty === 'hard' ? 12 : 9);
      const a = randomInt(random, 2, b - 1);
      const step = b / gcd(a, b);
      const n = step * randomInt(random, 1, Math.max(1, Math.floor((difficulty === 'hard' ? 48 : 30) / step)));
      if (n >= 3 && gcd(a, b) < b) return { kind: 'missing', a, b, n };
    } else {
      const g = randomInt(random, 2, difficulty === 'basic' ? 3 : difficulty === 'intermediate' ? 5 : 6);
      const bPart = randomInt(random, 2, difficulty === 'basic' ? 4 : difficulty === 'intermediate' ? 5 : 6);
      const b = g * bPart;
      const a = randomInt(random, 1, b - 1);
      const n = g * randomInt(random, difficulty === 'hard' ? 2 : 1, difficulty === 'basic' ? 3 : difficulty === 'intermediate' ? 4 : 7);
      if (n >= 2 && gcd(n, b) > 1) return { kind: 'cancel', a, b, n };
    }
  }
  return { kind: 'cancel', a: 3, b: 8, n: 12 };
}

export function assertSoundCancel(spec: CancelSpec): void {
  if (spec.a < 1 || spec.a >= spec.b || spec.n < 2) throw new Error('cancel: a proper fraction times a whole number of at least 2');
  if (spec.kind === 'cancel' && gcd(spec.n, spec.b) === 1) throw new Error('cancel: the whole number must share a factor with the denominator');
  if (spec.kind === 'missing' && (spec.a * spec.n) % spec.b !== 0) throw new Error('missing: the product must be a whole number');
}

export const cancelBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCancel(difficulty, random);
  assertSoundCancel(spec);
  const { a, b, n } = spec;
  const id = `g6wx-${index}`;
  if (spec.kind === 'missing') {
    const product = (a * n) / b;
    return numericQuestion({
      id,
      prompt: `missing ${a} ${b} ${product}`,
      answer: n,
      wrong: [product, b, product * b, n + b / gcd(a, b)],
      range: { min: 2, max: 9999 },
      typed: true,
      random,
      payload: { promptKey: `${NS}.prompt.missing`, math: `${fmtFrac(frac(a, b))} × ? = ${product}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.missing` },
    });
  }
  return fractionEntry({
    id,
    prompt: `cancel ${a} ${b} ${n}`,
    value: timesWhole(frac(a, b), n),
    simplest: true,
    payload: { promptKey: `${NS}.prompt.cancel`, math: `${n} × ${fmtFrac(frac(a, b))} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.cancel` },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_THINGS = ['flour', 'paint', 'ribbon'] as const;
export type StoryThing = (typeof STORY_THINGS)[number];

export interface StorySpec {
  thing: StoryThing;
  w: number;
  a: number;
  b: number;
  n: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const thing = pick(random, STORY_THINGS);
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 2, 6);
      const spec = { thing, w: 0, a: randomInt(random, 1, b - 1), b, n: randomInt(random, 2, 6) };
      if ((spec.a * spec.n) % spec.b !== 0) return spec;
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 10);
      const spec = { thing, w: 0, a: randomInt(random, 2, b - 1), b, n: randomInt(random, 3, 12) };
      if ((spec.a * spec.n) % spec.b !== 0) return spec;
    } else {
      const b = randomInt(random, 2, 8);
      const spec = { thing, w: randomInt(random, 1, 4), a: randomInt(random, 1, b - 1), b, n: randomInt(random, 3, 12) };
      if ((spec.a * spec.n) % spec.b !== 0) return spec;
    }
  }
  return { thing, w: 0, a: 1, b: 2, n: 3 };
}

export function assertSoundStory(spec: StorySpec): void {
  if (spec.a < 1 || spec.a >= spec.b || spec.n < 2 || spec.w < 0) throw new Error('story: a proper fraction (with a whole part in front or not) times a whole number of at least 2');
  if ((spec.a * spec.n) % spec.b === 0) throw new Error('story: the total must not be a whole number');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { thing, w, a, b, n } = spec;
  const per = fmtMixed({ w, n: a, d: b });
  const value = timesWhole(fromMixed({ w, n: a, d: b }), n);
  const id = `g6ws-${index}`;
  const payload = { promptKey: `${NS}.prompt.story.${thing}`, promptParams: { f: per, n }, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.story` };
  if (difficulty === 'basic') {
    return fractionChoice({ id, prompt: `story ${thing} ${per} ${n}`, answer: value, slips: [frac(a, b * n), frac(a + n, b), frac(a * n, b + n), frac(a * n, b * n)], form: 'simplest', random, payload });
  }
  return fractionEntry({ id, prompt: `story ${thing} ${per} ${n}`, value, simplest: difficulty === 'hard', payload });
});

/* ---------------------------------------------------------------- activities */

export const TIMES_WHOLE_SKILLS = {
  unit: 'g6FwUnit',
  compute: 'g6FwCompute',
  mixed: 'g6FwMixed',
  cancel: 'g6FwCancel',
  story: 'g6FwStory',
} as const;

export const timesWholeActivities = [
  createG6Activity(TIMES_WHOLE_SKILLS.unit, `${NS}.skills.${TIMES_WHOLE_SKILLS.unit}`, unitBuilder),
  createG6Activity(TIMES_WHOLE_SKILLS.compute, `${NS}.skills.${TIMES_WHOLE_SKILLS.compute}`, computeBuilder),
  createG6Activity(TIMES_WHOLE_SKILLS.mixed, `${NS}.skills.${TIMES_WHOLE_SKILLS.mixed}`, mixedBuilder),
  createG6Activity(TIMES_WHOLE_SKILLS.cancel, `${NS}.skills.${TIMES_WHOLE_SKILLS.cancel}`, cancelBuilder),
  createG6Activity(TIMES_WHOLE_SKILLS.story, `${NS}.skills.${TIMES_WHOLE_SKILLS.story}`, storyBuilder),
];
