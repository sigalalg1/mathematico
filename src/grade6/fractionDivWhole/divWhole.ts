import { fmtFrac, fmtMixed, frac, fromMixed, gcd, type Frac } from '../../grade5/fractions/frac';
import { builderFor, createG6Activity, fractionChoice, fractionEntry, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6FractionDivWhole`: dividing a fraction by a whole number, and a whole number by a fraction. Sharing a part of a
 * litre, `a/b ÷ n` as `a/b × 1/n`, how many unit fractions fit in a whole number, the missing factor and the multiplication
 * that checks a division, and short stories. All numbers come from the generators; every question has one exact answer.
 */

const NS = 'grade6DivWhole.divWhole';

/** `p ÷ n` for a fraction p and a whole number n: the numerator stays, the denominator is multiplied by n. */
export const divideBy = (p: Frac, n: number): Frac => ({ n: p.n, d: p.d * n });

/** `n ÷ p`: the whole number times the upside-down fraction. */
export const wholeDividedBy = (n: number, p: Frac): Frac => ({ n: n * p.d, d: p.n });

/* ---------------------------------------------------------------- sharing a jug of a/b litre */

export interface ShareSpec {
  a: number;
  b: number;
  n: number;
}

export function generateShare(difficulty: G6Difficulty, random: RandomSource): ShareSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const n = randomInt(random, 2, 3);
      const b = randomInt(random, 4, 8);
      const a = n * randomInt(random, 1, Math.floor((b - 1) / n));
      if (a >= n && a < b) return { a, b, n };
    } else if (difficulty === 'intermediate') {
      const n = randomInt(random, 2, 6);
      const b = randomInt(random, 3, 8);
      const a = randomInt(random, 2, b - 1);
      if (a % n !== 0) return { a, b, n };
    } else {
      const n = randomInt(random, 3, 9);
      const b = randomInt(random, 5, 12);
      const a = randomInt(random, 2, b - 1);
      if (a % n !== 0 && gcd(a, n) > 1) return { a, b, n };
    }
  }
  return { a: 3, b: 5, n: 2 };
}

export function assertSoundShare(spec: ShareSpec): void {
  const { a, b, n } = spec;
  if (![a, b, n].every(Number.isInteger) || a < 1 || a >= b || n < 2) throw new Error('share: a proper fraction and a whole number of at least 2');
}

export const shareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateShare(difficulty, random);
  assertSoundShare(spec);
  const { a, b, n } = spec;
  const value = divideBy(frac(a, b), n);
  const id = `g6dws-${index}`;
  const math = `${fmtFrac(frac(a, b))} ÷ ${n} = ?`;
  const prompt = `share ${a} ${b} ${n}`;
  if (difficulty === 'basic') {
    return fractionChoice({
      id,
      prompt,
      answer: value,
      slips: [frac(a, b), frac(a / n, b * n), frac(a * n, b), frac(a, b + n), frac(a + n, b)],
      form: 'simplest',
      random,
      payload: { promptKey: `${NS}.prompt.share`, promptParams: { n }, math, visual: { kind: 'jug', parts: b, level: a }, explainKey: `${NS}.explain.share` },
    });
  }
  return fractionEntry({
    id,
    prompt,
    value,
    simplest: difficulty === 'hard',
    payload: {
      promptKey: difficulty === 'hard' ? `${NS}.prompt.shareSimplest` : `${NS}.prompt.share`,
      promptParams: { n },
      math,
      visual: difficulty === 'hard' ? { kind: 'none' } : { kind: 'jug', parts: b, level: a },
      explainKey: `${NS}.explain.share`,
    },
  });
});

/* ---------------------------------------------------------------- a fraction (or a mixed number) divided by a whole number */

export interface ComputeSpec {
  w: number;
  a: number;
  b: number;
  n: number;
}

export function generateCompute(difficulty: G6Difficulty, random: RandomSource): ComputeSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') return { w: 0, a: 1, b: randomInt(random, 2, 8), n: randomInt(random, 2, 5) };
    if (difficulty === 'intermediate') {
      const b = randomInt(random, 3, 10);
      const a = randomInt(random, 2, b - 1);
      if (gcd(a, b) === 1) return { w: 0, a, b, n: randomInt(random, 2, 9) };
    } else {
      const b = randomInt(random, 3, 9);
      const a = randomInt(random, 1, b - 1);
      const n = randomInt(random, 2, 8);
      if (gcd(a, b) === 1) return { w: randomInt(random, 1, 6), a, b, n };
    }
  }
  return { w: 0, a: 1, b: 4, n: 3 };
}

export function assertSoundCompute(spec: ComputeSpec): void {
  const { w, a, b, n } = spec;
  if (![w, a, b, n].every(Number.isInteger) || w < 0 || a < 1 || a >= b || n < 2) throw new Error('compute: a fraction (with a whole part or not) divided by a whole number of at least 2');
}

export const computeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompute(difficulty, random);
  assertSoundCompute(spec);
  const { w, a, b, n } = spec;
  const dividend = fromMixed({ w, n: a, d: b });
  const value = divideBy(dividend, n);
  const shown = fmtMixed({ w, n: a, d: b });
  const id = `g6dwc-${index}`;
  const prompt = `compute ${shown} ${n}`;
  const math = `${shown} ÷ ${n} = ?`;
  if (difficulty === 'basic') {
    return fractionChoice({
      id,
      prompt,
      answer: value,
      slips: [frac(1, b), frac(n, b), frac(1, b + n), frac(1, b * n * n), frac(n + 1, b * n)],
      form: 'simplest',
      random,
      payload: { promptKey: `${NS}.prompt.compute`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
    });
  }
  return fractionEntry({
    id,
    prompt,
    value,
    simplest: difficulty === 'hard',
    payload: { promptKey: difficulty === 'hard' ? `${NS}.prompt.computeSimplest` : `${NS}.prompt.compute`, math, visual: { kind: 'none' }, explainKey: `${NS}.explain.compute` },
  });
});

/* ---------------------------------------------------------------- how many fractions fit in a whole number */

export interface HowManySpec {
  n: number;
  a: number;
  b: number;
}

export function generateHowMany(difficulty: G6Difficulty, random: RandomSource): HowManySpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') return { n: randomInt(random, 2, 6), a: 1, b: randomInt(random, 2, 6) };
    const a = randomInt(random, 2, difficulty === 'hard' ? 7 : 5);
    const b = randomInt(random, a + 1, a + (difficulty === 'hard' ? 6 : 4));
    if (gcd(a, b) !== 1) continue;
    if (difficulty === 'intermediate') return { a, b, n: a * randomInt(random, 1, 6) };
    const n = randomInt(random, 2, 12);
    if (n % a !== 0) return { a, b, n };
  }
  return { n: 3, a: 2, b: 5 };
}

export function assertSoundHowMany(spec: HowManySpec, difficulty: G6Difficulty): void {
  const { n, a, b } = spec;
  if (![n, a, b].every(Number.isInteger) || n < 2 || a < 1 || a >= b) throw new Error('howMany: a whole number divided by a proper fraction');
  if (difficulty !== 'hard' && (n * b) % a !== 0) throw new Error('howMany: the number of pieces is a whole number below the hard level');
  if (difficulty === 'hard' && (n * b) % a === 0) throw new Error('howMany: the hard level has a part of a piece left');
}

export const howManyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateHowMany(difficulty, random);
  assertSoundHowMany(spec, difficulty);
  const { n, a, b } = spec;
  const piece = fmtFrac(frac(a, b));
  const id = `g6dwh-${index}`;
  const prompt = `howMany ${n} ${a} ${b}`;
  const payload = { promptKey: `${NS}.prompt.howMany`, math: `${n} ÷ ${piece} = ?`, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.howMany` };
  if (difficulty === 'hard') {
    return fractionEntry({ id, prompt, value: wholeDividedBy(n, frac(a, b)), simplest: true, payload: { ...payload, promptKey: `${NS}.prompt.howManySimplest` } });
  }
  const count = (n * b) / a;
  return numericQuestion({
    id,
    prompt,
    answer: count,
    wrong: [n * a, n + b, Math.floor((n * a) / b) || n, count + b, Math.max(1, count - 1), n * a * b],
    range: { min: 1, max: 9999 },
    typed: difficulty === 'intermediate',
    random,
    payload,
  });
});

/* ---------------------------------------------------------------- the multiplication that checks a division, and the missing number */

export type InverseKind = 'check' | 'factor' | 'divisor';

export interface InverseSpec {
  kind: InverseKind;
  w: number;
  a: number;
  b: number;
  n: number;
}

export function generateInverse(difficulty: G6Difficulty, random: RandomSource): InverseSpec {
  const kind: InverseKind = difficulty === 'basic' ? 'check' : difficulty === 'intermediate' ? 'factor' : pick(random, ['factor', 'divisor'] as const);
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const b = randomInt(random, 3, difficulty === 'hard' ? 10 : 8);
    const a = randomInt(random, 1, b - 1);
    const n = randomInt(random, 2, difficulty === 'hard' ? 9 : 6);
    if (gcd(a, b) === 1) return { kind, w: difficulty === 'hard' ? randomInt(random, 1, 4) : 0, a, b, n };
  }
  return { kind, w: 0, a: 2, b: 5, n: 3 };
}

export function assertSoundInverse(spec: InverseSpec): void {
  const { w, a, b, n } = spec;
  if (![w, a, b, n].every(Number.isInteger) || w < 0 || a < 1 || a >= b || n < 2) throw new Error('inverse: a fraction and a whole number of at least 2');
}

/** The four equations of a check question: only the first is true (the quotient times the divisor is the dividend). */
export function checkEquations(p: Frac, r: Frac, n: number): { text: string; holds: boolean }[] {
  const f = fmtFrac;
  return [
    { text: `${f(r)} × ${n} = ${f(p)}`, holds: true },
    { text: `${f(r)} ÷ ${n} = ${f(p)}`, holds: false },
    { text: `${f(p)} × ${n} = ${f(r)}`, holds: false },
    { text: `${f(r)} × ${f(p)} = ${n}`, holds: false },
  ];
}

export const inverseBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateInverse(difficulty, random);
  assertSoundInverse(spec);
  const { kind, w, a, b, n } = spec;
  const id = `g6dwi-${index}`;
  const p = fromMixed({ w, n: a, d: b });
  const r = divideBy(p, n);
  if (kind === 'check') {
    const equations = checkEquations(p, r, n);
    const answer = equations[0].text;
    const options = shuffledOptions(answer, equations.slice(1).map((equation) => equation.text), random);
    return makeQuestion({
      id,
      prompt: `check ${fmtFrac(p)} ${n}`,
      answer,
      options,
      payload: { promptKey: `${NS}.prompt.check`, promptParams: { n }, math: `${fmtFrac(p)} ÷ ${n} = ${fmtFrac(r)}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'order', explainKey: `${NS}.explain.check` },
    });
  }
  if (kind === 'factor') {
    return fractionEntry({
      id,
      prompt: `factor ${fmtMixed({ w, n: a, d: b })} ${n}`,
      value: r,
      simplest: difficulty === 'hard',
      payload: { promptKey: `${NS}.prompt.factor`, math: `? × ${n} = ${fmtMixed({ w, n: a, d: b })}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.factor` },
    });
  }
  return numericQuestion({
    id,
    prompt: `divisor ${fmtMixed({ w, n: a, d: b })} ${n}`,
    answer: n,
    wrong: [b, a, n + 1, n * b, Math.max(2, n - 1)],
    range: { min: 2, max: 9999 },
    typed: true,
    random,
    payload: { promptKey: `${NS}.prompt.divisor`, math: `${fmtMixed({ w, n: a, d: b })} ÷ ? = ${fmtFrac(r)}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.divisor` },
  });
});

/* ---------------------------------------------------------------- stories */

export const SHARE_THINGS = ['syrup', 'paint'] as const;
export const CUT_THINGS = ['cable', 'board'] as const;
export type StoryKind = 'share' | 'cut';

export interface StorySpec {
  kind: StoryKind;
  thing: string;
  w: number;
  a: number;
  b: number;
  n: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const cut = difficulty !== 'basic' && random() < 0.5;
    if (!cut) {
      const b = randomInt(random, 2, difficulty === 'hard' ? 9 : 8);
      const a = difficulty === 'basic' ? 1 : randomInt(random, 1, b - 1);
      return { kind: 'share', thing: pick(random, SHARE_THINGS), w: difficulty === 'hard' ? randomInt(random, 1, 4) : 0, a, b, n: randomInt(random, 2, 7) };
    }
    const a = randomInt(random, 2, difficulty === 'hard' ? 7 : 5);
    const b = randomInt(random, a + 1, a + 4);
    if (gcd(a, b) !== 1) continue;
    if (difficulty === 'intermediate') return { kind: 'cut', thing: pick(random, CUT_THINGS), w: 0, a, b, n: a * randomInt(random, 1, 5) };
    const n = randomInt(random, 2, 12);
    if (n % a !== 0) return { kind: 'cut', thing: pick(random, CUT_THINGS), w: 0, a, b, n };
  }
  return { kind: 'share', thing: 'syrup', w: 0, a: 1, b: 2, n: 3 };
}

export function assertSoundStory(spec: StorySpec): void {
  const { kind, w, a, b, n } = spec;
  if (![w, a, b, n].every(Number.isInteger) || a < 1 || a >= b || n < 2 || w < 0) throw new Error('story: a proper fraction and a whole number of at least 2');
  if (kind === 'cut' && w !== 0) throw new Error('story: a cutting story has no whole part');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { kind, thing, w, a, b, n } = spec;
  const id = `g6dwy-${index}`;
  const shown = fmtMixed({ w, n: a, d: b });
  const prompt = `story ${kind} ${thing} ${shown} ${n}`;
  const payload = { promptKey: `${NS}.story.${kind}.${thing}`, promptParams: { f: shown, n }, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.story.${kind}` };
  if (kind === 'share') {
    const value = divideBy(fromMixed({ w, n: a, d: b }), n);
    if (difficulty === 'basic') {
      return fractionChoice({ id, prompt, answer: value, slips: [frac(1, b), frac(n, b), frac(1, b + n), frac(n + 1, b * n)], form: 'simplest', random, payload });
    }
    return fractionEntry({ id, prompt, value, simplest: difficulty === 'hard', payload });
  }
  const value = wholeDividedBy(n, frac(a, b));
  if (difficulty === 'hard') return fractionEntry({ id, prompt, value, simplest: true, payload });
  return numericQuestion({ id, prompt, answer: (n * b) / a, wrong: [n * a, n + b, n * b], range: { min: 1, max: 9999 }, typed: true, random, payload });
});

/* ---------------------------------------------------------------- activities */

export const DIV_WHOLE_SKILLS = {
  share: 'g6DwShare',
  compute: 'g6DwCompute',
  howMany: 'g6DwHowMany',
  inverse: 'g6DwInverse',
  story: 'g6DwStory',
} as const;

export const divWholeActivities = [
  createG6Activity(DIV_WHOLE_SKILLS.share, `${NS}.skills.${DIV_WHOLE_SKILLS.share}`, shareBuilder),
  createG6Activity(DIV_WHOLE_SKILLS.compute, `${NS}.skills.${DIV_WHOLE_SKILLS.compute}`, computeBuilder),
  createG6Activity(DIV_WHOLE_SKILLS.howMany, `${NS}.skills.${DIV_WHOLE_SKILLS.howMany}`, howManyBuilder),
  createG6Activity(DIV_WHOLE_SKILLS.inverse, `${NS}.skills.${DIV_WHOLE_SKILLS.inverse}`, inverseBuilder),
  createG6Activity(DIV_WHOLE_SKILLS.story, `${NS}.skills.${DIV_WHOLE_SKILLS.story}`, storyBuilder),
];
