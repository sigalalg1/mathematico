import type { TrainingQuestion } from '../../types/training';
import { builderFor, createG5Activity, decimalQuestion, entryFrom, optionsFor, pick, randomInt, shuffledOptions, textQuestion, type G5Builder, type RandomSource } from '../../grade5/decimals/common';
import { fmtUnits, parseDecimal, placesOf, UNITS } from '../../grade5/decimals/dec';
import type { G5Difficulty, G5Payload } from '../../grade5/decimals/types';

export { builderFor, decimalQuestion, entryFrom, optionsFor, pick, randomInt, shuffledOptions, textQuestion, fmtUnits, parseDecimal, placesOf, UNITS };
export { createG5Activity as createG6Activity };
export type { G5Builder as G6Builder, G5Difficulty as G6Difficulty, G5Payload as G6Payload, RandomSource };

export type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle'> & { response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

/** A value (thousandths) written with its own fewest places: 2750 is "2.75", 4000 is "4". */
export const showUnits = (units: number): string => fmtUnits(units, placesOf(units));

/** True when `units` is a whole number of thousandths that can be typed (up to six whole digits). */
export const isTypable = (units: number): boolean => Number.isInteger(units) && units >= 0 && units <= 999_999_999;

/**
 * A decimal answer (thousandths): a choice among likely slips (each different from the answer and from each other), or typed
 * from the level `typedFrom` on. Typed answers are graded by value, so 0.5 and 0.50 are both right.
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
  /** Written next to a typed answer (a plain sign, or `i18n:key`). */
  unit?: string;
}): TrainingQuestion<G5Payload> {
  const { units } = input;
  const places = placesOf(units);
  const step = places === 0 ? UNITS : places === 1 ? 100 : 10;
  const response = input.typedFrom === null ? 'choice' : entryFrom(input.difficulty, input.typedFrom);
  return decimalQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: units,
    places,
    wrong: input.slips.filter((value) => isTypable(value) && value !== units),
    step,
    random: input.random,
    payload: { ...input.payload, response, entryUnit: input.unit },
  });
}

/** A multiple-choice question whose options are texts (equations, letters, orders); exactly one of them is the answer. */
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

export function gcdOf(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) [x, y] = [y, x % y];
  return x || 1;
}
