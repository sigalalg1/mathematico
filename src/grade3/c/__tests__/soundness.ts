import { expect } from 'vitest';
import type { TrainingQuestion } from '../../../types/training';
import { seededRandom } from '../../../utils/random';
import type { G3Builder } from '../common';
import type { G3Payload } from '../types';

export const LEVELS = ['basic', 'intermediate', 'hard'] as const;
export const PREFIXES = ['grade3Distributive.', 'grade3Division.', 'grade3Gematria.', 'grade3Time.'];

/** Properties every question of every part C activity must have. */
export function checkQuestion(question: TrainingQuestion<G3Payload>) {
  const payload = question.payload!;
  expect(question.options, question.id).toContain(question.answer);
  const isRight = (value: string) => (question.grade ? question.grade(value) : value === question.answer);
  expect(isRight(question.answer), `${question.id} accepts its own answer`).toBe(true);
  if (payload.response === 'choice') {
    expect(question.options, question.id).toHaveLength(4);
    expect(new Set(question.options).size, question.id).toBe(4);
    // Exactly one option is right: every wrong option must be graded wrong.
    expect(question.options.filter(isRight), `${question.id} ${question.options.join('|')}`).toEqual([question.answer]);
  } else {
    expect(question.options).toEqual([question.answer]);
  }
  if (payload.response === 'steps') {
    expect(payload.answers!.join(',')).toBe(question.answer);
    // A wrong first box is refused, and so is a missing box.
    const wrong = payload.answers!.map((n, i) => (i === 0 ? n + 1 : n)).join(',');
    expect(isRight(wrong), `${question.id} wrong box`).toBe(false);
    expect(isRight(payload.answers!.slice(1).join(',')), `${question.id} missing box`).toBe(false);
    expect(isRight('a,b'), question.id).toBe(false);
  }
  if (payload.response === 'entry') {
    expect(isRight(String(Number(question.answer) + 1))).toBe(false);
    expect(isRight('abc')).toBe(false);
    expect(isRight('')).toBe(false);
  }
  expect(PREFIXES.some((prefix) => payload.promptKey.startsWith(prefix)), payload.promptKey).toBe(true);
  expect(PREFIXES.some((prefix) => payload.explainKey.startsWith(prefix)), payload.explainKey).toBe(true);
}

/** Runs `count` questions per level with a fixed seed and calls `inspect` for each. */
export function forEachQuestion(build: G3Builder, count: number, inspect: (question: TrainingQuestion<G3Payload>, level: (typeof LEVELS)[number]) => void, seed = 7) {
  for (const level of LEVELS) {
    const questions = build({ difficultyId: level, count }, seededRandom(seed));
    expect(questions).toHaveLength(count);
    for (const question of questions) {
      checkQuestion(question);
      inspect(question, level);
    }
  }
}
