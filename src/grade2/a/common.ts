import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { shuffle } from '../../utils/shuffle';
import { difficultyOf, parseWholeNumber, pick, pickDistractors, shuffledOptions } from '../../grade1Late/common';
import type { G2Difficulty, G2Payload, PlaceBlocks } from './types';

export { difficultyOf, parseWholeNumber, pick, pickDistractors, shuffledOptions, randomInt, shuffle };
export type { RandomSource };

export const MINUS = '−';

/** Practice lengths for 7-8 year olds: short sessions, practice only (no timed challenge). */
export const G2_QUESTION_COUNTS = [5, 10, 20];
export const G2_DEFAULT_QUESTION_COUNT = 5;

export interface G2BuildInput {
  difficultyId: string | null;
  count: number;
}

export type G2Builder = (input: G2BuildInput, random: RandomSource) => TrainingQuestion<G2Payload>[];

export function digitsOf(value: number): number[] {
  return String(value).split('').map(Number);
}

export function blocksOf(value: number): PlaceBlocks {
  return { hundreds: Math.floor(value / 100), tens: Math.floor((value % 100) / 10), ones: value % 10 };
}

export function swapTensOnes(value: number): number {
  if (value < 10 || value > 99) return value;
  return (value % 10) * 10 + Math.floor(value / 10);
}

interface MakeQuestionInput {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: G2Payload;
  grade?: (value: string) => boolean;
}

export function makeQuestion(input: MakeQuestionInput): TrainingQuestion<G2Payload> {
  return { ...input };
}

function keyOf(question: TrainingQuestion<G2Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question is never asked twice in a row. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<G2Payload>): TrainingQuestion<G2Payload>[] {
  const questions: TrainingQuestion<G2Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

/** A pure builder with a per-question generator and the level read from the session input. */
export function builderFor(make: (difficulty: G2Difficulty, random: RandomSource, index: number) => TrainingQuestion<G2Payload>): G2Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

/** Wraps a pure builder into a practice-only training activity (5/10/20 questions, three levels). */
export function createG2Activity(
  id: string,
  i18nPrefix: string,
  build: G2Builder,
  random: RandomSource = Math.random,
): TrainingActivityDefinition<G2Payload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: G2_QUESTION_COUNTS,
      defaultQuestionCount: G2_DEFAULT_QUESTION_COUNT,
      difficulties: (['basic', 'intermediate', 'hard'] as const).map((level) => ({
        id: level,
        labelKey: `training.difficulty.${level}`,
        descriptionKey: `${i18nPrefix}.difficulty.${level}`,
      })),
      defaultDifficultyId: 'basic',
      supportsChallenge: false,
      challengeQuestionCounts: [],
      paceRecordMinAccuracy: 1,
      rulesVersion: 1,
    },
    generateQuestions: ({ difficultyId, count }) => build({ difficultyId, count }, random),
  };
}

/** A numeric answer: multiple choice with plausible wrong numbers, or a typed number. Both are graded as numbers. */
export function numericQuestion(input: {
  id: string;
  prompt: string;
  answer: number;
  wrong: readonly number[];
  range: { min: number; max: number };
  payload: Omit<G2Payload, 'response' | 'optionStyle'> & { response?: G2Payload['response']; optionStyle?: G2Payload['optionStyle'] };
  random: RandomSource;
}): TrainingQuestion<G2Payload> {
  const { answer, random } = input;
  const wrong = pickDistractors(answer, input.wrong, input.range);
  return makeQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: String(answer),
    options: shuffledOptions(String(answer), wrong.map(String), random),
    payload: { response: 'choice', optionStyle: 'text', ...input.payload },
    grade: (value) => parseWholeNumber(value) === answer,
  });
}

/** A two-way (or fixed-list) question: the options are given, not generated. */
export function fixedChoiceQuestion(input: {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: G2Payload;
}): TrainingQuestion<G2Payload> {
  return makeQuestion(input);
}

export function randomFrom(random: RandomSource, min: number, max: number): number {
  return randomInt(random, min, max);
}
