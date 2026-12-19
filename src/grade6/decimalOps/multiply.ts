import { builderFor, createG6Activity, decimalAnswer, fmtUnits, isTypable, makeChoice, randomInt, shuffledOptions, showUnits, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6DecimalMultiply`: multiplying decimal numbers. A decimal times a whole number, a decimal times a decimal, the
 * point placed from the whole-number product, and choosing the product with the point in the right place. A decimal is an
 * integer `int` with `places` digits after the point; the factors never have more than three places in all, so the product
 * is always an exact number of thousandths.
 */

export const NS = 'grade6DecimalOps.multiply';

export interface Dec {
  int: number;
  places: number;
}

/** The decimal in thousandths. */
export const unitsOfDec = (d: Dec): number => d.int * 10 ** (3 - d.places);
export const textOfDec = (d: Dec): string => fmtUnits(unitsOfDec(d), d.places);

/** The product in thousandths, or null when the factors have more than three places in all. */
export function productOf(a: Dec, b: Dec): number | null {
  const places = a.places + b.places;
  return places <= 3 ? a.int * b.int * 10 ** (3 - places) : null;
}

/** A decimal with `places` places whose last digit is not zero (so the point cannot be dropped). */
function drawDec(random: RandomSource, places: number, lo: number, hi: number): Dec {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const int = randomInt(random, lo, hi);
    if (places === 0 || int % 10 !== 0) return { int, places };
  }
  return { int: lo + 1, places };
}

const sound = (d: Dec, lo = 1): void => {
  if (!Number.isInteger(d.int) || d.int < lo || d.places < 0 || d.places > 3) throw new Error('decimal: an integer of digits and 0 to 3 places');
};

/* ---------------------------------------------------------------- a decimal times a whole number */

export interface WholeSpec {
  a: Dec;
  n: number;
}

export function generateWhole(difficulty: G6Difficulty, random: RandomSource): WholeSpec {
  if (difficulty === 'basic') return { a: drawDec(random, 1, 11, 49), n: randomInt(random, 2, 9) };
  if (difficulty === 'intermediate') return { a: drawDec(random, randomInt(random, 1, 2), 11, 199), n: randomInt(random, 3, 20) };
  return { a: drawDec(random, randomInt(random, 2, 3), 101, 999), n: randomInt(random, 6, 25) };
}

export function assertSoundWhole(spec: WholeSpec): void {
  sound(spec.a);
  if (spec.a.places < 1 || spec.a.int % 10 === 0) throw new Error('whole: a decimal with a last digit that is not zero');
  if (!Number.isInteger(spec.n) || spec.n < 2) throw new Error('whole: a whole number of at least 2');
}

export const wholeBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateWhole(difficulty, random);
  assertSoundWhole(spec);
  const { a, n } = spec;
  const product = unitsOfDec(a) * n;
  return decimalAnswer({
    id: `g6dmw-${index}`,
    prompt: `whole ${textOfDec(a)} ${n}`,
    units: product,
    slips: [product * 10, product / 10, a.int * n * UNITS, unitsOfDec(a) + n * UNITS, product * 100, product / 100],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.whole`, math: `${textOfDec(a)} × ${n} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.whole`, explainParams: { int: a.int, n, places: a.places } },
  });
});

/* ---------------------------------------------------------------- a decimal times a decimal */

export interface DecimalsSpec {
  a: Dec;
  b: Dec;
}

export function generateDecimals(difficulty: G6Difficulty, random: RandomSource): DecimalsSpec {
  if (difficulty === 'basic') return { a: drawDec(random, 1, 2, 9), b: drawDec(random, 1, 2, 9) };
  if (difficulty === 'intermediate') return { a: drawDec(random, 1, 11, 99), b: drawDec(random, 1, randomInt(random, 2, 99), 99) };
  const flip = random() < 0.5;
  const long = drawDec(random, 2, 11, 99);
  const short = drawDec(random, 1, 12, 49);
  return flip ? { a: long, b: short } : { a: short, b: long };
}

export function assertSoundDecimals(spec: DecimalsSpec, difficulty?: G6Difficulty): void {
  sound(spec.a);
  sound(spec.b);
  if (spec.a.places < 1 || spec.b.places < 1 || spec.a.int % 10 === 0 || spec.b.int % 10 === 0) throw new Error('decimals: two decimals with last digits that are not zero');
  if (productOf(spec.a, spec.b) === null) throw new Error('decimals: at most three places in all');
  if (difficulty === 'hard' && spec.a.places + spec.b.places !== 3) throw new Error('decimals: the hard level has three places in all');
}

export const decimalsBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateDecimals(difficulty, random);
  assertSoundDecimals(spec, difficulty);
  const { a, b } = spec;
  const product = productOf(a, b)!;
  const places = a.places + b.places;
  return decimalAnswer({
    id: `g6dmd-${index}`,
    prompt: `decimals ${textOfDec(a)} ${textOfDec(b)}`,
    units: product,
    slips: [product * 10, product / 10, product * 100, product / 100],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.decimals`, math: `${textOfDec(a)} × ${textOfDec(b)} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.decimals`, explainParams: { places, int: a.int * b.int } },
  });
});

/* ---------------------------------------------------------------- the same digits: place the point */

export interface FamilySpec {
  a: Dec;
  b: Dec;
}

export function generateFamily(difficulty: G6Difficulty, random: RandomSource): FamilySpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    if (difficulty === 'basic') return { a: { int: randomInt(random, 2, 9), places: 1 }, b: { int: randomInt(random, 2, 9), places: 1 } };
    if (difficulty === 'intermediate') {
      const spec = { a: { int: randomInt(random, 11, 49), places: randomInt(random, 0, 2) }, b: { int: randomInt(random, 2, 9), places: randomInt(random, 0, 1) } };
      if (spec.a.places + spec.b.places >= 1 && spec.a.places + spec.b.places <= 3) return spec;
    } else {
      const spec = { a: { int: randomInt(random, 12, 49), places: randomInt(random, 1, 3) }, b: { int: randomInt(random, 12, 49), places: randomInt(random, 0, 2) } };
      if (spec.a.places + spec.b.places >= 2 && spec.a.places + spec.b.places <= 3) return spec;
    }
  }
  return { a: { int: 12, places: 1 }, b: { int: 34, places: 1 } };
}

export function assertSoundFamily(spec: FamilySpec): void {
  sound(spec.a, 2);
  sound(spec.b, 2);
  if (spec.a.places + spec.b.places < 1 || productOf(spec.a, spec.b) === null) throw new Error('family: the factors must move the point, by at most three places in all');
}

export const familyBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateFamily(difficulty, random);
  assertSoundFamily(spec);
  const { a, b } = spec;
  const product = productOf(a, b)!;
  const places = a.places + b.places;
  return decimalAnswer({
    id: `g6dmf-${index}`,
    prompt: `family ${textOfDec(a)} ${textOfDec(b)}`,
    units: product,
    slips: [product * 10, product / 10, a.int * b.int * UNITS, product * 100, product / 100],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: {
      promptKey: `${NS}.prompt.family`,
      math: `${a.int} × ${b.int} = ${a.int * b.int}`,
      math2: `${textOfDec(a)} × ${textOfDec(b)} = ?`,
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.family`,
      explainParams: { places },
    },
  });
});

/* ---------------------------------------------------------------- choose the product with the point in the right place */

export interface EstimateSpec {
  a: Dec;
  b: Dec;
}

export function generateEstimate(difficulty: G6Difficulty, random: RandomSource): EstimateSpec {
  if (difficulty === 'basic') return { a: drawDec(random, 1, 21, 99), b: { int: randomInt(random, 2, 9), places: 0 } };
  if (difficulty === 'intermediate') return { a: drawDec(random, 1, 12, 99), b: drawDec(random, 1, 12, 99) };
  return randomInt(random, 0, 1) === 0 ? { a: drawDec(random, 2, 12, 99), b: drawDec(random, 1, 12, 59) } : { a: drawDec(random, 1, 12, 59), b: drawDec(random, 2, 12, 99) };
}

export function assertSoundEstimate(spec: EstimateSpec): void {
  sound(spec.a);
  sound(spec.b, 2);
  if (productOf(spec.a, spec.b) === null) throw new Error('estimate: at most three places in all');
  if (spec.a.places < 1 || spec.a.int % 10 === 0) throw new Error('estimate: the first factor is a decimal with a last digit that is not zero');
}

export const estimateBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateEstimate(difficulty, random);
  assertSoundEstimate(spec);
  const { a, b } = spec;
  const product = productOf(a, b)!;
  const answer = showUnits(product);
  const wrong: string[] = [];
  for (const candidate of [product * 10, product / 10, product * 100, product / 100, product * 1000]) {
    const text = isTypable(candidate) ? showUnits(candidate) : '';
    if (text && text !== answer && !wrong.includes(text) && wrong.length < 3) wrong.push(text);
  }
  return makeChoice({
    id: `g6dme-${index}`,
    prompt: `estimate ${textOfDec(a)} ${textOfDec(b)}`,
    answer,
    options: shuffledOptions(answer, wrong, random),
    payload: { promptKey: `${NS}.prompt.estimate`, math: `${textOfDec(a)} × ${textOfDec(b)}`, visual: { kind: 'none' }, explainKey: `${NS}.explain.estimate` },
  });
});

/* ---------------------------------------------------------------- activities */

export const MULTIPLY_SKILLS = {
  whole: 'g6DmWhole',
  decimals: 'g6DmDecimals',
  family: 'g6DmFamily',
  estimate: 'g6DmEstimate',
} as const;

export const multiplyActivities = [
  createG6Activity(MULTIPLY_SKILLS.whole, `${NS}.skills.${MULTIPLY_SKILLS.whole}`, wholeBuilder),
  createG6Activity(MULTIPLY_SKILLS.decimals, `${NS}.skills.${MULTIPLY_SKILLS.decimals}`, decimalsBuilder),
  createG6Activity(MULTIPLY_SKILLS.family, `${NS}.skills.${MULTIPLY_SKILLS.family}`, familyBuilder),
  createG6Activity(MULTIPLY_SKILLS.estimate, `${NS}.skills.${MULTIPLY_SKILLS.estimate}`, estimateBuilder),
];
