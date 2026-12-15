import { expect } from 'vitest';
import type { TrainingQuestion } from '../../../types/training';
import { seededRandom } from '../../../utils/random';
import type { G2Builder } from '../common';
import type { G2Payload, G2Visual } from '../types';

export const LEVELS = ['basic', 'intermediate', 'hard'] as const;

/** Properties every question of every Grade 2 activity must have. */
export function checkQuestion(question: TrainingQuestion<G2Payload>) {
  const payload = question.payload!;
  expect(question.options, question.id).toHaveLength(4);
  expect(new Set(question.options).size, question.id).toBe(4);
  expect(question.options, question.id).toContain(question.answer);
  const isRight = (value: string) => (question.grade ? question.grade(value) : value === question.answer);
  expect(isRight(question.answer), `${question.id} accepts its own answer`).toBe(true);
  if (payload.response === 'choice') {
    // Exactly one option is right: every wrong option must be graded wrong.
    const rightOnes = question.options.filter(isRight);
    expect(rightOnes, `${question.id} ${question.options.join('|')}`).toEqual([question.answer]);
  }
  expect(payload.promptKey).toMatch(/^grade2b\./);
  expect(payload.explainKey).toMatch(/^grade2b\./);
}

/** Runs `count` questions per level with a fixed seed and calls `inspect` for each. */
export function forEachQuestion(build: G2Builder, count: number, inspect: (question: TrainingQuestion<G2Payload>, level: (typeof LEVELS)[number]) => void, seed = 7) {
  for (const level of LEVELS) {
    const questions = build({ difficultyId: level, count }, seededRandom(seed));
    expect(questions).toHaveLength(count);
    for (const question of questions) {
      checkQuestion(question);
      inspect(question, level);
    }
  }
}

/** How many objects a counting picture shows. */
export function objectsIn(visual: G2Visual): number | null {
  switch (visual.kind) {
    case 'groups':
      return visual.groups * visual.size;
    case 'array':
      return visual.rows * visual.cols;
    case 'jumps':
      return visual.size * visual.total;
    case 'share':
      return visual.total;
    default:
      return null;
  }
}
