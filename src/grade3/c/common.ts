import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import type { G3Difficulty, G3Payload } from './types';

export { parseWholeNumber, pick, pickDistractors, shuffledOptions } from '../../grade1Late/common';

/** Practice lengths: short on purpose, these are 8-9 year olds. */
export const G3_QUESTION_COUNTS = [5, 10, 20];
export const G3_DEFAULT_QUESTION_COUNT = 5;
export const G3_LEVELS: G3Difficulty[] = ['basic', 'intermediate', 'hard'];

export const TIMES = '×';
export const DIVIDE = '÷';

export function difficultyOf(value: string | null | undefined): G3Difficulty {
  return value === 'intermediate' || value === 'hard' ? value : 'basic';
}

export function makeQuestion(input: {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: G3Payload;
  grade?: (value: string) => boolean;
}): TrainingQuestion<G3Payload> {
  return { ...input };
}

/** Grades a typed answer made of several boxes (the submitted value is the boxes joined by commas). */
export function parseBoxes(value: string): number[] | null {
  const parts = value.split(',');
  const numbers = parts.map((part) => (/^\s*\d{1,4}\s*$/.test(part) ? Number(part) : NaN));
  return numbers.some((n) => Number.isNaN(n)) ? null : numbers;
}

export function sameBoxes(value: string, expected: readonly number[]): boolean {
  const parsed = parseBoxes(value);
  return parsed !== null && parsed.length === expected.length && parsed.every((n, i) => n === expected[i]);
}

/** A number-box question: one number, the whole answer. */
export function entryOptions(answer: string): string[] {
  return [answer];
}

function keyOf(question: TrainingQuestion<G3Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question never repeats back to back. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<G3Payload>): TrainingQuestion<G3Payload>[] {
  const questions: TrainingQuestion<G3Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

export interface G3BuildInput {
  difficultyId: string | null;
  count: number;
}

export type G3Builder = (input: G3BuildInput, random: RandomSource) => TrainingQuestion<G3Payload>[];

export function builderFor(make: (difficulty: G3Difficulty, random: RandomSource, index: number) => TrainingQuestion<G3Payload>): G3Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

/** Practice only (no timed challenge), three levels, 5/10/20 questions. */
export function createG3Activity(id: string, i18nPrefix: string, build: G3Builder, random: RandomSource = Math.random): TrainingActivityDefinition<G3Payload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: G3_QUESTION_COUNTS,
      defaultQuestionCount: G3_DEFAULT_QUESTION_COUNT,
      difficulties: G3_LEVELS.map((level) => ({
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

export function between(random: RandomSource, min: number, max: number): number {
  return randomInt(random, min, max);
}
