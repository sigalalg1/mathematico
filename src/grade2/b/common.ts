import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { shuffle } from '../../utils/shuffle';
import type { G2Difficulty, G2Payload } from './types';

/** One correct answer plus three plausible near-misses. */
export const G2_CHOICES = 4;

/** Practice lengths. Short on purpose: these are 7-8 year olds. */
export const G2_QUESTION_COUNTS = [5, 10, 20];
export const G2_DEFAULT_QUESTION_COUNT = 5;

export const TIMES = '×';
export const DIVIDE = '÷';
export const MINUS = '−';

export function difficultyOf(value: string | null | undefined): G2Difficulty {
  return value === 'intermediate' || value === 'hard' ? value : 'basic';
}

/** Picks one entry of a non-empty list using the given random source. */
export function pick<T>(random: RandomSource, items: readonly T[]): T {
  return items[randomInt(random, 0, items.length - 1)];
}

/** Seeded shuffle: the answer is mixed in with the wrong ones. */
export function shuffled<T>(items: readonly T[], random: RandomSource): T[] {
  return shuffle([...items], random);
}

/**
 * Exactly `howMany` distinct wrong numbers, never equal to `answer`, inside
 * `[min, max]`. Likely slips come first (`candidates`); the padding walk makes
 * the count a guarantee, never a hope.
 */
export function pickDistractors(answer: number, candidates: readonly number[], range: { min: number; max: number }, howMany = G2_CHOICES - 1): number[] {
  const taken = new Set<number>([answer]);
  const chosen: number[] = [];
  const take = (value: number) => {
    if (chosen.length >= howMany) return;
    if (!Number.isInteger(value) || value < range.min || value > range.max || taken.has(value)) return;
    taken.add(value);
    chosen.push(value);
  };
  for (const candidate of candidates) take(candidate);
  for (let offset = 1; chosen.length < howMany && offset <= range.max - range.min; offset += 1) {
    take(answer + offset);
    take(answer - offset);
  }
  if (chosen.length < howMany) throw new Error(`grade2: cannot build ${howMany} distractors for ${answer} in ${range.min}..${range.max}`);
  return chosen;
}

/** Wrong options that are strings (sentences): first `howMany` distinct candidates that differ from the answer and fail `isRight`. */
export function pickTextDistractors(answer: string, candidates: readonly string[], isRight: (value: string) => boolean, howMany = G2_CHOICES - 1): string[] {
  const chosen: string[] = [];
  for (const candidate of candidates) {
    if (chosen.length >= howMany) break;
    if (candidate === answer || chosen.includes(candidate) || isRight(candidate)) continue;
    chosen.push(candidate);
  }
  if (chosen.length < howMany) throw new Error(`grade2: only ${chosen.length} distractors for "${answer}"`);
  return chosen;
}

/**
 * Reads a typed whole number. Accepts surrounding spaces, leading zeros and
 * Arabic-Indic digits; rejects anything that is not a plain whole number.
 */
export function parseWholeNumber(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
  if (!/^\d{1,4}$/.test(normalized)) return null;
  return Number(normalized);
}

interface MakeQuestionInput {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: G2Payload;
  grade?: (value: string) => boolean;
}

export function makeQuestion(input: MakeQuestionInput): TrainingQuestion<G2Payload> {
  return { ...input };
}

function keyOf(question: TrainingQuestion<G2Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question is never asked twice in a row. */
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

/** One question generator per level, wrapped into a builder. */
export function builderFor(make: (difficulty: G2Difficulty, random: RandomSource, index: number) => TrainingQuestion<G2Payload>): G2Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

/** Wraps a pure builder into a training activity (practice only: no timed challenge for 7-8 year olds). */
export function createG2Activity(id: string, i18nPrefix: string, build: G2Builder, random: RandomSource = Math.random): TrainingActivityDefinition<G2Payload> {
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

/** `a × b` as shown. */
export function product(a: number, b: number): string {
  return `${a} ${TIMES} ${b}`;
}
