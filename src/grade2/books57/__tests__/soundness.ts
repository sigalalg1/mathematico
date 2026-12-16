import { expect } from 'vitest';
import type { TrainingQuestion } from '../../../types/training';
import { seededRandom } from '../../../utils/random';
import type { B57Builder } from '../common';
import type { B57Payload, B57Visual, JumpStep } from '../types';

export const LEVELS = ['basic', 'intermediate', 'hard'] as const;

/** Properties every question of every books 5-7 activity must have. */
export function checkQuestion(question: TrainingQuestion<B57Payload>) {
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
  expect(payload.promptKey).toMatch(/^grade2books57\./);
  expect(payload.explainKey).toMatch(/^grade2books57\./);
}

export function forEachQuestion(build: B57Builder, count: number, inspect: (question: TrainingQuestion<B57Payload>, level: (typeof LEVELS)[number]) => void, seed = 7) {
  for (const level of LEVELS) {
    const questions = build({ difficultyId: level, count }, seededRandom(seed));
    expect(questions).toHaveLength(count);
    for (const question of questions) {
      checkQuestion(question);
      inspect(question, level);
    }
  }
}

export function visualOf<K extends B57Visual['kind']>(question: TrainingQuestion<B57Payload>, kind: K): Extract<B57Visual, { kind: K }> {
  const visual = question.payload!.visual;
  expect(visual.kind, question.id).toBe(kind);
  return visual as Extract<B57Visual, { kind: K }>;
}

/** The landing points of a jumps visual with the hidden ones filled in from `answer` (exactly one hidden number: a landing or a jump). */
export function checkJumps(start: number, steps: JumpStep[], answer: number): void {
  let at = start;
  let hiddenSeen = 0;
  steps.forEach((step) => {
    if (step.delta === null) {
      hiddenSeen += 1;
      expect(step.to, 'a hidden jump has a known landing').not.toBeNull();
      expect(step.to! - at).toBe(answer);
      at = step.to!;
    } else if (step.to === null) {
      hiddenSeen += 1;
      at += step.delta;
      expect(at).toBe(answer);
    } else {
      at += step.delta;
      expect(at).toBe(step.to);
    }
  });
  expect(hiddenSeen).toBe(1);
}
