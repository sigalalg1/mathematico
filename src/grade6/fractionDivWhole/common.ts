import type { TrainingQuestion } from '../../types/training';
import { entryQuestion, textChoiceQuestion, valueGrader, wrongFractions, type RandomSource } from '../../grade5/fractions/common';
import { fmtFrac, fmtValue, reduce, type Frac } from '../../grade5/fractions/frac';
import type { G5Payload } from '../../grade5/fractions/types';

export { builderFor, createG5Activity as createG6Activity, makeQuestion, numericQuestion, pick, randomInt, shuffledOptions } from '../../grade5/fractions/common';
export type { G5Builder as G6Builder, RandomSource } from '../../grade5/fractions/common';
export type { G5Difficulty as G6Difficulty, G5Payload as G6Payload } from '../../grade5/fractions/types';

type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle'> & { response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

/** How the options of a fraction choice are written: as the numbers stand, or each in its simplest form (a mixed number from one whole up). */
export type OptionForm = 'asIs' | 'simplest';

const showOption = (value: Frac, form: OptionForm): string => (form === 'asIs' ? fmtFrac(value) : fmtValue(reduce(value)));

/**
 * A multiple-choice question whose answer and three wrong options are fractions. Every wrong option differs in value from
 * the answer and from the other wrong ones (`wrongFractions`), so there is exactly one right choice.
 */
export function fractionChoice(input: {
  id: string;
  prompt: string;
  answer: Frac;
  slips: readonly Frac[];
  form: OptionForm;
  payload: PayloadInput;
  random: RandomSource;
}): TrainingQuestion<G5Payload> {
  const wrong = wrongFractions(input.answer, input.slips, input.random);
  return textChoiceQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: showOption(input.answer, input.form),
    wrong: wrong.map((value) => showOption(value, input.form)),
    random: input.random,
    payload: input.payload,
  });
}

/** A typed fraction or mixed number, shown in its simplest form as the answer; graded by value (and by lowest terms when asked). */
export function fractionEntry(input: {
  id: string;
  prompt: string;
  value: Frac;
  simplest?: boolean;
  payload: PayloadInput;
}): TrainingQuestion<G5Payload> {
  return entryQuestion({
    id: input.id,
    prompt: input.prompt,
    answerText: fmtValue(reduce(input.value)),
    value: input.value,
    grading: input.simplest ? 'simplest' : 'any',
    payload: input.payload,
  });
}

export { valueGrader };
