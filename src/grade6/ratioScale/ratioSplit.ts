import { fractionText } from '../../grade5/decimals/dec';
import { builderFor, ltr, createG6Activity, decimalAnswer, gcd, NS as ROOT, pick, randomInt, ratioText, shuffledOptions, textQuestion, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6RatioSplit`: splitting an amount by a ratio. How many equal parts the ratio makes, the size of one part, a
 * share, what part (a fraction, a percent) of the whole a share is, a share found from the difference between two shares, and
 * short stories. Every amount is a whole number.
 */

const NS = `${ROOT}.split`;

const sum = (parts: readonly number[]): number => parts.reduce((acc, n) => acc + n, 0);
const ordinal = (who: number): number => who + 1;

/** A ratio of two or three parts (not all equal, in lowest terms) for the level. */
export function drawParts(difficulty: G6Difficulty, random: RandomSource, count: 2 | 3): number[] {
  const hi = difficulty === 'basic' ? 6 : difficulty === 'intermediate' ? 8 : 9;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const parts = Array.from({ length: count }, () => randomInt(random, 1, hi));
    if (parts.reduce((acc, n) => gcd(acc, n), 0) === 1 && new Set(parts).size >= 2) return parts;
  }
  return count === 2 ? [2, 3] : [1, 2, 3];
}

const assertParts = (parts: readonly number[], count: number): void => {
  if (parts.length !== count || parts.reduce((acc, n) => gcd(acc, n), 0) !== 1 || new Set(parts).size < 2 || parts.some((n) => n < 1)) throw new Error('split: a ratio of the right length, in lowest terms, with different parts');
};

/* ---------------------------------------------------------------- the number of parts, and one part */

export interface PartsSpec {
  parts: number[];
  m: number;
  kind: 'count' | 'one';
}

export function generateParts(difficulty: G6Difficulty, random: RandomSource): PartsSpec {
  const parts = drawParts(difficulty, random, difficulty === 'hard' ? 3 : 2);
  return { parts, m: randomInt(random, 2, difficulty === 'hard' ? 40 : 12), kind: difficulty === 'basic' ? 'count' : 'one' };
}

export function assertSoundParts(spec: PartsSpec, difficulty?: G6Difficulty): void {
  assertParts(spec.parts, difficulty === 'hard' ? 3 : 2);
  if (spec.m < 2) throw new Error('parts: one part is at least 2');
  if (difficulty === 'basic' && spec.kind !== 'count') throw new Error('parts: counting parts at the basic level');
}

export const partsBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateParts(difficulty, random);
  assertSoundParts(spec, difficulty);
  const { parts, m, kind } = spec;
  const total = sum(parts) * m;
  const answer = kind === 'count' ? sum(parts) : m;
  return decimalAnswer({
    id: `g6rsp-${index}`,
    prompt: `parts ${ratioText(parts)} ${kind === 'count' ? '' : total}`,
    units: answer * UNITS,
    slips: (kind === 'count' ? [parts[0] * parts[1], parts[0], parts[1], answer + 1, answer - 1] : [total / parts[0], total - sum(parts), parts[0] * m, answer + 1, answer * 2]).filter((n) => Number.isInteger(n) && n > 0).map((n) => n * UNITS),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.parts.${kind}`, promptParams: { total, ratio: ltr(ratioText(parts)) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.parts.${kind}` },
  });
});

/* ---------------------------------------------------------------- one share */

export interface SplitSpec {
  parts: number[];
  m: number;
  /** Which share is asked, from 0. */
  who: number;
}

export function generateSplit(difficulty: G6Difficulty, random: RandomSource): SplitSpec {
  const count = difficulty === 'basic' ? 2 : difficulty === 'intermediate' ? pick(random, [2, 3] as const) : 3;
  const parts = drawParts(difficulty, random, count);
  return { parts, m: randomInt(random, 2, difficulty === 'basic' ? 9 : difficulty === 'intermediate' ? 15 : 30), who: randomInt(random, 0, count - 1) };
}

export function assertSoundSplit(spec: SplitSpec, difficulty?: G6Difficulty): void {
  assertParts(spec.parts, spec.parts.length);
  if (spec.who < 0 || spec.who >= spec.parts.length || spec.m < 2) throw new Error('split: a share of the ratio, and one part of at least 2');
  if (difficulty === 'basic' && spec.parts.length !== 2) throw new Error('split: two parts at the basic level');
  if (difficulty === 'hard' && spec.parts.length !== 3) throw new Error('split: three parts at the hard level');
}

export const splitBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateSplit(difficulty, random);
  assertSoundSplit(spec, difficulty);
  const { parts, m, who } = spec;
  const total = sum(parts) * m;
  const answer = parts[who] * m;
  return decimalAnswer({
    id: `g6rss-${index}`,
    prompt: `split ${total} ${ratioText(parts)} ${who}`,
    units: answer * UNITS,
    slips: [parts[who], m, Math.round(total / parts[who]), total - answer, parts[(who + 1) % parts.length] * m, answer + m].filter((n) => Number.isInteger(n) && n > 0).map((n) => n * UNITS),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.split`, promptParams: { total, ratio: ltr(ratioText(parts)), who: ordinal(who) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.split` },
  });
});

/* ---------------------------------------------------------------- what part of the whole */

export interface FractionSpec {
  parts: number[];
  who: number;
}

export const PERCENT_TOTALS = [2, 4, 5, 8, 10, 20, 25, 40, 50];

export function generateFraction(difficulty: G6Difficulty, random: RandomSource): FractionSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const count = difficulty === 'basic' ? 2 : pick(random, [2, 3] as const);
    const parts = drawParts(difficulty, random, count);
    const total = sum(parts);
    if (difficulty === 'basic' && total > 10) continue;
    if (difficulty === 'intermediate' && (total > 20 || total < 4)) continue;
    if (difficulty === 'hard' && !PERCENT_TOTALS.includes(total)) continue;
    const who = randomInt(random, 0, count - 1);
    if (difficulty === 'basic' && gcd(parts[who], total) === 1 && random() < 0.4) continue;
    return { parts, who };
  }
  return { parts: [1, 3], who: 0 };
}

export function assertSoundFraction(spec: FractionSpec, difficulty?: G6Difficulty): void {
  assertParts(spec.parts, spec.parts.length);
  if (spec.who < 0 || spec.who >= spec.parts.length) throw new Error('fraction: a share of the ratio');
  if (difficulty === 'hard' && (100000 * spec.parts[spec.who]) % sum(spec.parts) !== 0) throw new Error('fraction: the percent is exact to thousandths');
}

export const fractionBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateFraction(difficulty, random);
  assertSoundFraction(spec, difficulty);
  const { parts, who } = spec;
  const total = sum(parts);
  const p = parts[who];
  const params = { ratio: ltr(ratioText(parts)), who: ordinal(who) };
  if (difficulty === 'hard') {
    return decimalAnswer({
      id: `g6rsf-${index}`,
      prompt: `percent ${ratioText(parts)} ${who}`,
      units: (100 * UNITS * p) / total,
      slips: [(100 * UNITS * p) / parts[(who + 1) % parts.length], p * UNITS, (100 * UNITS * (total - p)) / total, p * 10 * UNITS].map((n) => Math.round(n)),
      random,
      difficulty,
      typedFrom: 'hard',
      unit: '%',
      payload: { promptKey: `${NS}.prompt.percent`, promptParams: params, visual: { kind: 'none' }, explainKey: `${NS}.explain.percent` },
    });
  }
  const g = gcd(p, total);
  const answer = fractionText(p / g, total / g);
  const wrong: string[] = [];
  const add = (n: number, d: number) => {
    if (n < 1 || d < 2 || n >= d) return;
    const r = gcd(n, d);
    const text = fractionText(n / r, d / r);
    if (text !== answer && !wrong.includes(text) && (n / r) * (total / g) !== (p / g) * (d / r)) wrong.push(text);
  };
  add(p, total - p);
  add(total - p, total);
  add(p + 1, total);
  add(p, total + 1);
  add(p - 1, total);
  add(p, total + 2);
  add(p + 2, total);
  add(1, total);
  for (let step = 1; wrong.length < 3 && step < 30; step += 1) add(p + step, total + step);
  return textQuestion({
    id: `g6rsf-${index}`,
    prompt: `fraction ${ratioText(parts)} ${who}`,
    answer,
    options: shuffledOptions(answer, wrong.slice(0, 3), random),
    payload: { promptKey: `${NS}.prompt.fraction`, promptParams: params, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: `${NS}.explain.fraction` },
  });
});

/* ---------------------------------------------------------------- the difference between two shares */

export interface DifferenceSpec {
  parts: number[];
  m: number;
  ask: 'share' | 'total';
  who: number;
}

export function generateDifference(difficulty: G6Difficulty, random: RandomSource): DifferenceSpec {
  const count = difficulty === 'hard' ? 3 : 2;
  const parts = drawParts(difficulty, random, count);
  const ask = difficulty === 'basic' ? 'share' : random() < 0.5 ? 'total' : 'share';
  return { parts, m: randomInt(random, 2, difficulty === 'basic' ? 9 : 20), ask, who: randomInt(random, 0, count - 1) };
}

export function assertSoundDifference(spec: DifferenceSpec, difficulty?: G6Difficulty): void {
  assertParts(spec.parts, difficulty === 'hard' ? 3 : 2);
  if (Math.max(...spec.parts) === Math.min(...spec.parts) || spec.m < 2) throw new Error('difference: the largest and smallest shares differ');
  if (difficulty === 'basic' && spec.ask !== 'share') throw new Error('difference: a share at the basic level');
}

export const differenceBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateDifference(difficulty, random);
  assertSoundDifference(spec, difficulty);
  const { parts, m, ask, who } = spec;
  const diff = (Math.max(...parts) - Math.min(...parts)) * m;
  const total = sum(parts) * m;
  const answer = ask === 'total' ? total : parts[who] * m;
  return decimalAnswer({
    id: `g6rsd-${index}`,
    prompt: `difference ${diff} ${ratioText(parts)} ${ask} ${who}`,
    units: answer * UNITS,
    slips: [diff, m, answer + diff, diff * parts[who], parts[who] * diff, total - diff, answer + m].filter((n) => Number.isInteger(n) && n > 0).map((n) => n * UNITS),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.difference.${ask}`, promptParams: { diff, ratio: ltr(ratioText(parts)), who: ordinal(who) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.difference` },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_SCENES = ['prize', 'plot', 'juice'] as const;
export type StoryScene = (typeof STORY_SCENES)[number];

export interface StorySpec extends SplitSpec {
  scene: StoryScene;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  return { ...generateSplit(difficulty, random), scene: pick(random, STORY_SCENES) };
}

export const assertSoundStory = assertSoundSplit;

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec, difficulty);
  const { scene, parts, m, who } = spec;
  const total = sum(parts) * m;
  const answer = parts[who] * m;
  return decimalAnswer({
    id: `g6rst-${index}`,
    prompt: `story ${scene} ${total} ${ratioText(parts)} ${who}`,
    units: answer * UNITS,
    slips: [parts[who], m, Math.round(total / parts[who]), total - answer, parts[(who + 1) % parts.length] * m].filter((n) => Number.isInteger(n) && n > 0).map((n) => n * UNITS),
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.story.${scene}`, promptParams: { total, ratio: ltr(ratioText(parts)), who: ordinal(who) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.story` },
  });
});

/* ---------------------------------------------------------------- activities */

export const SPLIT_SKILLS = {
  parts: 'g6RsParts',
  split: 'g6RsSplit',
  fraction: 'g6RsFraction',
  difference: 'g6RsDifference',
  story: 'g6RsStory',
} as const;

export const splitActivities = [
  createG6Activity(SPLIT_SKILLS.parts, `${NS}.skills.${SPLIT_SKILLS.parts}`, partsBuilder),
  createG6Activity(SPLIT_SKILLS.split, `${NS}.skills.${SPLIT_SKILLS.split}`, splitBuilder),
  createG6Activity(SPLIT_SKILLS.fraction, `${NS}.skills.${SPLIT_SKILLS.fraction}`, fractionBuilder),
  createG6Activity(SPLIT_SKILLS.difference, `${NS}.skills.${SPLIT_SKILLS.difference}`, differenceBuilder),
  createG6Activity(SPLIT_SKILLS.story, `${NS}.skills.${SPLIT_SKILLS.story}`, storyBuilder),
];
