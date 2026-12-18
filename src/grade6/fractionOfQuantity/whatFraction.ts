import { compare, fmtFrac, frac, gcd, type Frac } from '../../grade5/fractions/frac';
import { makeQuestion } from '../../grade5/fractions/common';
import {
  builderFor,
  createG6Activity,
  fractionChoice,
  fractionEntry,
  pick,
  randomInt,
  type G6Builder,
  type G6Difficulty,
  type RandomSource,
} from './common';

/**
 * Topic `grade6WhatFraction`: which fraction of the whole is a given part. The part over the whole, written in lowest
 * terms. The part is always smaller than the whole, so the answer is a proper fraction.
 */

const NS = 'grade6Foq.whatFraction';

/** Wrong fractions a child is likely to write: the complement, the inverse of the order, a neighbour. */
const slipsFor = (a: number, b: number): Frac[] => [frac(b - a, b), frac(a, b + 1), frac(a + 1, b), frac(a, b - 1 > a ? b - 1 : b + 2), frac(1, b)];

/* ---------------------------------------------------------------- picture */

export interface PictureSpec {
  /** The strip has `parts` equal cells and `shaded` of them are coloured. */
  parts: number;
  shaded: number;
}

export function generatePicture(difficulty: G6Difficulty, random: RandomSource): PictureSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const parts = randomInt(random, 3, 8);
      const shaded = randomInt(random, 1, parts - 1);
      if (gcd(shaded, parts) === 1) return { parts, shaded };
    } else if (difficulty === 'intermediate') {
      const parts = randomInt(random, 4, 9);
      const shaded = randomInt(random, 2, parts - 1);
      if (gcd(shaded, parts) > 1) return { parts, shaded };
    } else {
      const parts = randomInt(random, 10, 12);
      const shaded = randomInt(random, 2, parts - 1);
      if (gcd(shaded, parts) > 1) return { parts, shaded };
    }
  }
  return { parts: 6, shaded: 4 };
}

export function assertSoundPicture(spec: PictureSpec): void {
  if (spec.shaded < 1 || spec.shaded >= spec.parts) throw new Error('picture: some cells coloured, some not');
}

export const pictureBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generatePicture(difficulty, random);
  assertSoundPicture(spec);
  const { parts, shaded } = spec;
  const payload = { promptKey: `${NS}.prompt.${difficulty === 'basic' ? 'picture' : 'pictureSimplest'}`, visual: { kind: 'bar' as const, parts, shaded, split: 1 }, explainKey: `${NS}.explain.picture` };
  if (difficulty === 'basic') {
    return fractionChoice({ id: `g6fp-${index}`, prompt: `picture ${shaded} ${parts}`, answer: frac(shaded, parts), slips: slipsFor(shaded, parts), form: 'simplest', random, payload });
  }
  return fractionEntry({ id: `g6fp-${index}`, prompt: `picture ${shaded} ${parts}`, value: frac(shaded, parts), simplest: true, payload });
});

/* ---------------------------------------------------------------- count: a out of b */

export interface CountSpec {
  part: number;
  whole: number;
}

export function generateCount(difficulty: G6Difficulty, random: RandomSource): CountSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const whole = randomInt(random, 5, 12);
      const part = randomInt(random, 1, whole - 1);
      if (gcd(part, whole) === 1) return { part, whole };
    } else if (difficulty === 'intermediate') {
      const whole = randomInt(random, 8, 40);
      const part = randomInt(random, 2, whole - 1);
      if (gcd(part, whole) > 1) return { part, whole };
    } else {
      const whole = randomInt(random, 30, 100);
      const part = randomInt(random, 6, whole - 1);
      if (gcd(part, whole) > 2 && part % 10 !== 0) return { part, whole };
    }
  }
  return { part: 18, whole: 24 };
}

export function assertSoundCount(spec: CountSpec): void {
  if (spec.part < 1 || spec.part >= spec.whole) throw new Error('count: the part is smaller than the whole');
}

export const COUNT_THINGS = ['parking', 'shelf', 'garden'] as const;

export const countBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCount(difficulty, random);
  assertSoundCount(spec);
  const { part, whole } = spec;
  const thing = pick(random, COUNT_THINGS);
  const payload = { promptKey: `${NS}.prompt.count.${thing}${difficulty === 'basic' ? '' : 'Simplest'}`, promptParams: { p: part, w: whole }, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.count` };
  const id = `g6fc-${index}`;
  if (difficulty === 'basic') {
    return fractionChoice({ id, prompt: `count ${thing} ${part} ${whole}`, answer: frac(part, whole), slips: slipsFor(part, whole), form: 'simplest', random, payload });
  }
  return fractionEntry({ id, prompt: `count ${thing} ${part} ${whole}`, value: frac(part, whole), simplest: true, payload });
});

/* ---------------------------------------------------------------- compare two shares */

export interface CompareSpec {
  a1: number;
  b1: number;
  a2: number;
  b2: number;
}

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (difficulty === 'basic') {
      const b = randomInt(random, 4, 10);
      const a1 = randomInt(random, 1, b - 1);
      const a2 = randomInt(random, 1, b - 1);
      if (a1 !== a2) return { a1, b1: b, a2, b2: b };
    } else if (difficulty === 'intermediate') {
      const b1 = randomInt(random, 3, 10);
      const b2 = randomInt(random, 3, 10);
      const a1 = randomInt(random, 1, b1 - 1);
      const a2 = randomInt(random, 1, b2 - 1);
      if (b1 !== b2 && a1 * b2 !== a2 * b1) return { a1, b1, a2, b2 };
    } else {
      const b1 = randomInt(random, 6, 20);
      const b2 = randomInt(random, 6, 20);
      const a1 = randomInt(random, 2, b1 - 1);
      const a2 = randomInt(random, 2, b2 - 1);
      if (b1 !== b2 && Math.abs(a1 * b2 - a2 * b1) <= 2 * Math.max(b1, b2)) return { a1, b1, a2, b2 };
    }
  }
  return { a1: 3, b1: 8, a2: 2, b2: 5 };
}

export function assertSoundCompare(spec: CompareSpec): void {
  for (const value of [spec.a1, spec.a2]) if (value < 1) throw new Error('compare: a part of at least 1');
  if (spec.a1 >= spec.b1 || spec.a2 >= spec.b2) throw new Error('compare: each part is smaller than its whole');
}

export function compareSign(spec: CompareSpec): '<' | '=' | '>' {
  const result = compare(frac(spec.a1, spec.b1), frac(spec.a2, spec.b2));
  return result < 0 ? '<' : result > 0 ? '>' : '=';
}

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const { a1, b1, a2, b2 } = spec;
  return makeQuestion({
    id: `g6fk-${index}`,
    prompt: `compare ${a1} ${b1} ${a2} ${b2}`,
    answer: compareSign(spec),
    options: ['<', '=', '>'],
    payload: {
      promptKey: `${NS}.prompt.compare`,
      promptParams: { a1, b1, a2, b2 },
      math: `${fmtFrac(frac(a1, b1))} ? ${fmtFrac(frac(a2, b2))}`,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'sign',
      explainKey: `${NS}.explain.compare`,
    },
  });
});

/* ---------------------------------------------------------------- stories, also with different units */

export const STORY_THINGS = ['ribbon', 'tank', 'walk'] as const;
export const UNIT_THINGS = ['minutes', 'centimetres', 'millilitres'] as const;
export type StoryThing = (typeof STORY_THINGS)[number] | (typeof UNIT_THINGS)[number];

/** How many of the small unit make one of the big unit, for the stories that mix units. */
export const UNIT_FACTOR: Record<(typeof UNIT_THINGS)[number], number> = { minutes: 60, centimetres: 100, millilitres: 1000 };

export interface StorySpec {
  thing: StoryThing;
  /** Part and whole as written in the story. With mixed units the whole is in the big unit and the part in the small one. */
  part: number;
  whole: number;
}

export function isUnitThing(thing: StoryThing): thing is (typeof UNIT_THINGS)[number] {
  return (UNIT_THINGS as readonly string[]).includes(thing);
}

/** The part and the whole in the same unit, so that their quotient is the fraction. */
export function sameUnit(spec: StorySpec): { part: number; whole: number } {
  return isUnitThing(spec.thing) ? { part: spec.part, whole: spec.whole * UNIT_FACTOR[spec.thing] } : { part: spec.part, whole: spec.whole };
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  if (difficulty !== 'hard') {
    const thing = pick(random, STORY_THINGS);
    for (let attempt = 0; attempt < 300; attempt += 1) {
      if (difficulty === 'basic') {
        const whole = randomInt(random, 4, 12);
        const part = randomInt(random, 1, whole - 1);
        if (gcd(part, whole) === 1) return { thing, part, whole };
      } else {
        const whole = randomInt(random, 8, 36);
        const part = randomInt(random, 2, whole - 1);
        if (gcd(part, whole) > 1) return { thing, part, whole };
      }
    }
    return { thing, part: 4, whole: 10 };
  }
  const thing = pick(random, UNIT_THINGS);
  const factor = UNIT_FACTOR[thing];
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const whole = randomInt(random, 2, 4);
    const part = randomInt(random, 1, whole * factor - 1);
    const reduced = whole * factor / gcd(part, whole * factor);
    // a part that is a multiple of 5 and a result that is a real simplification, but not a unit fraction
    if (part % 5 === 0 && part >= 10 && gcd(part, whole * factor) >= 5 && reduced >= 3 && reduced <= 40) return { thing, part, whole };
  }
  return { thing, part: 45, whole: 2 };
}

export function assertSoundStory(spec: StorySpec): void {
  const { part, whole } = sameUnit(spec);
  if (part < 1 || part >= whole) throw new Error('story: the part is smaller than the whole, in the same unit');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { part, whole } = sameUnit(spec);
  const answer = frac(part, whole);
  const id = `g6fs-${index}`;
  const payload = { promptKey: `${NS}.prompt.story.${spec.thing}${difficulty === 'basic' ? '' : 'Simplest'}`, promptParams: { p: spec.part, w: spec.whole }, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.${isUnitThing(spec.thing) ? 'storyUnits' : 'story'}` };
  if (difficulty === 'basic') {
    return fractionChoice({ id, prompt: `story ${spec.thing} ${spec.part} ${spec.whole}`, answer, slips: slipsFor(part, whole), form: 'simplest', random, payload });
  }
  return fractionEntry({ id, prompt: `story ${spec.thing} ${spec.part} ${spec.whole}`, value: answer, simplest: true, payload });
});

/* ---------------------------------------------------------------- activities */

export const WHAT_FRACTION_SKILLS = {
  picture: 'g6WfPicture',
  count: 'g6WfCount',
  compare: 'g6WfCompare',
  story: 'g6WfStory',
} as const;

export const whatFractionActivities = [
  createG6Activity(WHAT_FRACTION_SKILLS.picture, `${NS}.skills.${WHAT_FRACTION_SKILLS.picture}`, pictureBuilder),
  createG6Activity(WHAT_FRACTION_SKILLS.count, `${NS}.skills.${WHAT_FRACTION_SKILLS.count}`, countBuilder),
  createG6Activity(WHAT_FRACTION_SKILLS.compare, `${NS}.skills.${WHAT_FRACTION_SKILLS.compare}`, compareBuilder),
  createG6Activity(WHAT_FRACTION_SKILLS.story, `${NS}.skills.${WHAT_FRACTION_SKILLS.story}`, storyBuilder),
];
