import { expect } from 'vitest';
import type { TrainingQuestion } from '../../../types/training';
import { seededRandom } from '../../../utils/random';
import type { B8Builder } from '../common';
import type { B8Payload } from '../types';

export const LEVELS = ['basic', 'intermediate', 'hard'] as const;

/** Properties every question of every book 8 activity must have. */
export function checkQuestion(question: TrainingQuestion<B8Payload>) {
  const payload = question.payload!;
  expect(question.options.length, question.id).toBeGreaterThanOrEqual(2);
  expect(question.options.length, question.id).toBeLessThanOrEqual(4);
  expect(new Set(question.options).size, question.id).toBe(question.options.length);
  expect(question.options, question.id).toContain(question.answer);
  const isRight = (value: string) => (question.grade ? question.grade(value) : value === question.answer);
  expect(isRight(question.answer), `${question.id} accepts its own answer`).toBe(true);
  if (payload.response === 'choice') {
    expect(question.options.filter(isRight), `${question.id} ${question.options.join('|')}`).toEqual([question.answer]);
  }
  expect(payload.promptKey).toMatch(/^grade2book8\./);
  expect(payload.explainKey).toMatch(/^grade2book8\./);
}

export function forEachQuestion(build: B8Builder, count: number, inspect: (question: TrainingQuestion<B8Payload>, level: (typeof LEVELS)[number]) => void, seed = 7) {
  for (const level of LEVELS) {
    const questions = build({ difficultyId: level, count }, seededRandom(seed));
    expect(questions).toHaveLength(count);
    for (const question of questions) {
      checkQuestion(question);
      inspect(question, level);
    }
  }
}
