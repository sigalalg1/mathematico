import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import type { RandomSource } from '../../utils/random';
import { difficultyOf, pickDistractors, shuffled } from '../../grade2/b/common';
import type { G3Difficulty, G3Payload } from './types';

export { DIVIDE, MINUS, TIMES, parseWholeNumber, pick, pickDistractors, pickTextDistractors, shuffled } from '../../grade2/b/common';

/** Practice lengths: 5, 10 or 20 questions, practice only (no timed challenge), three levels. */
export const G3_QUESTION_COUNTS = [5, 10, 20];
export const G3_DEFAULT_QUESTION_COUNT = 5;

export type G3Builder = (input: { difficultyId: string | null; count: number }, random: RandomSource) => TrainingQuestion<G3Payload>[];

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

/** Four numeric options (one right, three plausible slips), mixed with the seeded shuffle. */
export function numberOptions(answer: number, candidates: number[], random: RandomSource, range = { min: 0, max: 100 }): string[] {
  return shuffled([answer, ...pickDistractors(answer, candidates, range)].map(String), random);
}

function keyOf(question: TrainingQuestion<G3Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** `count` questions; the identical question is never asked twice in a row (a few re-draws). */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<G3Payload>): TrainingQuestion<G3Payload>[] {
  const questions: TrainingQuestion<G3Payload>[] = [];
  let previous = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previous; attempt += 1) question = generate(index);
    previous = keyOf(question);
    questions.push(question);
  }
  return questions;
}

export function builderFor(make: (difficulty: G3Difficulty, random: RandomSource, index: number) => TrainingQuestion<G3Payload>): G3Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

export function createG3Activity(id: string, i18nPrefix: string, build: G3Builder, random: RandomSource = Math.random): TrainingActivityDefinition<G3Payload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: G3_QUESTION_COUNTS,
      defaultQuestionCount: G3_DEFAULT_QUESTION_COUNT,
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

/** `quotient R remainder`, the canonical text of a division with remainder. */
export const quotientText = (quotient: number, remainder: number): string => `${quotient} R ${remainder}`;

/** Reads `q R r` (also `q r r`, `q,r`, `q|r`); `null` when it is not two whole numbers. */
export function parseQuotientRemainder(raw: string): { quotient: number; remainder: number } | null {
  const match = /^\s*(\d{1,3})\s*(?:R|r|,|\||;)\s*(\d{1,3})\s*$/.exec(raw.replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660)));
  return match ? { quotient: Number(match[1]), remainder: Number(match[2]) } : null;
}
