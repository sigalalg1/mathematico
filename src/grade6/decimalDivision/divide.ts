import { builderFor, createG6Activity, decimalAnswer, NS as ROOT, pick, placesOf, randomInt, showPlaces, showUnits, textQuestion, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6DecimalDivide`: dividing decimal numbers. A decimal by a whole number, a whole number or a decimal by a decimal
 * ("how many times does it fit"), moving the point in both numbers, comparing a quotient with the number divided, and short
 * stories. Every number is a whole number of thousandths, so no floating point value ever decides an answer.
 */

const NS = `${ROOT}.divide`;

const places = placesOf;

/* ---------------------------------------------------------------- a decimal divided by a whole number */

export interface WholeSpec {
  /** The dividend, the whole-number divisor and the quotient, thousandths (the divisor is a plain number). */
  units: number;
  n: number;
  q: number;
}

export function generateWhole(difficulty: G6Difficulty, random: RandomSource): WholeSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (difficulty === 'basic') {
      const tenths = randomInt(random, 2, 60);
      if (tenths % 10 === 0) continue;
      const n = randomInt(random, 2, 9);
      return { units: tenths * 100 * n, n, q: tenths * 100 };
    }
    if (difficulty === 'intermediate') {
      const hundredths = randomInt(random, 12, 600);
      if (hundredths % 10 === 0) continue;
      const n = randomInt(random, 2, 12);
      return { units: hundredths * 10 * n, n, q: hundredths * 10 };
    }
    const q = randomInt(random, 5, 4999);
    if (q % 10 === 0) continue;
    const n = randomInt(random, 2, 9);
    if ((q * n) % 10 === 0) return { units: q * n, n, q };
  }
  return { units: 300, n: 4, q: 75 };
}

export function assertSoundWhole(spec: WholeSpec, difficulty?: G6Difficulty): void {
  const { units, n, q } = spec;
  if (!Number.isInteger(units) || !Number.isInteger(q) || n < 2 || q * n !== units) throw new Error('whole: the quotient times the divisor is the dividend, exactly');
  if (q % UNITS === 0) throw new Error('whole: the quotient is not a whole number');
  if (difficulty === 'basic' && (places(units) > 1 || places(q) !== 1)) throw new Error('whole: tenths at the basic level');
  if (difficulty === 'intermediate' && (places(units) > 2 || places(q) !== 2)) throw new Error('whole: hundredths at the intermediate level');
  if (difficulty === 'hard' && (places(units) > 2 || places(q) !== 3)) throw new Error('whole: thousandths in the quotient at the hard level, from a dividend of at most two places');
}

export const wholeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateWhole(difficulty, random);
  assertSoundWhole(spec, difficulty);
  const { units, n, q } = spec;
  return decimalAnswer({
    id: `g6dw-${index}`,
    prompt: `whole ${showUnits(units)} ${n}`,
    units: q,
    slips: [q * 10, q % 10 === 0 ? q / 10 : -1, units - n * UNITS, q + UNITS, q - 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.whole`, math: `${showUnits(units)} ÷ ${n} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.whole` },
  });
});

/* ---------------------------------------------------------------- dividing by a decimal: how many times does it fit */

export interface ByDecimalSpec {
  /** The dividend, the divisor and the quotient, thousandths. */
  units: number;
  d: number;
  q: number;
}

export function generateByDecimal(difficulty: G6Difficulty, random: RandomSource): ByDecimalSpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (difficulty === 'basic') {
      const d = pick(random, [100, 200, 250, 500]);
      const k = randomInt(random, 2, 20);
      return { units: k * d, d, q: k * UNITS };
    }
    if (difficulty === 'intermediate') {
      const d = pick(random, [300, 400, 600, 700, 800, 150, 350, 450, 750, 120, 240, 360]);
      const k = randomInt(random, 3, 30);
      return { units: k * d, d, q: k * UNITS };
    }
    const d = randomInt(random, 5, 199) * 5;
    if (d % 100 === 0 || d >= 1000) continue;
    const t = randomInt(random, 11, 80);
    if (t % 10 === 0 || (t * d) % 10 !== 0) continue;
    return { units: (t * d) / 10, d, q: t * 100 };
  }
  return { units: 1500, d: 250, q: 6000 };
}

export function assertSoundByDecimal(spec: ByDecimalSpec, difficulty?: G6Difficulty): void {
  const { units, d, q } = spec;
  if (!Number.isInteger(units) || d <= 0 || d >= UNITS * 10 || units * UNITS !== q * d) throw new Error('byDecimal: the quotient times the divisor is the dividend, exactly');
  if (units % 1 !== 0 || places(units) > 3) throw new Error('byDecimal: at most three places');
  if (difficulty !== 'hard' && q % UNITS !== 0) throw new Error('byDecimal: a whole number of times at the first two levels');
  if (difficulty === 'hard' && places(q) !== 1) throw new Error('byDecimal: one place in the quotient at the hard level');
  if (d % UNITS === 0) throw new Error('byDecimal: the divisor is a decimal');
}

export const byDecimalBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateByDecimal(difficulty, random);
  assertSoundByDecimal(spec, difficulty);
  const { units, d, q } = spec;
  const k = q;
  return decimalAnswer({
    id: `g6dd-${index}`,
    prompt: `bydecimal ${showUnits(units)} ${showUnits(d)}`,
    units: q,
    slips: [k * 10, k % 10 === 0 ? k / 10 : -1, Math.round(units / UNITS) * UNITS, k + UNITS, k - UNITS, Math.floor(units / d) * UNITS * 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: difficulty === 'hard' ? `${NS}.prompt.byDecimalPart` : `${NS}.prompt.byDecimal`, math: `${showUnits(units)} ÷ ${showUnits(d)} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.byDecimal` },
  });
});

/* ---------------------------------------------------------------- moving the point in both numbers */

export interface FamilySpec {
  /** The dividend and divisor, thousandths. `k` is how many places the point moves (the places of the divisor). */
  units: number;
  d: number;
  k: number;
}

export function generateFamily(difficulty: G6Difficulty, random: RandomSource): FamilySpec {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    if (difficulty === 'basic') {
      const tenths = randomInt(random, 11, 99);
      if (tenths % 10 === 0) continue;
      return { units: tenths * 100, d: randomInt(random, 2, 9) * 100, k: 1 };
    }
    if (difficulty === 'intermediate') {
      const hundredths = randomInt(random, 11, 999);
      if (hundredths % 10 === 0) continue;
      return { units: hundredths * 10, d: randomInt(random, 2, 9) * 100, k: 1 };
    }
    const d = randomInt(random, 11, 99) * 10;
    if (d % 100 === 0) continue;
    const units = randomInt(random, 101, 9999);
    if (units % 10 !== 0) return { units, d, k: 2 };
  }
  return { units: 4500, d: 150, k: 2 };
}

export function assertSoundFamily(spec: FamilySpec, difficulty?: G6Difficulty): void {
  const { units, d, k } = spec;
  if (places(d) !== k) throw new Error('family: the point moves as many places as the divisor has');
  if ((d * 10 ** k) % UNITS !== 0) throw new Error('family: the divisor becomes a whole number');
  if (difficulty === 'basic' && places(units) !== 1) throw new Error('family: one place in the dividend at the basic level');
  if (difficulty === 'intermediate' && places(units) !== 2) throw new Error('family: two places in the dividend at the intermediate level');
}

export const familyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateFamily(difficulty, random);
  assertSoundFamily(spec, difficulty);
  const { units, d, k } = spec;
  const answer = units * 10 ** k;
  const divisor = (d * 10 ** k) / UNITS;
  return decimalAnswer({
    id: `g6df-${index}`,
    prompt: `family ${showUnits(units)} ${showUnits(d)}`,
    units: answer,
    slips: [answer * 10, answer % 10 === 0 ? answer / 10 : -1, units * 10 ** (k === 1 ? 2 : 1), units, divisor * UNITS],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.family`, promptParams: { k: k === 1 ? 10 : 100 }, math: `${showUnits(units)} ÷ ${showUnits(d)} = ? ÷ ${divisor}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.family` },
  });
});

/* ---------------------------------------------------------------- is the quotient larger or smaller than the dividend */

export interface CompareSpec {
  /** The number divided and the divisor, thousandths. */
  units: number;
  d: number;
}

/** `>` when the quotient is larger than the number divided (a divisor below 1), `=` for a divisor of 1, `<` for a divisor above 1. */
export function quotientSign(spec: CompareSpec): '<' | '=' | '>' {
  return spec.d < UNITS ? '>' : spec.d === UNITS ? '=' : '<';
}

export function generateCompare(difficulty: G6Difficulty, random: RandomSource): CompareSpec {
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (difficulty === 'basic') {
      const d = pick(random, [100, 200, 250, 500, 800, 1500, 2000, 2500, 3000, 4000]);
      return { units: randomInt(random, 2, 60) * UNITS, d };
    }
    if (difficulty === 'intermediate') {
      const d = pick(random, [100, 250, 500, 750, 1000, 1000, 1200, 1500, 2500, 3500]);
      return { units: randomInt(random, 12, 600) * 100, d };
    }
    const d = pick(random, [900, 950, 980, 990, 1000, 1000, 1010, 1020, 1050, 1100]);
    const units = randomInt(random, 101, 9999);
    if (units % 10 !== 0) return { units, d };
  }
  return { units: 24000, d: 500 };
}

export function assertSoundCompare(spec: CompareSpec, difficulty?: G6Difficulty): void {
  if (spec.units <= 0 || spec.d <= 0) throw new Error('compare: positive numbers');
  if (difficulty === 'basic' && spec.d === UNITS) throw new Error('compare: the basic level never divides by 1');
}

export const compareBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateCompare(difficulty, random);
  assertSoundCompare(spec, difficulty);
  const left = showUnits(spec.units);
  const divisor = showPlaces(spec.d, 1);
  return textQuestion({
    id: `g6dp-${index}`,
    prompt: `compare ${left} ${divisor}`,
    answer: quotientSign(spec),
    options: ['<', '=', '>'],
    payload: { promptKey: `${NS}.prompt.compare`, math: `${left} ÷ ${divisor} ○ ${left}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'sign', explainKey: `${NS}.explain.compare` },
  });
});

/* ---------------------------------------------------------------- stories */

export const SHARE_SCENES = ['jars', 'laps'] as const;
export const CUT_SCENES = ['rope', 'pipe'] as const;
export type StoryScene = (typeof SHARE_SCENES)[number] | (typeof CUT_SCENES)[number];

export interface StorySpec {
  kind: 'share' | 'cut';
  scene: StoryScene;
  /** The total amount, thousandths; `n` is the number of equal shares (share) or `d` the size of one piece, thousandths (cut). */
  units: number;
  n: number;
  d: number;
  /** The answer, thousandths. */
  answer: number;
}

export function generateStory(difficulty: G6Difficulty, random: RandomSource): StorySpec {
  const kind: StorySpec['kind'] = difficulty === 'basic' ? 'share' : random() < 0.5 ? 'share' : 'cut';
  if (kind === 'share') {
    const whole = generateWhole(difficulty, random);
    return { kind, scene: pick(random, SHARE_SCENES), units: whole.units, n: whole.n, d: 0, answer: whole.q };
  }
  const by = generateByDecimal(difficulty === 'hard' ? 'intermediate' : difficulty, random);
  return { kind, scene: pick(random, CUT_SCENES), units: by.units, n: 0, d: by.d, answer: by.q };
}

export function assertSoundStory(spec: StorySpec): void {
  if (spec.kind === 'share') {
    if (spec.n < 2 || spec.answer * spec.n !== spec.units) throw new Error('story: the shares times their number is the total');
  } else if (spec.d <= 0 || spec.answer * spec.d !== spec.units * UNITS) throw new Error('story: the pieces times their size is the total');
}

export const storyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateStory(difficulty, random);
  assertSoundStory(spec);
  const { kind, scene, units, n, d, answer } = spec;
  const total = showUnits(units);
  return decimalAnswer({
    id: `g6dt-${index}`,
    prompt: `story ${scene} ${total} ${kind === 'share' ? n : showUnits(d)}`,
    units: answer,
    slips: kind === 'share' ? [answer * 10, answer % 10 === 0 ? answer / 10 : -1, units - n * UNITS, answer + 10] : [answer * 10, answer % 10 === 0 ? answer / 10 : -1, Math.round(units / UNITS) * UNITS, answer + UNITS],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.story.${scene}`, promptParams: kind === 'share' ? { total, n } : { total, part: showUnits(d) }, visual: { kind: 'none' }, explainKey: `${NS}.explain.${kind === 'share' ? 'storyShare' : 'storyCut'}` },
  });
});

/* ---------------------------------------------------------------- activities */

export const DIVIDE_SKILLS = {
  whole: 'g6DdWhole',
  byDecimal: 'g6DdByDecimal',
  family: 'g6DdFamily',
  compare: 'g6DdCompare',
  story: 'g6DdStory',
} as const;

export const divideActivities = [
  createG6Activity(DIVIDE_SKILLS.whole, `${NS}.skills.${DIVIDE_SKILLS.whole}`, wholeBuilder),
  createG6Activity(DIVIDE_SKILLS.byDecimal, `${NS}.skills.${DIVIDE_SKILLS.byDecimal}`, byDecimalBuilder),
  createG6Activity(DIVIDE_SKILLS.family, `${NS}.skills.${DIVIDE_SKILLS.family}`, familyBuilder),
  createG6Activity(DIVIDE_SKILLS.compare, `${NS}.skills.${DIVIDE_SKILLS.compare}`, compareBuilder),
  createG6Activity(DIVIDE_SKILLS.story, `${NS}.skills.${DIVIDE_SKILLS.story}`, storyBuilder),
];
