import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { difficultyOf, parseWholeNumber, pick, pickDistractors, pickTextDistractors, shuffled, G2_DEFAULT_QUESTION_COUNT, G2_QUESTION_COUNTS, MINUS } from '../b/common';
import type { B57Difficulty, B57Payload } from './types';

export { difficultyOf, parseWholeNumber, pick, pickDistractors, pickTextDistractors, shuffled, MINUS };

export const PLUS = '+';
export const B57_PREFIX = 'grade2books57';

interface MakeInput {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: B57Payload;
  grade?: (value: string) => boolean;
}

export function makeQuestion(input: MakeInput): TrainingQuestion<B57Payload> {
  return { ...input };
}

function keyOf(question: TrainingQuestion<B57Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}|${JSON.stringify(question.payload?.visual)}`;
}

/** Builds `count` questions, re-drawing a few times so the same question is never asked twice in a row. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<B57Payload>): TrainingQuestion<B57Payload>[] {
  const questions: TrainingQuestion<B57Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

export interface B57BuildInput {
  difficultyId: string | null;
  count: number;
}
export type B57Builder = (input: B57BuildInput, random: RandomSource) => TrainingQuestion<B57Payload>[];

export function builderFor(make: (difficulty: B57Difficulty, random: RandomSource, index: number) => TrainingQuestion<B57Payload>): B57Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

/** Practice only, 5/10/20 questions, three levels (no timed challenge for 7-8 year olds). */
export function createB57Activity(id: string, i18nPrefix: string, build: B57Builder, random: RandomSource = Math.random): TrainingActivityDefinition<B57Payload> {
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
export function responseFor(difficulty: B57Difficulty): 'choice' | 'entry' {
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

/** `hh:mm` of a 24-hour time, as a digital clock writes it (08:30, 17:00). */
export const time24 = (hour: number, minute: number) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
