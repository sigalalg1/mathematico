import { fmtFrac, frac, gcd, lcm } from '../../grade5/fractions/frac';
import {
  builderFor,
  createG6Activity,
  expr,
  expressionChoice,
  numericQuestion,
  pick,
  randomInt,
  type G6Builder,
  type G6Difficulty,
  type RandomSource,
} from './common';

/**
 * Topic `grade6FractionOfQuantity`: a fraction of a given quantity. The whole is divided into equal parts (the picture),
 * one part is found by dividing, and the parts taken by multiplying. Every question has one whole-number answer.
 */

const NS = 'grade6Foq.ofQuantity';

/** A quantity that splits into `b` equal parts, between `lo` and `hi`. */
function multipleOf(random: RandomSource, b: number, lo: number, hi: number): number {
  const first = Math.ceil(lo / b);
  const last = Math.floor(hi / b);
  return b * randomInt(random, first, Math.max(first, last));
}

/* ---------------------------------------------------------------- picture */

export interface PartSpec {
  a: number;
  b: number;
  total: number;
}

export function generatePart(difficulty: G6Difficulty, random: RandomSource): PartSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 2, 6);
      const a = randomInt(random, 1, b - 1);
      if (gcd(a, b) === 1) return { a, b, total: multipleOf(random, b, 8, 40) };
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 10);
      const a = randomInt(random, 2, b - 1);
      if (gcd(a, b) === 1) return { a, b, total: multipleOf(random, b, 30, 120) };
    } else {
      const b = randomInt(random, 6, 12);
      const a = randomInt(random, 2, b - 1);
      if (gcd(a, b) === 1) return { a, b, total: multipleOf(random, b, 120, 360) };
    }
  }
  return { a: 3, b: 4, total: 24 };
}

export function assertSoundPart(spec: PartSpec): void {
  if (spec.a < 1 || spec.a >= spec.b || spec.b < 2) throw new Error('part: a proper fraction');
  if (spec.total % spec.b !== 0 || spec.total < 2 * spec.b) throw new Error('part: the quantity splits into equal parts, with at least two in each');
}

export const partOf = (spec: PartSpec): number => (spec.total / spec.b) * spec.a;

export const pictureBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generatePart(difficulty, random);
  assertSoundPart(spec);
  const { a, b, total } = spec;
  const one = total / b;
  return numericQuestion({
    id: `g6qp-${index}`,
    prompt: `picture ${a} ${b} ${total}`,
    answer: partOf(spec),
    wrong: [one, one * (b - a), total - one, one * (a + 1), one * (a - 1), a * b],
    range: { min: 1, max: 999 },
    typed: difficulty !== 'basic',
    random,
    payload: { promptKey: `${NS}.prompt.picture`, promptParams: { n: total }, visual: { kind: 'bar', parts: b, shaded: a, split: 1 }, explainKey: `${NS}.explain.picture` },
  });
});

/* ---------------------------------------------------------------- compute */

export interface ComputeSpec {
  a: number;
  b: number;
  total: number;
}

export function generateCompute(difficulty: G6Difficulty, random: RandomSource): ComputeSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 2, 6);
      const a = randomInt(random, 1, b - 1);
      if (gcd(a, b) === 1) return { a, b, total: multipleOf(random, b, 10, 40) };
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 12);
      const a = randomInt(random, 1, b - 1);
      if (gcd(a, b) === 1) return { a, b, total: multipleOf(random, b, 30, 120) };
    } else {
      const b = randomInt(random, 5, 15);
      const a = randomInt(random, 2, b + 6);
      if (gcd(a, b) === 1 && a !== b + 1) return { a, b, total: multipleOf(random, b, 120, 360) };
    }
  }
  return { a: 5, b: 6, total: 48 };
}

export function assertSoundCompute(spec: ComputeSpec): void {
  if (spec.a < 1 || spec.b < 2 || spec.total % spec.b !== 0) throw new Error('compute: the quantity must split into b equal parts');
  if (gcd(spec.a, spec.b) !== 1) throw new Error('compute: the fraction is in lowest terms');
  if (spec.a * spec.total > 360 * 21) throw new Error('compute: the answer stays small');
}

export const computeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompute(difficulty, random);
  assertSoundCompute(spec);
  const { a, b, total } = spec;
  const one = total / b;
  return numericQuestion({
    id: `g6qk-${index}`,
    prompt: `compute ${a} ${b} ${total}`,
    answer: one * a,
    wrong: [one, a * total, one * (b - a), total + a, one * (a + 1), total - one * a],
    range: { min: 1, max: 9999 },
    typed: difficulty !== 'basic',
    random,
    payload: { promptKey: `${NS}.prompt.compute`, math: `${fmtFrac(frac(a, b))} × ${total} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
  });
});

/* ---------------------------------------------------------------- which calculation */

export interface MatchSpec {
  a: number;
  b: number;
  total: number;
  /** Which way the right calculation is written: divide first, or multiply first. */
  divideFirst: boolean;
}

export function generateMatch(difficulty: G6Difficulty, random: RandomSource): MatchSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const b = randomInt(random, 3, difficulty === 'basic' ? 6 : difficulty === 'intermediate' ? 9 : 12);
    const a = randomInt(random, 2, b - 1);
    if (gcd(a, b) === 1) {
      const total = multipleOf(random, b, 12, difficulty === 'basic' ? 40 : difficulty === 'intermediate' ? 120 : 360);
      return { a, b, total, divideFirst: difficulty === 'basic' ? true : random() < 0.5 };
    }
  }
  return { a: 3, b: 4, total: 24, divideFirst: true };
}

export function assertSoundMatch(spec: MatchSpec): void {
  if (spec.a < 2 || spec.a >= spec.b || spec.total % spec.b !== 0) throw new Error('match: a proper fraction with a numerator of at least 2, of a quantity that splits');
}

export const matchBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMatch(difficulty, random);
  assertSoundMatch(spec);
  const { a, b, total } = spec;
  const correct = spec.divideFirst ? expr(total, [['÷', b], ['×', a]]) : expr(total, [['×', a], ['÷', b]]);
  const pool = [
    expr(total, [['÷', a], ['×', b]]),
    expr(total, [['×', a], ['×', b]]),
    expr(total, [['÷', b], ['÷', a]]),
    expr(total, [['×', b], ['÷', a]]),
    expr(total, [['÷', b]]),
    expr(total, [['×', a]]),
  ];
  return expressionChoice({
    id: `g6qm-${index}`,
    prompt: `match ${a} ${b} ${total} ${spec.divideFirst}`,
    correct,
    pool,
    random,
    payload: { promptKey: `${NS}.prompt.match`, promptParams: { f: fmtFrac(frac(a, b)), n: total }, visual: { kind: 'none' }, explainKey: `${NS}.explain.match` },
  });
});

/* ---------------------------------------------------------------- what is left */

export interface LeftSpec {
  /** Fractions taken from the same quantity (one or two), each as numerator over its own denominator. */
  taken: { a: number; b: number }[];
  total: number;
}

/** The quantity that is left: the whole minus every part taken. */
export function leftOf(spec: LeftSpec): number {
  return spec.taken.reduce((rest, part) => rest - (spec.total / part.b) * part.a, spec.total);
}

export function generateLeft(difficulty: G6Difficulty, random: RandomSource): LeftSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 3, 6);
      const a = randomInt(random, 1, b - 1);
      if (gcd(a, b) === 1) return { taken: [{ a, b }], total: multipleOf(random, b, 12, 40) };
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 5, 10);
      const a1 = randomInt(random, 1, b - 2);
      const a2 = randomInt(random, 1, b - 1 - a1);
      if (a1 !== a2 && gcd(a1, b) === 1 && gcd(a2, b) === 1) return { taken: [{ a: a1, b }, { a: a2, b }], total: multipleOf(random, b, 30, 120) };
    } else {
      const b1 = randomInt(random, 3, 6);
      const b2 = randomInt(random, 4, 9);
      const a1 = randomInt(random, 1, b1 - 1);
      const a2 = randomInt(random, 1, b2 - 1);
      const sum = a1 * b2 + a2 * b1;
      if (b1 !== b2 && gcd(a1, b1) === 1 && gcd(a2, b2) === 1 && sum < b1 * b2) {
        const l = lcm(b1, b2);
        return { taken: [{ a: a1, b: b1 }, { a: a2, b: b2 }], total: multipleOf(random, l, 60, 360) };
      }
    }
  }
  return { taken: [{ a: 1, b: 4 }, { a: 1, b: 3 }], total: 60 };
}

export function assertSoundLeft(spec: LeftSpec): void {
  if (spec.taken.length < 1 || spec.taken.length > 2) throw new Error('left: one or two fractions are taken');
  for (const part of spec.taken) {
    if (part.a < 1 || part.a >= part.b || spec.total % part.b !== 0) throw new Error('left: each fraction is proper and its parts are whole numbers');
  }
  const taken = spec.taken.reduce((sum, part) => sum + (spec.total / part.b) * part.a, 0);
  if (taken >= spec.total) throw new Error('left: something must be left');
}

export const leftBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateLeft(difficulty, random);
  assertSoundLeft(spec);
  const [first, second] = spec.taken;
  const unit = (part: { a: number; b: number }) => (spec.total / part.b) * part.a;
  const left = leftOf(spec);
  const params = { n: spec.total, f1: fmtFrac(frac(first.a, first.b)), ...(second ? { f2: fmtFrac(frac(second.a, second.b)) } : {}) };
  return numericQuestion({
    id: `g6ql-${index}`,
    prompt: `left ${spec.total} ${spec.taken.map((part) => `${part.a}/${part.b}`).join(' ')}`,
    answer: left,
    wrong: [unit(first), second ? unit(second) : spec.total - unit(first) + 1, second ? unit(first) + unit(second) : spec.total - 1, left + 1, left - 1],
    range: { min: 1, max: 9999 },
    typed: difficulty !== 'basic',
    random,
    payload: { promptKey: `${NS}.prompt.${second ? 'left2' : 'left1'}`, promptParams: params, visual: { kind: 'none' }, explainKey: `${NS}.explain.${second ? 'left2' : 'left1'}` },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_THINGS = ['tank', 'path', 'savings'] as const;
export type StoryThing = (typeof STORY_THINGS)[number];

export interface StorySpec {
  thing: StoryThing;
  kind: 'part' | 'more';
  /** `part`: one fraction. `more`: two fractions of the same quantity, the first smaller. */
  first: { a: number; b: number };
  second?: { a: number; b: number };
  total: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const thing = pick(random, STORY_THINGS);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty !== 'hard') {
      const b = randomInt(random, 3, difficulty === 'basic' ? 6 : 10);
      const a = randomInt(random, 1, b - 1);
      if (gcd(a, b) === 1) return { thing, kind: 'part', first: { a, b }, total: multipleOf(random, b, difficulty === 'basic' ? 10 : 30, difficulty === 'basic' ? 40 : 120) };
    } else {
      const b1 = randomInt(random, 3, 8);
      const b2 = randomInt(random, 3, 8);
      const a1 = randomInt(random, 1, b1 - 1);
      const a2 = randomInt(random, 1, b2 - 1);
      // the second share is the larger one, and together they leave something
      if (b1 !== b2 && gcd(a1, b1) === 1 && gcd(a2, b2) === 1 && a2 * b1 > a1 * b2 && a1 * b2 + a2 * b1 < b1 * b2) {
        return { thing, kind: 'more', first: { a: a1, b: b1 }, second: { a: a2, b: b2 }, total: multipleOf(random, lcm(b1, b2), 60, 360) };
      }
    }
  }
  return { thing, kind: 'part', first: { a: 1, b: 2 }, total: 20 };
}

export function assertSoundStory(spec: StorySpec): void {
  const shares = [spec.first, ...(spec.second ? [spec.second] : [])];
  for (const share of shares) if (share.a < 1 || share.a >= share.b || spec.total % share.b !== 0) throw new Error('story: proper fractions of a quantity that splits');
  if (spec.kind === 'more') {
    if (!spec.second) throw new Error('story: a comparison needs two fractions');
    const x = (spec.total / spec.first.b) * spec.first.a;
    const y = (spec.total / spec.second.b) * spec.second.a;
    if (y <= x) throw new Error('story: the second share is the larger');
    if (x + y >= spec.total) throw new Error('story: the two shares fit in the whole');
  }
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { thing, total, first, second } = spec;
  const share = (part: { a: number; b: number }) => (total / part.b) * part.a;
  const id = `g6qs-${index}`;
  if (spec.kind === 'more' && second) {
    const x = share(first);
    const y = share(second);
    return numericQuestion({
      id,
      prompt: `story more ${thing} ${total} ${first.a}/${first.b} ${second.a}/${second.b}`,
      answer: y - x,
      wrong: [x + y, y, x, total - x - y, y - x + 1, y - x - 1],
      range: { min: 1, max: 9999 },
      typed: true,
      random,
      payload: { promptKey: `${NS}.prompt.storyMore.${thing}`, promptParams: { n: total, f1: fmtFrac(frac(first.a, first.b)), f2: fmtFrac(frac(second.a, second.b)) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.storyMore` },
    });
  }
  const answer = share(first);
  const one = total / first.b;
  return numericQuestion({
    id,
    prompt: `story ${thing} ${total} ${first.a}/${first.b}`,
    answer,
    wrong: [one, total - answer, answer + one, answer * 2, one * (first.a + 1), first.a * total],
    range: { min: 1, max: 9999 },
    typed: difficulty !== 'basic',
    random,
    payload: { promptKey: `${NS}.prompt.story.${thing}`, promptParams: { n: total, f: fmtFrac(frac(first.a, first.b)) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.story` },
  });
});

/* ---------------------------------------------------------------- activities */

export const OF_QUANTITY_SKILLS = {
  picture: 'g6QpPicture',
  compute: 'g6QpCompute',
  match: 'g6QpMatch',
  left: 'g6QpLeft',
  story: 'g6QpStory',
} as const;

export const ofQuantityActivities = [
  createG6Activity(OF_QUANTITY_SKILLS.picture, `${NS}.skills.${OF_QUANTITY_SKILLS.picture}`, pictureBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.compute, `${NS}.skills.${OF_QUANTITY_SKILLS.compute}`, computeBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.match, `${NS}.skills.${OF_QUANTITY_SKILLS.match}`, matchBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.left, `${NS}.skills.${OF_QUANTITY_SKILLS.left}`, leftBuilder),
  createG6Activity(OF_QUANTITY_SKILLS.story, `${NS}.skills.${OF_QUANTITY_SKILLS.story}`, storyBuilder),
];
