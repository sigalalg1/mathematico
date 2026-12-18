import type { TrainingQuestion } from '../../types/training';
import { builderFor, createG5Activity, decimalQuestion, entryFrom, optionsFor, pick, randomInt, shuffledOptions, textQuestion, type G5Builder, type RandomSource } from '../../grade5/decimals/common';
import { fmtUnits, parseDecimal, placesOf, UNITS } from '../../grade5/decimals/dec';
import type { G5Difficulty, G5Payload } from '../../grade5/decimals/types';

export { builderFor, decimalQuestion, entryFrom, optionsFor, pick, randomInt, shuffledOptions, textQuestion, fmtUnits, placesOf, UNITS };
export { createG5Activity as createG6Activity };
export type { G5Builder as G6Builder, G5Difficulty as G6Difficulty, G5Payload as G6Payload, RandomSource };

type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle'> & { response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

export const NS = 'grade6Percent';

/** Shown next to a typed shekel amount. */
export const SHEKEL = '₪';

const pct = (n: number): string => `${n}%`;

/** A whole number of units (thousandths) written with its own fewest places. */
export const showUnits = (units: number): string => fmtUnits(units, placesOf(units));

/** Exact p% of a quantity in thousandths, or null when the result is not a whole number of thousandths. */
export function percentOfUnits(p: number, units: number): number | null {
  const product = p * units;
  return product % 100 === 0 ? product / 100 : null;
}

/**
 * A percent answer. The options are `n%`; a typed answer may leave the sign out. Graded by value, so 25 and 25% are both right.
 * `typedFrom` is the first level at which the answer is typed (null: always a choice).
 */
export function percentAnswer(input: {
  id: string;
  prompt: string;
  n: number;
  wrong: readonly number[];
  random: RandomSource;
  payload: PayloadInput;
  difficulty: G5Difficulty;
  typedFrom: G5Difficulty | null;
}): TrainingQuestion<G5Payload> {
  const { n, random } = input;
  const slips = [...new Set(input.wrong.filter((value) => Number.isInteger(value) && value > 0 && value !== n))].map(pct);
  const options = optionsFor(pct(n), slips, (k) => [pct(n + k), pct(Math.max(1, n - k))], random);
  const response = input.typedFrom === null ? 'choice' : entryFrom(input.difficulty, input.typedFrom);
  return textQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: pct(n),
    options,
    payload: { ...input.payload, response, optionStyle: 'text', entryUnit: '%' },
    grade: (value) => parseDecimal(value) === n * UNITS,
  });
}

/**
 * An amount (a quantity or a price), thousandths. Wrong choices are the likely slips, each different from the answer and from
 * each other; typed answers are graded by value.
 */
export function amountAnswer(input: {
  id: string;
  prompt: string;
  units: number;
  slips: readonly number[];
  random: RandomSource;
  payload: PayloadInput;
  difficulty: G5Difficulty;
  typedFrom: G5Difficulty | null;
  money?: boolean;
}): TrainingQuestion<G5Payload> {
  const { units } = input;
  const places = placesOf(units);
  const step = places === 0 ? UNITS : places === 1 ? 100 : 10;
  const slips = input.slips.filter((value) => Number.isInteger(value) && value >= 0 && value !== units);
  const response = input.typedFrom === null ? 'choice' : entryFrom(input.difficulty, input.typedFrom);
  return decimalQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: units,
    places,
    wrong: slips,
    step,
    random: input.random,
    payload: { ...input.payload, response, entryUnit: input.money ? SHEKEL : undefined },
  });
}

/** The scenes used by the quantity and percent stories (a noun phrase after "of", so no article or gender is needed). */
export const SCENES = ['route', 'tank', 'hall', 'shelf', 'jar'] as const;
export type Scene = (typeof SCENES)[number];

/** The things a price belongs to; each reads naturally after "the price of". */
export const THINGS = ['bike', 'jacket', 'lamp', 'tent', 'backpack', 'kettle', 'ticket', 'pass'] as const;
export type Thing = (typeof THINGS)[number];

/** Distinct multiples of `step` between lo and hi (inclusive), as a drawing list. */
export function multiplesOf(step: number, lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let value = Math.ceil(lo / step) * step; value <= hi; value += step) out.push(value);
  return out;
}

export function gcdOf(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}

/** A multiple-choice question whose options are texts (calculations, offers); exactly one of them is the answer. */
export function makeChoice(input: {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  optionStyle?: G5Payload['optionStyle'];
  payload: PayloadInput;
}): TrainingQuestion<G5Payload> {
  if (new Set(input.options).size !== input.options.length || !input.options.includes(input.answer)) throw new Error('makeChoice: options must be distinct and contain the answer');
  return textQuestion({ id: input.id, prompt: input.prompt, answer: input.answer, options: input.options, payload: { ...input.payload, response: 'choice', optionStyle: input.optionStyle ?? 'text' } });
}
