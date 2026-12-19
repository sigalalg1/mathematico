import { expect } from 'vitest';
import { seededRandom } from '../../../utils/random';
import type { TrainingQuestion } from '../../../types/training';
import type { G5Payload } from '../../../grade5/decimals/types';
import type { G6Builder, G6Difficulty } from '../common';

export const LEVELS: G6Difficulty[] = ['basic', 'intermediate', 'hard'];
export const SEEDS = [1, 2, 3, 5, 8, 13, 21, 34];

/** A decimal literal as an integer and a count of decimal places: "12.340" -> { n: 12340, s: 3 }. Independent of the app's own parser. */
export function scaled(text: string): { n: number; s: number } {
  const match = /^(\d+)(?:\.(\d+))?$/.exec(text.trim());
  if (!match) throw new Error(`not a decimal: ${text}`);
  const fraction = match[2] ?? '';
  return { n: Number(match[1] + fraction), s: fraction.length };
}

/** Do two decimal literals have the same value? */
export function sameDecimal(a: string, b: string): boolean {
  const x = scaled(a);
  const y = scaled(b);
  return x.n * 10 ** y.s === y.n * 10 ** x.s;
}

/** x * y as a value: compare against `text` without floating point. */
export function isProduct(text: string, ...factors: string[]): boolean {
  const parts = factors.map(scaled);
  const n = parts.reduce((acc, part) => acc * part.n, 1);
  const s = parts.reduce((acc, part) => acc + part.s, 0);
  const answer = scaled(text);
  return answer.n * 10 ** s === n * 10 ** answer.s;
}

export function eachQuestion(builders: Record<string, G6Builder>, check: (question: TrainingQuestion<G5Payload>, label: string, level: G6Difficulty) => void, count = 20) {
  for (const [name, build] of Object.entries(builders)) {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const question of build({ difficultyId: level, count }, seededRandom(seed))) check(question, `${name}/${level}/${seed}/${question.prompt}`, level);
      }
    }
  }
}

export function eachSpec<T>(generate: (random: () => number) => T, check: (spec: T) => void, n = 500) {
  const random = seededRandom(7);
  for (let i = 0; i < n; i += 1) check(generate(random));
}

/** Every question has exactly one right choice (or a typed answer graded by value), an explanation, and keys in its namespace. */
export function expectSound(builders: Record<string, G6Builder>, namespace: string) {
  eachQuestion(builders, (question, label) => {
    const payload = question.payload!;
    expect(new Set(question.options).size, label).toBe(question.options.length);
    expect(question.options, label).toContain(question.answer);
    expect(payload.explainKey.startsWith(`${namespace}.`), label).toBe(true);
    expect(payload.promptKey.startsWith(`${namespace}.`), label).toBe(true);
    const accepts = (value: string) => (question.grade ? question.grade(value) : value === question.answer);
    if (payload.response === 'choice') {
      expect(question.options.length, label).toBeGreaterThanOrEqual(2);
      expect(question.options.filter(accepts), label).toEqual([question.answer]);
    } else {
      expect(accepts(question.answer), label).toBe(true);
      expect(question.options.filter((option) => accepts(option)).length, label).toBe(1);
      expect(typeof question.grade, label).toBe('function');
    }
  });
}
