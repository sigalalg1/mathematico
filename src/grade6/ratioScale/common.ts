import type { TrainingQuestion } from '../../types/training';
import { shuffledOptions, textQuestion, type RandomSource } from '../decimalDivision/common';
import type { G5Payload } from '../../grade5/decimals/types';

export { builderFor, createG6Activity, decimalAnswer, gcd, multiplesOf, parseDecimal, pick, placesOf, randomInt, showPlaces, showUnits, shuffledOptions, textQuestion, UNITS } from '../decimalDivision/common';
export type { G6Builder, G6Difficulty, G6Payload, RandomSource } from '../decimalDivision/common';

export const NS = 'grade6RatioScale';

type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle'> & { response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

/** A ratio written as the book does: `3 : 5`, with spaces, left to right. */
export const ratioText = (parts: readonly number[]): string => parts.join(' : ');

/** A ratio or scale inside a Hebrew sentence: isolated left to right, so `3 : 6 : 1` is not reordered by the surrounding right-to-left text. */
export const ltr = (text: string): string => `\u2066${text}\u2069`;

const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));

/** The ratio in lowest terms, as a key: two ratios have the same value exactly when their keys are equal. */
export function ratioKey(parts: readonly number[]): string {
  const g = parts.reduce((acc, n) => gcdOf(acc, n), 0) || 1;
  return parts.map((n) => n / g).join(':');
}

/**
 * A multiple-choice question whose options are ratios. The wrong options are the first `wrong` candidates that differ in value
 * from the answer and from each other, so exactly one option has the answer's value.
 */
export function ratioChoice(input: {
  id: string;
  prompt: string;
  answer: readonly number[];
  wrong: readonly (readonly number[])[];
  /** Used when the likely slips are not enough: ratios that are always different in value. */
  filler?: (step: number) => number[][];
  /** What makes two options the same: the value of the ratio (default), or only the text (for "write it in lowest terms", where an equal ratio that is not simplified is a wrong option). */
  sameAs?: 'value' | 'text';
  payload: PayloadInput;
  random: RandomSource;
}): TrainingQuestion<G5Payload> {
  const keyOf = input.sameAs === 'text' ? ratioText : ratioKey;
  const taken = new Set<string>([keyOf(input.answer)]);
  const chosen: number[][] = [];
  const take = (candidate: readonly number[]) => {
    if (chosen.length >= 3 || candidate.some((n) => !Number.isInteger(n) || n < 1)) return;
    const key = keyOf(candidate);
    if (taken.has(key)) return;
    taken.add(key);
    chosen.push([...candidate]);
  };
  input.wrong.forEach(take);
  for (let step = 1; chosen.length < 3 && step < 40; step += 1) (input.filler?.(step) ?? []).forEach(take);
  if (chosen.length < 3) throw new Error('ratioChoice: cannot build three wrong ratios');
  const answer = ratioText(input.answer);
  return textQuestion({ id: input.id, prompt: input.prompt, answer, options: shuffledOptions(answer, chosen.map(ratioText), input.random), payload: { ...input.payload, response: 'choice', optionStyle: 'text' } });
}
