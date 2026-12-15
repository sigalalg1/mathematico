import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { difficultyOf, parseWholeNumber, pick, pickDistractors, pickTextDistractors, shuffled, G2_DEFAULT_QUESTION_COUNT, G2_QUESTION_COUNTS, TIMES, DIVIDE, MINUS } from '../b/common';
import type { B8Difficulty, B8Payload } from './types';

export { difficultyOf, parseWholeNumber, pick, pickDistractors, pickTextDistractors, shuffled, TIMES, DIVIDE, MINUS };

export const PLUS = '+';
export const B8_PREFIX = 'grade2book8';

interface MakeInput {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: B8Payload;
  grade?: (value: string) => boolean;
}

export function makeQuestion(input: MakeInput): TrainingQuestion<B8Payload> {
  return { ...input };
}

function keyOf(question: TrainingQuestion<B8Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the same question is never asked twice in a row. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<B8Payload>): TrainingQuestion<B8Payload>[] {
  const questions: TrainingQuestion<B8Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

export interface B8BuildInput {
  difficultyId: string | null;
  count: number;
}
export type B8Builder = (input: B8BuildInput, random: RandomSource) => TrainingQuestion<B8Payload>[];

export function builderFor(make: (difficulty: B8Difficulty, random: RandomSource, index: number) => TrainingQuestion<B8Payload>): B8Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

/** Practice only, 5/10/20 questions, three levels (no timed challenge for 7-8 year olds). */
export function createB8Activity(id: string, i18nPrefix: string, build: B8Builder, random: RandomSource = Math.random): TrainingActivityDefinition<B8Payload> {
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

/** Hard asks the child to type; the other levels offer choices. */
export function responseFor(difficulty: B8Difficulty): 'choice' | 'entry' {
  return difficulty === 'hard' ? 'entry' : 'choice';
}

export function randomIn(random: RandomSource, min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

/** Numeric options: the answer mixed in with distractors. */
export function numberOptions(answer: number, candidates: number[], random: RandomSource, range = { min: 0, max: 100 }): string[] {
  return shuffled([answer, ...pickDistractors(answer, candidates, range)].map(String), random);
}

/** Text options: the answer mixed in with distractors that are not right by `isRight`. */
export function textOptions(answer: string, candidates: string[], isRight: (value: string) => boolean, random: RandomSource): string[] {
  return shuffled([answer, ...pickTextDistractors(answer, candidates, isRight)], random);
}

/** A typed or chosen number equals the expected one. */
export const sameNumber = (expected: number) => (value: string) => parseWholeNumber(value) === expected;

/** Strips display characters so typed signs compare equal: `x`, `*` for times; `:`, `/` for divide. */
export function evalSimple(left: number, op: string, right: number): number | null {
  switch (op) {
    case '+':
      return left + right;
    case '−':
      return left - right;
    case '×':
      return left * right;
    case '÷':
      return right !== 0 && left % right === 0 ? left / right : null;
    default:
      return null;
  }
}
