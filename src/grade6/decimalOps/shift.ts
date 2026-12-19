import { builderFor, createG6Activity, decimalAnswer, isTypable, makeChoice, pick, randomInt, shuffledOptions, showUnits, UNITS, type G6Builder, type G6Difficulty, type RandomSource } from './common';

/**
 * Topic `grade6DecimalShift`: multiplying and dividing a decimal number by 10, 100 and 1,000 by moving the decimal point,
 * changing metric units, and finding the missing factor. Numbers are exact thousandths, so every result is a decimal with at
 * most three places and no division ever leaves a remainder.
 */

export const NS = 'grade6DecimalOps.shift';

const POWERS = [10, 100, 1000] as const;
export type Power = (typeof POWERS)[number];

/** Moves the point: x * 10^k exactly, or null when the result would need more than three decimal places or is too large. */
export function shifted(units: number, power: Power, direction: 'mul' | 'div'): number | null {
  if (direction === 'mul') {
    const out = units * power;
    return isTypable(out) ? out : null;
  }
  return units % power === 0 ? units / power : null;
}

/** A value of the given number of decimal places (0..3), as thousandths; never a multiple of the next whole step so the point really moves. */
function draw(random: RandomSource, places: number, wholeLo: number, wholeHi: number): number {
  const step = 10 ** (3 - places);
  const whole = randomInt(random, wholeLo, wholeHi) * UNITS;
  if (places === 0) return whole;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const tail = randomInt(random, 1, 10 ** places - 1) * step;
    if (tail % (step * 10) !== 0 || places === 1) return whole + tail;
  }
  return whole + step;
}

/* ---------------------------------------------------------------- multiply by 10, 100, 1,000 */

export interface ShiftSpec {
  units: number;
  power: Power;
}

export function generateMul(difficulty: G6Difficulty, random: RandomSource): ShiftSpec {
  if (difficulty === 'basic') return { units: draw(random, 1, 0, 99), power: pick(random, [10, 100] as const) };
  if (difficulty === 'intermediate') return { units: draw(random, randomInt(random, 1, 3), 0, 30), power: pick(random, POWERS) };
  return { units: draw(random, randomInt(random, 2, 3), 0, 99), power: pick(random, [100, 1000] as const) };
}

export function assertSoundMul(spec: ShiftSpec): void {
  if (!Number.isInteger(spec.units) || spec.units <= 0) throw new Error('mul: a positive number of thousandths');
  if (shifted(spec.units, spec.power, 'mul') === null) throw new Error('mul: the result must be typable');
  if (spec.units % UNITS === 0) throw new Error('mul: the number has a decimal part');
}

export const mulBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMul(difficulty, random);
  assertSoundMul(spec);
  const { units, power } = spec;
  const result = shifted(units, power, 'mul')!;
  const zeros = String(power).length - 1;
  return decimalAnswer({
    id: `g6dsm-${index}`,
    prompt: `mul ${showUnits(units)} ${power}`,
    units: result,
    slips: [units / power, result * 10, result / 10, units * (power / 10), units * power * 10],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.mul`, math: `${showUnits(units)} × ${power} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.mul`, explainParams: { zeros } },
  });
});

/* ---------------------------------------------------------------- divide by 10, 100, 1,000 */

export function generateDiv(difficulty: G6Difficulty, random: RandomSource): ShiftSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const power = difficulty === 'basic' ? pick(random, [10, 100] as const) : difficulty === 'intermediate' ? pick(random, POWERS) : pick(random, [100, 1000] as const);
    const maxPlaces = Math.max(0, 3 - (String(power).length - 1));
    const places = difficulty === 'basic' ? Math.min(1, maxPlaces) : randomInt(random, 0, maxPlaces);
    const units = draw(random, places, 1, difficulty === 'hard' ? 999 : 99);
    if (units > 0 && shifted(units, power, 'div') !== null) return { units, power };
  }
  return { units: 45000, power: 100 };
}

export function assertSoundDiv(spec: ShiftSpec): void {
  if (!Number.isInteger(spec.units) || spec.units <= 0) throw new Error('div: a positive number of thousandths');
  if (shifted(spec.units, spec.power, 'div') === null) throw new Error('div: the result must be exact in thousandths');
}

export const divBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateDiv(difficulty, random);
  assertSoundDiv(spec);
  const { units, power } = spec;
  const result = shifted(units, power, 'div')!;
  const zeros = String(power).length - 1;
  return decimalAnswer({
    id: `g6dsd-${index}`,
    prompt: `div ${showUnits(units)} ${power}`,
    units: result,
    slips: [units * power, result * 10, result / 10, units / (power / 10), units / (power * 10), units - power],
    random,
    difficulty,
    typedFrom: 'intermediate',
    payload: { promptKey: `${NS}.prompt.div`, math: `${showUnits(units)} ÷ ${power} = ?`, visual: { kind: 'none' }, explainKey: `${NS}.explain.div`, explainParams: { zeros } },
  });
});

/* ---------------------------------------------------------------- changing units */

export interface UnitPair {
  small: 'mm' | 'cm' | 'm' | 'g' | 'ml';
  big: 'cm' | 'm' | 'km' | 'kg' | 'l';
  factor: Power;
}

export const UNIT_PAIRS: UnitPair[] = [
  { small: 'mm', big: 'cm', factor: 10 },
  { small: 'cm', big: 'm', factor: 100 },
  { small: 'm', big: 'km', factor: 1000 },
  { small: 'g', big: 'kg', factor: 1000 },
  { small: 'ml', big: 'l', factor: 1000 },
];

export interface UnitsSpec {
  pair: UnitPair;
  /** `toSmall`: big units to small ones (multiply); `toBig`: small to big (divide). */
  direction: 'toSmall' | 'toBig';
  /** The given quantity, thousandths of its unit. */
  units: number;
}

export function generateUnits(difficulty: G6Difficulty, random: RandomSource): UnitsSpec {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const pair = pick(random, difficulty === 'basic' ? UNIT_PAIRS.slice(1) : UNIT_PAIRS);
    const direction = pick(random, ['toSmall', 'toBig'] as const);
    const zeros = String(pair.factor).length - 1;
    if (direction === 'toSmall') {
      const places = difficulty === 'basic' ? 1 : randomInt(random, 1, 3);
      const units = draw(random, places, 0, difficulty === 'hard' ? 99 : 20);
      if (units > 0 && shifted(units, pair.factor, 'mul') !== null) return { pair, direction, units };
    } else {
      const places = difficulty === 'basic' ? 0 : randomInt(random, 0, 3 - zeros);
      const units = draw(random, places, 1, difficulty === 'hard' ? 9999 : 999);
      if (shifted(units, pair.factor, 'div') !== null) return { pair, direction, units };
    }
  }
  return { pair: UNIT_PAIRS[1], direction: 'toSmall', units: 2500 };
}

export function assertSoundUnits(spec: UnitsSpec): void {
  const op = spec.direction === 'toSmall' ? 'mul' : 'div';
  if (!Number.isInteger(spec.units) || spec.units <= 0 || shifted(spec.units, spec.pair.factor, op) === null) throw new Error('units: the conversion must be exact');
  if (!UNIT_PAIRS.some((pair) => pair.small === spec.pair.small && pair.big === spec.pair.big && pair.factor === spec.pair.factor)) throw new Error('units: unknown pair');
}

export const unitsBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateUnits(difficulty, random);
  assertSoundUnits(spec);
  const { pair, direction, units } = spec;
  const result = shifted(units, pair.factor, direction === 'toSmall' ? 'mul' : 'div')!;
  const from = direction === 'toSmall' ? pair.big : pair.small;
  const to = direction === 'toSmall' ? pair.small : pair.big;
  return decimalAnswer({
    id: `g6dsu-${index}`,
    prompt: `units ${showUnits(units)} ${from} ${to}`,
    units: result,
    slips: [direction === 'toSmall' ? units / pair.factor : units * pair.factor, result * 10, result / 10, units * pair.factor * 10, units + pair.factor],
    random,
    difficulty,
    typedFrom: 'intermediate',
    unit: `i18n:${NS}.units.${to}`,
    payload: {
      promptKey: `${NS}.prompt.units`,
      promptParams: { value: showUnits(units), from: `i18n:${NS}.units.${from}`, to: `i18n:${NS}.units.${to}` },
      visual: { kind: 'none' },
      explainKey: `${NS}.explain.units.${direction}`,
      explainParams: { factor: pair.factor, from: `i18n:${NS}.units.${from}`, to: `i18n:${NS}.units.${to}` },
    },
  });
});

/* ---------------------------------------------------------------- the missing factor */

export interface MissingSpec {
  units: number;
  /** The factor as thousandths: 10, 100, 1000 are 10000, 100000, 1000000; 0.1 is 100. */
  factor: number;
}

/** The multipliers asked about, as exact thousandths of the factor. */
const FACTORS = [10, 100, 1000, 0.1, 0.01, 0.001].map((value) => Math.round(value * UNITS));

export function productUnits(units: number, factor: number): number | null {
  const product = (units * factor) / UNITS;
  return isTypable(product) && Number.isInteger(product) ? product : null;
}

export function generateMissing(difficulty: G6Difficulty, random: RandomSource): MissingSpec {
  const pool = difficulty === 'basic' ? FACTORS.slice(0, 3) : difficulty === 'intermediate' ? FACTORS.slice(0, 3) : FACTORS;
  for (let attempt = 0; attempt < 300; attempt += 1) {
    const factor = pick(random, pool);
    const places = difficulty === 'basic' ? 1 : randomInt(random, 1, 3);
    const units = draw(random, places, 0, 99);
    if (units > 0 && productUnits(units, factor) !== null && (difficulty !== 'basic' || units % UNITS !== 0)) return { units, factor };
  }
  return { units: 3500, factor: 10 * UNITS };
}

export function assertSoundMissing(spec: MissingSpec): void {
  if (!FACTORS.includes(spec.factor)) throw new Error('missing: the factor is a power of ten or a tenth, hundredth or thousandth');
  if (!Number.isInteger(spec.units) || spec.units <= 0 || productUnits(spec.units, spec.factor) === null) throw new Error('missing: the product must be exact');
}

export const missingBuilder: G6Builder = builderFor((difficulty, random, index) => {
  const spec = generateMissing(difficulty, random);
  assertSoundMissing(spec);
  const { units, factor } = spec;
  const product = productUnits(units, factor)!;
  const id = `g6dsx-${index}`;
  const math = `${showUnits(units)} × ? = ${showUnits(product)}`;
  const prompt = `missing ${showUnits(units)} ${showUnits(factor)}`;
  const payload = { promptKey: `${NS}.prompt.missing`, math, visual: { kind: 'none' as const }, explainKey: `${NS}.explain.missing` };
  if (difficulty === 'hard') {
    return decimalAnswer({ id, prompt, units: factor, slips: [factor * 10, factor / 10, UNITS, factor === 100 ? 10000 : factor * 100], random, difficulty, typedFrom: 'hard', payload });
  }
  const answer = showUnits(factor);
  const options = shuffledOptions(answer, ['10', '100', '1000', '10000'].filter((text) => text !== answer).slice(0, 3), random);
  return makeChoice({ id, prompt, answer, options, payload });
});

/* ---------------------------------------------------------------- activities */

export const SHIFT_SKILLS = {
  mul: 'g6DsMul',
  div: 'g6DsDiv',
  units: 'g6DsUnits',
  missing: 'g6DsMissing',
} as const;

export const shiftActivities = [
  createG6Activity(SHIFT_SKILLS.mul, `${NS}.skills.${SHIFT_SKILLS.mul}`, mulBuilder),
  createG6Activity(SHIFT_SKILLS.div, `${NS}.skills.${SHIFT_SKILLS.div}`, divBuilder),
  createG6Activity(SHIFT_SKILLS.units, `${NS}.skills.${SHIFT_SKILLS.units}`, unitsBuilder),
  createG6Activity(SHIFT_SKILLS.missing, `${NS}.skills.${SHIFT_SKILLS.missing}`, missingBuilder),
];
