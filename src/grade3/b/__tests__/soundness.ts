import { expect } from 'vitest';
import type { TrainingQuestion } from '../../../types/training';
import { seededRandom } from '../../../utils/random';
import type { G3Builder } from '../common';
import type { G3Payload } from '../types';

export const LEVELS = ['basic', 'intermediate', 'hard'] as const;

/** Properties every question of every Grade 3 activity must have. */
export function checkQuestion(question: TrainingQuestion<G3Payload>, minOptions = 4) {
  const payload = question.payload!;
  expect(question.options.length, question.id).toBeGreaterThanOrEqual(minOptions);
  expect(new Set(question.options).size, question.id).toBe(question.options.length);
  const isRight = (value: string) => (question.grade ? question.grade(value) : value === question.answer);
  expect(isRight(question.answer), `${question.id} accepts its own answer`).toBe(true);
  if (payload.response === 'choice') {
    expect(question.options, question.id).toContain(question.answer);
    // Exactly one option is right.
    expect(question.options.filter(isRight), `${question.id} ${question.options.join('|')}`).toEqual([question.answer]);
  }
  expect(payload.promptKey).toMatch(/^grade3b\./);
  expect(payload.explainKey).toMatch(/^grade3b\./);
}

/** Runs `count` questions per level with a fixed seed and calls `inspect` for each. */
export function forEachQuestion(build: G3Builder, count: number, inspect: (question: TrainingQuestion<G3Payload>, level: (typeof LEVELS)[number]) => void, seed = 7, minOptions = 4) {
  for (const level of LEVELS) {
    const questions = build({ difficultyId: level, count }, seededRandom(seed));
    expect(questions).toHaveLength(count);
    for (const question of questions) {
      checkQuestion(question, minOptions);
      inspect(question, level);
    }
  }
}
