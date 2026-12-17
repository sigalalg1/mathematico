import { compare, fmtValue, frac, gcd, reduce } from '../../grade5/fractions/frac';
import { valueGrader } from '../../grade5/fractions/common';
import { builderFor, createG6Activity, fractionChoice, fractionEntry, makeQuestion, numericQuestion, pick, randomInt, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6FractionQuotient`: a fraction as the result of a division. `a ÷ b = a/b`, whether a is below or above b,
 * sharing wholes, writing a division as a fraction and the other way round, a mixed number from an improper fraction,
 * comparing two shares, and short sharing stories. All numbers come from the generators; nothing is a fixed list.
 */

const NS = 'grade6Fractions.quotient';

/** A division k ÷ m that is not a whole number. */
export interface DivisionSpec {
  k: number;
  m: number;
}

function assertDivision(spec: DivisionSpec, name: string): void {
  if (!Number.isInteger(spec.k) || !Number.isInteger(spec.m) || spec.k < 1 || spec.m < 2) throw new Error(`${name}: k and m must be whole numbers, m at least 2`);
  if (spec.k % spec.m === 0) throw new Error(`${name}: the quotient is a whole number`);
}

/** A non-multiple k in [lo, hi] (the result is never a whole number). */
function drawNonMultiple(random: RandomSource, m: number, lo: number, hi: number): number {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const k = randomInt(random, lo, hi);
    if (k % m !== 0) return k;
  }
  return m + 1;
}

/* ---------------------------------------------------------------- sharing wholes (strips) */

export function generateShare(difficulty: G6Difficulty, random: RandomSource): DivisionSpec {
  if (difficulty === 'basic') {
    const m = randomInt(random, 3, 6);
    return { m, k: randomInt(random, 2, Math.min(4, m - 1)) };
  }
  if (difficulty === 'intermediate') {
    const m = randomInt(random, 3, 9);
    return { m, k: drawNonMultiple(random, m, m + 1, 3 * m) };
  }
  const m = randomInt(random, 4, 12);
  return { m, k: drawNonMultiple(random, m, 2, 5 * m) };
}

export function assertSoundShare(spec: DivisionSpec): void {
  assertDivision(spec, 'share');
}

export const shareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateShare(difficulty, random);
  assertSoundShare(spec);
  const { k, m } = spec;
  const id = `g6qs-${index}`;
  const payload = { promptKey: `${NS}.prompt.share`, promptParams: { k, m }, explainKey: `${NS}.explain.share` };
  if (difficulty === 'basic') {
    return fractionChoice({
      id,
      prompt: `share ${k} ${m}`,
      answer: frac(k, m),
      slips: [frac(m, k), frac(1, m), frac(k, m + 1), frac(m - k, m)],
      form: 'asIs',
      random,
      payload: { ...payload, visual: { kind: 'strips', wholes: k, parts: m } },
    });
  }
  return fractionEntry({ id, prompt: `share ${k} ${m}`, value: frac(k, m), payload: { ...payload, visual: { kind: 'none' } } });
});

/* ---------------------------------------------------------------- a division written as a fraction, and back */

export interface WriteSpec extends DivisionSpec {
  kind: 'toFraction' | 'toDivision';
}

export function generateWrite(difficulty: G6Difficulty, random: RandomSource): WriteSpec {
  const kind = pick(random, ['toFraction', 'toDivision'] as const);
  if (difficulty === 'basic') {
    const m = randomInt(random, 3, 9);
    return { kind, m, k: randomInt(random, 1, m - 1) };
  }
  if (difficulty === 'intermediate') {
    const m = randomInt(random, 3, 10);
    return { kind, m, k: drawNonMultiple(random, m, 2, 2 * m) };
  }
  const m = randomInt(random, 4, 15);
  return { kind, m, k: drawNonMultiple(random, m, 2, 4 * m) };
}

export function assertSoundWrite(spec: WriteSpec): void {
  assertDivision(spec, 'write');
}

export const writeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateWrite(difficulty, random);
  assertSoundWrite(spec);
  const { k, m } = spec;
  const id = `g6qw-${index}`;
  if (spec.kind === 'toFraction') {
    return fractionChoice({
      id,
      prompt: `toFraction ${k} ${m}`,
      answer: frac(k, m),
      slips: [frac(m, k), frac(k, m + 1), frac(k + 1, m), frac(k, m - 1)],
      form: 'asIs',
      random,
      payload: { promptKey: `${NS}.prompt.toFraction`, math: `${k} ÷ ${m} = ?`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', explainKey: `${NS}.explain.toFraction` },
    });
  }
  const answer = `${k} ÷ ${m}`;
  const wrong = [...new Set([`${m} ÷ ${k}`, `${k} ÷ ${m + 1}`, `${k + 1} ÷ ${m}`, `${k} × ${m}`, `${m} − ${k}`].filter((text) => text !== answer))].slice(0, 3);
  return makeQuestion({
    id,
    prompt: `toDivision ${k} ${m}`,
    answer,
    options: shuffleWith(answer, wrong, random),
    payload: { promptKey: `${NS}.prompt.toDivision`, math: `${k}/${m} = ?`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'order', explainKey: `${NS}.explain.toDivision` },
  });
});

function shuffleWith(answer: string, wrong: readonly string[], random: RandomSource): string[] {
  const all = [answer, ...wrong];
  for (let i = all.length - 1; i > 0; i -= 1) {
    const j = randomInt(random, 0, i);
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all;
}

/* ---------------------------------------------------------------- a mixed number from a division */

export interface MixedSpec extends DivisionSpec {
  kind: 'toMixed' | 'between';
}

export function generateMixed(difficulty: G6Difficulty, random: RandomSource): MixedSpec {
  const kind = random() < 0.65 ? 'toMixed' : 'between';
  if (difficulty === 'basic') {
    const m = randomInt(random, 2, 5);
    return { kind, m, k: drawNonMultiple(random, m, m + 1, 4 * m) };
  }
  if (difficulty === 'intermediate') {
    const m = randomInt(random, 3, 9);
    return { kind, m, k: drawNonMultiple(random, m, m + 1, 6 * m) };
  }
  const m = randomInt(random, 4, 12);
  return { kind, m, k: drawNonMultiple(random, m, m + 1, 8 * m) };
}

export function assertSoundMixed(spec: MixedSpec): void {
  assertDivision(spec, 'mixed');
  if (spec.k < spec.m) throw new Error('mixed: the quotient must be more than one whole');
}

export const mixedBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMixed(difficulty, random);
  assertSoundMixed(spec);
  const { k, m } = spec;
  const value = frac(k, m);
  const id = `g6qm-${index}`;
  if (spec.kind === 'between') {
    const lower = Math.floor(k / m);
    return numericQuestion({
      id,
      prompt: `between ${k} ${m}`,
      answer: lower,
      wrong: [lower + 1, lower - 1, lower + 2, Math.round(k / 2)],
      range: { min: 0, max: 30 },
      random,
      payload: { promptKey: `${NS}.prompt.between`, math: `${k} ÷ ${m}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.between` },
    });
  }
  const simplest = difficulty === 'hard';
  const answerText = fmtValue(reduce(value));
  const mixedForm = valueGrader(value, 'mixedForm');
  const lowest = valueGrader(value, 'simplest');
  return makeQuestion({
    id,
    prompt: `toMixed ${k} ${m}`,
    answer: answerText,
    options: [answerText],
    grade: (typed) => mixedForm(typed) && (!simplest || lowest(typed)),
    payload: { promptKey: simplest ? `${NS}.prompt.toMixedSimplest` : `${NS}.prompt.toMixed`, math: `${k} ÷ ${m} = ?`, visual: { kind: 'none' }, response: 'mixed', optionStyle: 'text', explainKey: `${NS}.explain.toMixed` },
  });
});

/* ---------------------------------------------------------------- which share is larger */

export interface CompareSpec {
  k1: number;
  m1: number;
  k2: number;
  m2: number;
}

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') {
      const sameDenominator = random() < 0.5;
      if (sameDenominator) {
        const m = randomInt(random, 3, 9);
        const k1 = randomInt(random, 1, m - 1);
        const k2 = randomInt(random, 1, m - 1);
        if (k1 !== k2) return { k1, m1: m, k2, m2: m };
      } else {
        const k = randomInt(random, 1, 6);
        const m1 = randomInt(random, k + 1, 10);
        const m2 = randomInt(random, k + 1, 10);
        if (m1 !== m2) return { k1: k, m1, k2: k, m2 };
      }
    } else if (difficulty === 'intermediate') {
      const m1 = randomInt(random, 3, 9);
      const m2 = randomInt(random, 3, 9);
      const k1 = randomInt(random, 2, 2 * m1);
      const k2 = randomInt(random, 2, 2 * m2);
      if (k1 % m1 !== 0 && k2 % m2 !== 0 && k1 * m2 !== k2 * m1) return { k1, m1, k2, m2 };
    } else if (random() < 0.3) {
      const m1 = randomInt(random, 3, 9);
      const k1 = drawNonMultiple(random, m1, 2, 3 * m1);
      const times = randomInt(random, 2, 3);
      return { k1, m1, k2: k1 * times, m2: m1 * times };
    } else {
      const m1 = randomInt(random, 4, 12);
      const m2 = randomInt(random, 4, 12);
      const k1 = randomInt(random, 2, 3 * m1);
      const k2 = randomInt(random, 2, 3 * m2);
      if (k1 % m1 !== 0 && k2 % m2 !== 0 && k1 * m2 !== k2 * m1 && Math.abs(k1 * m2 - k2 * m1) <= 3 * Math.max(m1, m2)) return { k1, m1, k2, m2 };
    }
  }
  return { k1: 3, m1: 5, k2: 4, m2: 5 };
}

export function assertSoundCompare(spec: CompareSpec): void {
  for (const value of [spec.k1, spec.m1, spec.k2, spec.m2]) if (!Number.isInteger(value) || value < 1) throw new Error('compare: whole numbers');
  if (spec.m1 < 2 || spec.m2 < 2) throw new Error('compare: a divisor of at least 2');
  if (spec.k1 * spec.m2 === spec.k2 * spec.m1 && gcd(spec.k1, spec.m1) === 1 && gcd(spec.k2, spec.m2) === 1) throw new Error('compare: two different fractions are never equal');
}

export function compareSign(spec: CompareSpec): '<' | '=' | '>' {
  const result = compare(frac(spec.k1, spec.m1), frac(spec.k2, spec.m2));
  return result < 0 ? '<' : result > 0 ? '>' : '=';
}

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec);
  const answer = compareSign(spec);
  return makeQuestion({
    id: `g6qc-${index}`,
    prompt: `compare ${spec.k1} ${spec.m1} ${spec.k2} ${spec.m2}`,
    answer,
    options: ['<', '=', '>'],
    payload: {
      promptKey: `${NS}.prompt.compare`,
      math: `${spec.k1} ÷ ${spec.m1} ? ${spec.k2} ÷ ${spec.m2}`,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'sign',
      explainKey: `${NS}.explain.compare`,
    },
  });
});

/* ---------------------------------------------------------------- sharing stories */

export const STORY_THINGS = ['juice', 'flour', 'cord'] as const;
export type StoryThing = (typeof STORY_THINGS)[number];

export interface StorySpec extends DivisionSpec {
  thing: StoryThing;
  /** Hard level: how many of the equal parts are taken together; 1 means one part (not asked). */
  parts: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const thing = pick(random, STORY_THINGS);
  if (difficulty === 'basic') {
    const m = randomInt(random, 3, 8);
    return { thing, m, k: randomInt(random, 2, m - 1), parts: 1 };
  }
  if (difficulty === 'intermediate') {
    const m = randomInt(random, 3, 9);
    return { thing, m, k: drawNonMultiple(random, m, m + 1, 4 * m), parts: 1 };
  }
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const m = randomInt(random, 4, 10);
    const k = drawNonMultiple(random, m, 3, 3 * m);
    const parts = randomInt(random, 2, m - 1);
    if ((parts * k) % m !== 0) return { thing, m, k, parts };
  }
  return { thing, m: 5, k: 7, parts: 2 };
}

export function assertSoundStory(spec: StorySpec): void {
  assertDivision(spec, 'story');
  if (spec.parts < 1 || spec.parts >= spec.m) throw new Error('story: parts must be fewer than the equal parts');
  if (spec.parts > 1 && (spec.parts * spec.k) % spec.m === 0) throw new Error('story: the total of several parts must not be a whole number');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { k, m, thing, parts } = spec;
  const id = `g6qt-${index}`;
  if (parts > 1) {
    return fractionEntry({
      id,
      prompt: `story2 ${thing} ${k} ${m} ${parts}`,
      value: frac(parts * k, m),
      payload: { promptKey: `${NS}.prompt.story2.${thing}`, promptParams: { k, m, t: parts }, visual: { kind: 'none' }, explainKey: `${NS}.explain.story2` },
    });
  }
  const payload = { promptKey: `${NS}.prompt.story.${thing}`, promptParams: { k, m }, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.story` };
  if (difficulty === 'basic') {
    return fractionChoice({ id, prompt: `story ${thing} ${k} ${m}`, answer: frac(k, m), slips: [frac(m, k), frac(1, m), frac(k, k + m), frac(m - k, m)], form: 'asIs', random, payload });
  }
  return fractionEntry({ id, prompt: `story ${thing} ${k} ${m}`, value: frac(k, m), payload });
});

/* ---------------------------------------------------------------- activities */

export const QUOTIENT_SKILLS = {
  share: 'g6QuotShare',
  write: 'g6QuotWrite',
  mixed: 'g6QuotMixed',
  compare: 'g6QuotCompare',
  story: 'g6QuotStory',
} as const;

export const quotientActivities = [
  createG6Activity(QUOTIENT_SKILLS.share, `${NS}.skills.${QUOTIENT_SKILLS.share}`, shareBuilder),
  createG6Activity(QUOTIENT_SKILLS.write, `${NS}.skills.${QUOTIENT_SKILLS.write}`, writeBuilder),
  createG6Activity(QUOTIENT_SKILLS.mixed, `${NS}.skills.${QUOTIENT_SKILLS.mixed}`, mixedBuilder),
  createG6Activity(QUOTIENT_SKILLS.compare, `${NS}.skills.${QUOTIENT_SKILLS.compare}`, compareBuilder),
  createG6Activity(QUOTIENT_SKILLS.story, `${NS}.skills.${QUOTIENT_SKILLS.story}`, storyBuilder),
];
