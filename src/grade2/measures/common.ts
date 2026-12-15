import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import type { G2Difficulty, G2Payload } from './types';

export {
  difficultyOf,
  parseWholeNumber,
  pick,
  pickDistractors,
  shuffledOptions,
} from '../../grade1Late/common';

/** Practice lengths. Short on purpose: these are 7-8 year olds. */
export const G2_QUESTION_COUNTS = [5, 10, 20];
export const G2_DEFAULT_QUESTION_COUNT = 5;

export const G2_LEVELS: G2Difficulty[] = ['basic', 'intermediate', 'hard'];

export function makeQuestion(input: {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: G2Payload;
  grade?: (value: string) => boolean;
}): TrainingQuestion<G2Payload> {
  return { ...input };
}

function keyOf(question: TrainingQuestion<G2Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question never repeats back to back. */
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

export interface G2BuildInput {
  difficultyId: string | null;
  count: number;
}

export type G2Builder = (input: G2BuildInput, random: RandomSource) => TrainingQuestion<G2Payload>[];

/** Wraps a pure per-question generator into a builder with the standard re-draw rule. */
export function builderFor(make: (difficulty: G2Difficulty, random: RandomSource, index: number) => TrainingQuestion<G2Payload>, idOf: (value: string | null) => G2Difficulty): G2Builder {
  return (input, random) => {
    const difficulty = idOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

/** Practice only (no timed challenge), three levels, 5/10/20 questions. */
export function createG2Activity(id: string, i18nPrefix: string, build: G2Builder, random: RandomSource = Math.random): TrainingActivityDefinition<G2Payload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: G2_QUESTION_COUNTS,
      defaultQuestionCount: G2_DEFAULT_QUESTION_COUNT,
      difficulties: G2_LEVELS.map((level) => ({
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
