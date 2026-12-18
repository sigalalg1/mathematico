import { fmtFrac, frac, gcd } from '../../grade5/fractions/frac';
import { makeQuestion } from '../../grade5/fractions/common';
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
 * Topic `grade6FractionFindWhole`: the part and its fraction are known, and the whole is asked for. One part is
 * the known amount divided by the numerator; the whole is that part times the denominator. Whole-number answers only.
 */

const NS = 'grade6Foq.findWhole';

export interface WholeSpec {
  a: number;
  b: number;
  /** The size of one equal part: the known amount is `a` of these, the whole is `b` of these. */
  one: number;
}

export const partOfWhole = (spec: WholeSpec): number => spec.a * spec.one;
export const wholeOf = (spec: WholeSpec): number => spec.b * spec.one;

function generateWhole(difficulty: G6Difficulty, random: RandomSource, minA: number): WholeSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, minA === 1 ? 2 : 3, 6);
      const a = minA === 1 ? 1 : randomInt(random, minA, b - 1);
      if (a < b && gcd(a, b) === 1) return { a, b, one: randomInt(random, 2, 9) };
    } else if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 9);
      const a = randomInt(random, Math.max(2, minA), b - 1);
      if (gcd(a, b) === 1) return { a, b, one: randomInt(random, 2, 12) };
    } else {
      const b = randomInt(random, 5, 12);
      const a = randomInt(random, Math.max(2, minA), b - 1);
      if (gcd(a, b) === 1) return { a, b, one: randomInt(random, 4, 25) };
    }
  }
  return { a: 3, b: 5, one: 6 };
}

export function assertSoundWhole(spec: WholeSpec): void {
  if (spec.a < 1 || spec.a >= spec.b || spec.one < 1) throw new Error('whole: the known part is a proper fraction of the whole');
  if (gcd(spec.a, spec.b) !== 1) throw new Error('whole: the fraction is in lowest terms');
}

/* ---------------------------------------------------------------- from the picture */

export const generateFromPart = (difficulty: G6Difficulty, random: RandomSource): WholeSpec => generateWhole(difficulty, random, 1);

export const fromPartBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateFromPart(difficulty, random);
  assertSoundWhole(spec);
  const { a, b, one } = spec;
  const part = partOfWhole(spec);
  return numericQuestion({
    id: `g6wp-${index}`,
    prompt: `fromPart ${a} ${b} ${part}`,
    answer: wholeOf(spec),
    wrong: [part * b, part + b, one * (b - a), part * 2, part + one, part * a],
    range: { min: 2, max: 9999 },
    typed: difficulty !== 'basic',
    random,
    payload: { promptKey: `${NS}.prompt.fromPart`, promptParams: { p: part }, visual: { kind: 'bar', parts: b, shaded: a, split: 1 }, explainKey: `${NS}.explain.fromPart` },
  });
});

/* ---------------------------------------------------------------- the missing number */

export const generateCompute = (difficulty: G6Difficulty, random: RandomSource): WholeSpec => generateWhole(difficulty, random, difficulty === 'basic' ? 1 : 2);

export const computeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompute(difficulty, random);
  assertSoundWhole(spec);
  const { a, b, one } = spec;
  const part = partOfWhole(spec);
  return numericQuestion({
    id: `g6wc-${index}`,
    prompt: `compute ${a} ${b} ${part}`,
    answer: wholeOf(spec),
    wrong: [part * b, part + b, one * (b - a), part * a, part + one],
    range: { min: 2, max: 9999 },
    typed: difficulty !== 'basic',
    random,
    payload: { promptKey: `${NS}.prompt.compute`, math: `${fmtFrac(frac(a, b))} × ? = ${part}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
  });
});

/* ---------------------------------------------------------------- which calculation */

export const generateWhich = (difficulty: G6Difficulty, random: RandomSource): WholeSpec => generateWhole(difficulty, random, 2);

export const whichBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateWhich(difficulty, random);
  assertSoundWhole(spec);
  if (spec.a < 2) throw new Error('which: a numerator of at least 2, so that dividing by it is a real step');
  const { a, b } = spec;
  const part = partOfWhole(spec);
  const divideFirst = difficulty === 'basic' || random() < 0.5;
  const correct = divideFirst ? expr(part, [['÷', a], ['×', b]]) : expr(part, [['×', b], ['÷', a]]);
  const pool = [
    expr(part, [['÷', b], ['×', a]]),
    expr(part, [['×', a], ['×', b]]),
    expr(part, [['÷', a], ['÷', b]]),
    expr(part, [['×', a], ['÷', b]]),
    expr(part, [['÷', b]]),
    expr(part, [['×', b]]),
  ];
  return expressionChoice({
    id: `g6ww-${index}`,
    prompt: `which ${a} ${b} ${part} ${divideFirst}`,
    correct,
    pool,
    random,
    payload: { promptKey: `${NS}.prompt.which`, promptParams: { f: fmtFrac(frac(a, b)), p: part }, visual: { kind: 'none' }, explainKey: `${NS}.explain.which` },
  });
});

/* ---------------------------------------------------------------- is this the whole? */

export interface CheckSpec extends WholeSpec {
  /** The number put forward as the whole. */
  guess: number;
}

export function generateCheck(difficulty: G6Difficulty, random: RandomSource): CheckSpec {
  const spec = generateWhole(difficulty, random, 2);
  const whole = wholeOf(spec);
  if (random() < 0.5) return { ...spec, guess: whole };
  const part = partOfWhole(spec);
  // the usual slips: the part times the denominator, the part plus the denominator, one part too many or too few
  const slips = [part * spec.b, part + spec.b, whole + spec.one, whole - spec.one, part + spec.one].filter((value) => value !== whole && value > part);
  return { ...spec, guess: pick(random, slips) };
}

export function assertSoundCheck(spec: CheckSpec): void {
  assertSoundWhole(spec);
  if (spec.guess <= partOfWhole(spec)) throw new Error('check: the whole is larger than the part');
}

export const checkBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCheck(difficulty, random);
  assertSoundCheck(spec);
  const { a, b, guess } = spec;
  const part = partOfWhole(spec);
  return makeQuestion({
    id: `g6wk-${index}`,
    prompt: `check ${a} ${b} ${part} ${guess}`,
    answer: guess === wholeOf(spec) ? 'yes' : 'no',
    options: ['yes', 'no'],
    payload: {
      promptKey: `${NS}.prompt.check`,
      promptParams: { f: fmtFrac(frac(a, b)), p: part, g: guess },
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'yesno',
      explainKey: `${NS}.explain.check`,
    },
  });
});

/* ---------------------------------------------------------------- stories */

export const STORY_THINGS = ['tank', 'path', 'savings'] as const;
export type StoryThing = (typeof STORY_THINGS)[number];

export interface StorySpec {
  thing: StoryThing;
  /** `part`: the known amount is `a/b` of the whole. `rest`: `c/b` was used up and the known amount is what was left, `(b-c)/b`. */
  kind: 'part' | 'rest';
  a: number;
  b: number;
  one: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const thing = pick(random, STORY_THINGS);
  if (difficulty !== 'hard') {
    const spec = generateWhole(difficulty, random, difficulty === 'basic' ? 1 : 2);
    return { thing, kind: 'part', ...spec };
  }
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const b = randomInt(random, 4, 12);
    const used = randomInt(random, 1, b - 1);
    const a = b - used;
    if (a >= 2 && gcd(a, b) === 1) return { thing, kind: 'rest', a, b, one: randomInt(random, 3, 25) };
  }
  return { thing, kind: 'rest', a: 3, b: 5, one: 8 };
}

export function assertSoundStory(spec: StorySpec): void {
  assertSoundWhole(spec);
  if (spec.kind === 'rest' && spec.a < 2) throw new Error('story: what is left is more than one part');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { thing, a, b, one } = spec;
  const part = partOfWhole(spec);
  const rest = spec.kind === 'rest';
  const params: Record<string, string | number> = rest ? { p: part, s: fmtFrac(frac(b - a, b)) } : { p: part, f: fmtFrac(frac(a, b)) };
  return numericQuestion({
    id: `g6wt-${index}`,
    prompt: `story ${spec.kind} ${thing} ${a} ${b} ${part}`,
    answer: wholeOf(spec),
    wrong: [part * b, part + b, one * (b - a), part * 2, part + one, part * a],
    range: { min: 2, max: 9999 },
    typed: difficulty !== 'basic',
    random,
    payload: { promptKey: `${NS}.prompt.${rest ? 'storyRest' : 'story'}.${thing}`, promptParams: params, visual: { kind: 'none' }, explainKey: `${NS}.explain.${rest ? 'storyRest' : 'story'}` },
  });
});

/* ---------------------------------------------------------------- activities */

export const FIND_WHOLE_SKILLS = {
  fromPart: 'g6WhFromPart',
  compute: 'g6WhCompute',
  which: 'g6WhWhich',
  check: 'g6WhCheck',
  story: 'g6WhStory',
} as const;

export const findWholeActivities = [
  createG6Activity(FIND_WHOLE_SKILLS.fromPart, `${NS}.skills.${FIND_WHOLE_SKILLS.fromPart}`, fromPartBuilder),
  createG6Activity(FIND_WHOLE_SKILLS.compute, `${NS}.skills.${FIND_WHOLE_SKILLS.compute}`, computeBuilder),
  createG6Activity(FIND_WHOLE_SKILLS.which, `${NS}.skills.${FIND_WHOLE_SKILLS.which}`, whichBuilder),
  createG6Activity(FIND_WHOLE_SKILLS.check, `${NS}.skills.${FIND_WHOLE_SKILLS.check}`, checkBuilder),
  createG6Activity(FIND_WHOLE_SKILLS.story, `${NS}.skills.${FIND_WHOLE_SKILLS.story}`, storyBuilder),
];
