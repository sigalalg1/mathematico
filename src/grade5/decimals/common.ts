import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { difficultyOf, pick, shuffledOptions } from '../../grade1Late/common';
import { fmtUnits, parseDecimal, placesOf } from './dec';
import type { G5Difficulty, G5Payload } from './types';

export { difficultyOf, pick, shuffledOptions, randomInt };
export type { RandomSource };

export const MINUS = '−';
export const G5_QUESTION_COUNTS = [5, 10, 20];
export const G5_DEFAULT_QUESTION_COUNT = 5;

export interface G5BuildInput {
  difficultyId: string | null;
  count: number;
}
export type G5Builder = (input: G5BuildInput, random: RandomSource) => TrainingQuestion<G5Payload>[];

function keyOf(question: TrainingQuestion<G5Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.payload?.math ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question is never asked twice in a row. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<G5Payload>): TrainingQuestion<G5Payload>[] {
  const questions: TrainingQuestion<G5Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

export function builderFor(make: (difficulty: G5Difficulty, random: RandomSource, index: number) => TrainingQuestion<G5Payload>): G5Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

export function createG5Activity(id: string, i18nPrefix: string, build: G5Builder, random: RandomSource = Math.random): TrainingActivityDefinition<G5Payload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: G5_QUESTION_COUNTS,
      defaultQuestionCount: G5_DEFAULT_QUESTION_COUNT,
      difficulties: (['basic', 'intermediate', 'hard'] as const).map((level) => ({ id: level, labelKey: `training.difficulty.${level}`, descriptionKey: `${i18nPrefix}.difficulty.${level}` })),
      defaultDifficultyId: 'basic',
      supportsChallenge: false,
      challengeQuestionCounts: [],
      paceRecordMinAccuracy: 1,
      rulesVersion: 1,
    },
    generateQuestions: ({ difficultyId, count }) => build({ difficultyId, count }, random),
  };
}

/**
 * Four distinct options: the answer, the likely slips first (`wrong`), then `filler` values until there are three.
 * Anything equal to the answer (also by `same`, e.g. an equal value written differently) is dropped.
 */
export function optionsFor(answer: string, wrong: readonly string[], filler: (step: number) => string[], random: RandomSource, same: (a: string, b: string) => boolean = (a, b) => a === b): string[] {
  const chosen: string[] = [];
  const take = (value: string) => {
    if (chosen.length >= 3 || same(value, answer) || chosen.some((other) => same(other, value))) return;
    chosen.push(value);
  };
  wrong.forEach(take);
  for (let step = 1; chosen.length < 3 && step < 60; step += 1) filler(step).forEach(take);
  if (chosen.length < 3) throw new Error(`grade5: cannot build options for ${answer}`);
  return shuffledOptions(answer, chosen, random);
}

type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle'> & { response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

export const entryFrom = (difficulty: G5Difficulty, from: G5Difficulty | null): G5Payload['response'] => {
  if (from === null) return 'choice';
  const order = ['basic', 'intermediate', 'hard'];
  return order.indexOf(difficulty) >= order.indexOf(from) ? 'entry' : 'choice';
};

/**
 * A decimal answer (thousandths) written with `places` places: multiple choice with plausible wrong decimals, or typed.
 * Typed answers are graded by value, so 0.5 and 0.50 are both right.
 */
export function decimalQuestion(input: {
  id: string;
  prompt: string;
  answer: number;
  places: number;
  /** Plausible wrong values (thousandths), in order of likelihood. */
  wrong: readonly number[];
  /** Distance between the filler values (thousandths). */
  step: number;
  payload: PayloadInput;
  random: RandomSource;
  min?: number;
}): TrainingQuestion<G5Payload> {
  const { answer, places, random } = input;
  const min = input.min ?? 0;
  const show = (value: number): string[] => (value >= min && value !== answer && value <= 999999 * 1000 ? [fmtUnits(value, Math.max(places, placesOf(value)))] : []);
  const options = optionsFor(
    fmtUnits(answer, places),
    input.wrong.flatMap(show),
    (step) => [...show(answer + step * input.step), ...show(answer - step * input.step)],
    random,
  );
  return {
    id: input.id,
    prompt: input.prompt,
    answer: fmtUnits(answer, places),
    options,
    payload: { response: 'choice', optionStyle: 'text', ...input.payload },
    grade: (value) => parseDecimal(value) === answer,
  };
}

/** A choice question whose options are texts (fractions, signs, orders). */
export function textQuestion(input: { id: string; prompt: string; answer: string; options: string[]; payload: PayloadInput; grade?: (value: string) => boolean }): TrainingQuestion<G5Payload> {
  return { id: input.id, prompt: input.prompt, answer: input.answer, options: input.options, payload: { response: 'choice', optionStyle: 'text', ...input.payload }, grade: input.grade };
}
