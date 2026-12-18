import { amountAnswer, builderFor, createG6Activity, gcdOf, makeChoice, NS as ROOT, percentAnswer, pick, randomInt, SCENES, shuffledOptions, UNITS, type G6Builder, type G6Difficulty, type RandomSource, type Scene } from './common';
import { fmtUnits, fractionText, reducedFractionText } from '../../grade5/decimals/dec';

/**
 * Topic `grade6WhatPercent`: which percent one quantity is of another. "a out of b" as a percent (also above 100%), changing
 * between a fraction, a decimal and a percent, deciding which of several numbers is the greatest or the smallest, and short
 * stories. Every percent asked is a whole number, so a typed answer has exactly one value.
 */

const NS = `${ROOT}.whatPercent`;

const swap = (n: number): number => (n >= 10 && n < 100 ? (n % 10) * 10 + Math.floor(n / 10) : n + 1);

/* ---------------------------------------------------------------- a out of b */

export interface PartSpec {
  a: number;
  b: number;
  kind: 'of' | 'compareTo';
}

/** The percent a is of b, when it is a whole number. */
export const percentOf = (a: number, b: number): number | null => ((100 * a) % b === 0 ? (100 * a) / b : null);

const INTERMEDIATE_WHOLES = [4, 8, 12, 16, 30, 40, 60, 80, 120, 150, 200, 250, 300, 400, 500];
const HARD_WHOLES = [10, 20, 25, 40, 50, 80, 200, 250];

export function generatePart(difficulty: G6Difficulty, random: RandomSource): PartSpec {
  if (difficulty === 'basic') {
    const b = pick(random, [10, 20, 25, 50, 100]);
    return { kind: 'of', b, a: randomInt(random, 1, b - 1) };
  }
  if (difficulty === 'intermediate') {
    const b = pick(random, INTERMEDIATE_WHOLES);
    const m = b / gcdOf(b, 100);
    return { kind: 'of', b, a: m * randomInt(random, 1, Math.max(1, Math.floor((b - 1) / m))) };
  }
  const b = pick(random, HARD_WHOLES);
  const m = b / gcdOf(b, 100);
  return { kind: 'compareTo', b, a: m * randomInt(random, Math.floor(b / m) + 1, Math.floor((3 * b) / m)) };
}

export function assertSoundPart(spec: PartSpec): void {
  const answer = percentOf(spec.a, spec.b);
  if (answer === null) throw new Error('part: the percent is not a whole number');
  if (spec.kind === 'of' && spec.a >= spec.b) throw new Error('part: a part is less than the whole');
  if (spec.kind === 'compareTo' && answer <= 100) throw new Error('part: this kind is above 100%');
  if (answer < 1) throw new Error('part: the percent must be at least 1');
}

export const partBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generatePart(difficulty, random);
  assertSoundPart(spec);
  const { a, b } = spec;
  const n = percentOf(a, b)!;
  return percentAnswer({
    id: `g6wpp-${index}`,
    prompt: `part ${a} ${b}`,
    n,
    wrong: [a, 100 - n, swap(n), n * 10, Math.round((b * 100) / a), n + 10, Math.max(1, n - 10)],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.${spec.kind}`, promptParams: { a, b }, visual: { kind: 'none' }, explainKey: `${NS}.explain.part`, explainParams: { a, b, n } },
  });
});

/* ---------------------------------------------------------------- fraction, decimal and percent */

export type ConvertKind = 'fracToPct' | 'pctToFrac' | 'decToPct' | 'pctToDec';

export interface ConvertSpec {
  kind: ConvertKind;
  /** The percent: the answer, or the starting point. */
  p: number;
  /** The fraction n/d shown (fracToPct only); n/d equals p percent. */
  n: number;
  d: number;
  mixed: boolean;
}

const BASIC_DENOMINATORS = [2, 4, 5, 10, 20, 25, 50];
const INTERMEDIATE_DENOMINATORS = [4, 5, 10, 20, 25, 40, 50];
const HARD_DENOMINATORS = [2, 4, 5, 10, 20, 25, 50];

export function generateConvert(difficulty: G6Difficulty, random: RandomSource): ConvertSpec {
  if (difficulty === 'basic') {
    const kind: ConvertKind = pick(random, ['fracToPct', 'fracToPct', 'pctToFrac']);
    const d = pick(random, BASIC_DENOMINATORS);
    const n = kind === 'fracToPct' ? randomInt(random, 1, d - 1) : pick(random, Array.from({ length: d - 1 }, (_, i) => i + 1).filter((k) => gcdOf(k, d) === 1));
    return { kind, n, d, p: (100 * n) / d, mixed: false };
  }
  const kind = pick(random, ['fracToPct', 'pctToFrac', 'decToPct', 'pctToDec'] as const);
  if (difficulty === 'intermediate') {
    if (kind === 'decToPct' || kind === 'pctToDec') return { kind, n: 0, d: 0, p: pick(random, [randomInt(random, 2, 99), randomInt(random, 1, 9) * 10, randomInt(random, 1, 9)]), mixed: false };
    for (let attempt = 0; attempt < 200; attempt += 1) {
      const d = pick(random, INTERMEDIATE_DENOMINATORS);
      const n = randomInt(random, 1, d - 1);
      if ((100 * n) % d === 0) return { kind, n, d, p: (100 * n) / d, mixed: false };
    }
    return { kind, n: 3, d: 20, p: 15, mixed: false };
  }
  // above 100%
  if (kind === 'decToPct' || kind === 'pctToDec') return { kind, n: 0, d: 0, p: pick(random, [randomInt(random, 101, 299), randomInt(random, 101, 199), 150, 250]), mixed: false };
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const d = pick(random, HARD_DENOMINATORS);
    const n = randomInt(random, d + 1, 3 * d);
    if (n % d !== 0) return { kind, n, d, p: (100 * n) / d, mixed: random() < 0.5 };
  }
  return { kind, n: 7, d: 5, p: 140, mixed: false };
}

export function assertSoundConvert(spec: ConvertSpec, difficulty: G6Difficulty): void {
  if (!Number.isInteger(spec.p) || spec.p < 1) throw new Error('convert: the percent must be a whole number');
  if (spec.kind === 'fracToPct' || (spec.kind === 'pctToFrac' && spec.d > 0)) {
    if (spec.d < 2 || (100 * spec.n) / spec.d !== spec.p) throw new Error('convert: n/d does not match the percent');
  }
  if (difficulty === 'hard' && spec.p <= 100) throw new Error('convert: hard goes above 100%');
  if (difficulty !== 'hard' && spec.p >= 100) throw new Error('convert: below 100%');
  if (spec.kind === 'pctToFrac' && spec.p % 100 === 0) throw new Error('convert: a whole number has no fraction form here');
}

/** Four distinct fractions (as texts in their simplest form), the first being the answer. */
export function fractionOptions(p: number): { answer: string; wrong: string[] } {
  const g = gcdOf(p, 100);
  const rn = p / g;
  const rd = 100 / g;
  const answer = reducedFractionText(rn, rd);
  const candidates: [number, number][] = [[p, 10], [p, 1000], [100, p], [rn + 1, rd], [rn, rd + 1], [rd, rn], [Math.max(1, rn - 1), rd], [rn, Math.max(2, rd - 1)]];
  for (let k = 2; k < 12; k += 1) candidates.push([rn + k, rd], [rn, rd + k]);
  const seen = new Set<string>([answer]);
  const wrong: string[] = [];
  for (const [n, d] of candidates) {
    const text = reducedFractionText(n, d);
    if (wrong.length >= 3 || seen.has(text) || !text.includes('/')) continue;
    seen.add(text);
    wrong.push(text);
  }
  return { answer, wrong };
}

export const convertBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateConvert(difficulty, random);
  assertSoundConvert(spec, difficulty);
  const { kind, p, n, d } = spec;
  const id = `g6wpf-${index}`;
  if (kind === 'fracToPct') {
    const shown = spec.mixed ? fractionText(n, d) : `${n}/${d}`;
    return percentAnswer({
      id,
      prompt: `fracToPct ${shown}`,
      n: p,
      wrong: [swap(p), Math.round(100 / d), n * d, p + 5, Math.max(1, p - 5), p * 10 > 300 ? p + 10 : p * 10, 100 + 100 / d],
      random,
      difficulty,
      typedFrom: 'intermediate',
      payload: { promptKey: `${NS}.prompt.fracToPct`, math: shown, visual: { kind: 'none' }, explainKey: `${NS}.explain.fracToPct`, explainParams: { d, p } },
    });
  }
  if (kind === 'pctToFrac') {
    const { answer, wrong } = fractionOptions(p);
    return makeChoice({
      id,
      prompt: `pctToFrac ${p}`,
      answer,
      options: shuffledOptions(answer, wrong, random),
      payload: { promptKey: `${NS}.prompt.pctToFrac`, math: `${p}%`, visual: { kind: 'none' }, explainKey: `${NS}.explain.pctToFrac`, explainParams: { p } },
    });
  }
  const dec = p * 10; // thousandths of p/100
  if (kind === 'decToPct') {
    return percentAnswer({
      id,
      prompt: `decToPct ${fmtUnits(dec, p % 10 === 0 ? 1 : 2)}`,
      n: p,
      wrong: [p * 10, Math.max(1, Math.floor(p / 10)), swap(p), p + 10, Math.max(1, p - 10)],
      random,
      difficulty,
      typedFrom: 'intermediate',
      payload: { promptKey: `${NS}.prompt.decToPct`, math: fmtUnits(dec, p % 10 === 0 ? 1 : 2), visual: { kind: 'none' }, explainKey: `${NS}.explain.decToPct`, explainParams: { p } },
    });
  }
  return amountAnswer({
    id,
    prompt: `pctToDec ${p}`,
    units: dec,
    slips: [dec * 10, dec / 10, swap(p) * 10, p * UNITS, dec + 10, dec - 10, dec + 100],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.pctToDec`, math: `${p}%`, visual: { kind: 'none' }, explainKey: `${NS}.explain.pctToDec`, explainParams: { p } },
  });
});

/* ---------------------------------------------------------------- which is greater / smaller */

export interface Rational {
  num: number;
  den: number;
  text: string;
}

export interface CompareSpec {
  values: Rational[];
  ask: 'greatest' | 'smallest';
}

const FRACTION_DENOMINATORS = [2, 4, 5, 8, 10, 20, 25, 40, 50];

function drawValue(form: 'frac' | 'pct' | 'dec', difficulty: G6Difficulty, random: RandomSource): Rational {
  const over = difficulty === 'hard';
  if (form === 'frac') {
    const d = pick(random, FRACTION_DENOMINATORS);
    let n = randomInt(random, 1, over ? Math.floor(1.6 * d) : d - 1);
    if (n % d === 0) n += 1;
    return { num: n, den: d, text: `${n}/${d}` };
  }
  if (form === 'pct') {
    const p = over ? randomInt(random, 12, 160) : randomInt(random, 5, 95);
    return { num: p, den: 100, text: `${p}%` };
  }
  const x = over ? randomInt(random, 12, 160) : randomInt(random, 5, 95);
  return { num: x, den: 100, text: fmtUnits(x * 10, x % 10 === 0 ? 1 : 2) };
}

const sameRational = (a: Rational, b: Rational): boolean => a.num * b.den === b.num * a.den;

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  const forms: ('frac' | 'pct' | 'dec')[] = difficulty === 'basic' ? ['frac', 'pct'] : ['frac', 'pct', 'dec', 'frac'];
  const count = difficulty === 'basic' ? 2 : difficulty === 'intermediate' ? 3 : 4;
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const values: Rational[] = [];
    for (let i = 0; i < count; i += 1) values.push(drawValue(difficulty === 'basic' ? forms[i] : pick(random, forms), difficulty, random));
    const forms3 = new Set(values.map((value) => (value.text.endsWith('%') ? 'pct' : value.text.includes('/') ? 'frac' : 'dec')));
    if (difficulty !== 'basic' && forms3.size < 2) continue;
    const distinct = values.every((value, i) => values.every((other, j) => i === j || (!sameRational(value, other) && value.text !== other.text)));
    if (!distinct) continue;
    return { values, ask: difficulty === 'hard' ? 'smallest' : 'greatest' };
  }
  return { values: [{ num: 3, den: 5, text: '3/5' }, { num: 65, den: 100, text: '65%' }], ask: 'greatest' };
}

export function compareAnswer(spec: CompareSpec): Rational {
  return spec.values.reduce((best, value) => {
    const better = spec.ask === 'greatest' ? value.num * best.den > best.num * value.den : value.num * best.den < best.num * value.den;
    return better ? value : best;
  });
}

export function assertSoundCompare(spec: CompareSpec): void {
  if (spec.values.length < 2) throw new Error('compare: needs at least two numbers');
  for (let i = 0; i < spec.values.length; i += 1) {
    for (let j = i + 1; j < spec.values.length; j += 1) {
      if (sameRational(spec.values[i], spec.values[j])) throw new Error('compare: two numbers are equal');
    }
  }
}

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const answer = compareAnswer(spec).text;
  return makeChoice({
    id: `g6wpc-${index}`,
    prompt: `compare ${spec.ask} ${spec.values.map((value) => value.text).join(' ')}`,
    answer,
    options: shuffledOptions(answer, spec.values.map((value) => value.text).filter((text) => text !== answer), random),
    payload: { promptKey: `${NS}.prompt.${spec.ask}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.compare` },
  });
});

/* ---------------------------------------------------------------- story */

export interface StorySpec {
  scene: Scene;
  a: number;
  b: number;
  ask: 'part' | 'rest';
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const scene = pick(random, SCENES);
  const part = generatePart(difficulty === 'hard' ? 'intermediate' : difficulty, random);
  return { scene, a: part.a, b: part.b, ask: difficulty === 'hard' ? 'rest' : 'part' };
}

export function assertSoundStory(spec: StorySpec): void {
  const answer = percentOf(spec.a, spec.b);
  if (answer === null || spec.a >= spec.b) throw new Error('story: the part must be a whole number of percent of a larger whole');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { scene, a, b, ask } = spec;
  const part = percentOf(a, b)!;
  const n = ask === 'part' ? part : 100 - part;
  return percentAnswer({
    id: `g6wpy-${index}`,
    prompt: `story ${scene} ${ask} ${a} ${b}`,
    n,
    wrong: ask === 'part' ? [100 - part, a, swap(part), part * 10] : [part, a, swap(n), n + 10, Math.max(1, n - 10)],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.story.${ask}.${scene}`, promptParams: { a, b }, visual: { kind: 'none' }, explainKey: `${NS}.explain.story.${ask}`, explainParams: { a, b, part } },
  });
});

/* ---------------------------------------------------------------- activities */

export const WHAT_PERCENT_SKILLS = {
  part: 'g6WpPart',
  fraction: 'g6WpFraction',
  compare: 'g6WpCompare',
  story: 'g6WpStory',
} as const;

export const whatPercentActivities = [
  createG6Activity(WHAT_PERCENT_SKILLS.part, `${NS}.skills.${WHAT_PERCENT_SKILLS.part}`, partBuilder),
  createG6Activity(WHAT_PERCENT_SKILLS.fraction, `${NS}.skills.${WHAT_PERCENT_SKILLS.fraction}`, convertBuilder),
  createG6Activity(WHAT_PERCENT_SKILLS.compare, `${NS}.skills.${WHAT_PERCENT_SKILLS.compare}`, compareBuilder),
  createG6Activity(WHAT_PERCENT_SKILLS.story, `${NS}.skills.${WHAT_PERCENT_SKILLS.story}`, storyBuilder),
];
