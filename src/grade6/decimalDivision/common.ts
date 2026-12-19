import type { TrainingQuestion } from '../../types/training';
import { builderFor, createG5Activity, decimalQuestion, entryFrom, optionsFor, pick, randomInt, shuffledOptions, textQuestion, type G5Builder, type RandomSource } from '../../grade5/decimals/common';
import { fmtUnits, fractionText, gcd, parseDecimal, placesOf, UNITS } from '../../grade5/decimals/dec';
import type { G5Difficulty, G5Payload } from '../../grade5/decimals/types';

export { builderFor, decimalQuestion, entryFrom, optionsFor, pick, randomInt, shuffledOptions, textQuestion, fmtUnits, fractionText, gcd, parseDecimal, placesOf, UNITS };
export { createG5Activity as createG6Activity };
export type { G5Builder as G6Builder, G5Difficulty as G6Difficulty, G5Payload as G6Payload, RandomSource };

type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle'> & { response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

export const NS = 'grade6DecDiv';

/** A number of thousandths written with its own fewest places. */
export const showUnits = (units: number): string => fmtUnits(units, placesOf(units));

/** A number of thousandths written with at least `min` places (so 1 is `1.0` when one place is wanted). */
export const showPlaces = (units: number, min: number): string => fmtUnits(units, Math.max(min, placesOf(units)));

/**
 * A decimal answer (thousandths): choose from plausible wrong decimals, or type it, from `typedFrom` up. Typed answers are
 * graded by value (so 0.5 and 0.50 are both right).
 */
export function decimalAnswer(input: {
  id: string;
  prompt: string;
  units: number;
  slips: readonly number[];
  random: RandomSource;
  payload: PayloadInput;
  difficulty: G5Difficulty;
  typedFrom: G5Difficulty | null;
  unit?: string;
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
    min: 1,
    random: input.random,
    payload: { ...input.payload, response, entryUnit: input.unit },
  });
}

/** Distinct multiples of `step` between lo and hi (inclusive). */
export function multiplesOf(step: number, lo: number, hi: number): number[] {
  const out: number[] = [];
  for (let value = Math.ceil(lo / step) * step; value <= hi; value += step) out.push(value);
  return out;
}
