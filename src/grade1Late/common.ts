import type { TrainingActivityDefinition, TrainingQuestion } from '../types/training';
import { randomInt, type RandomSource } from '../utils/random';
import { shuffle } from '../utils/shuffle';
import type { G1Difficulty, G1Payload } from './types';

/** One correct answer plus three plausible near-misses. */
export const G1_CHOICES = 4;

/** Practice lengths. Short on purpose: these are 6-7 year olds. */
export const G1_QUESTION_COUNTS = [5, 10, 20];
export const G1_DEFAULT_QUESTION_COUNT = 5;

export function difficultyOf(value: string | null | undefined): G1Difficulty {
  return value === 'intermediate' || value === 'hard' ? value : 'basic';
}

/** Picks one entry of a non-empty list using the given random source. */
export function pick<T>(random: RandomSource, items: readonly T[]): T {
  return items[randomInt(random, 0, items.length - 1)];
}

/** Swaps the two digits of a two-digit number (47 -> 74); other numbers are returned unchanged. */
export function swapDigits(value: number): number {
  if (value < 10 || value > 99) return value;
  return (value % 10) * 10 + Math.floor(value / 10);
}

/**
 * Exactly `howMany` distinct wrong numbers, never equal to `answer`, all inside
 * `[min, max]`. Pedagogically likely slips come first (`candidates`); the
 * padding walk makes the count a guarantee, never a hope.
 */
export function pickDistractors(
  answer: number,
  candidates: readonly number[],
  range: { min: number; max: number },
  howMany = G1_CHOICES - 1,
): number[] {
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
  if (chosen.length < howMany) {
    throw new Error(`grade1: cannot build ${howMany} distractors for ${answer} in ${range.min}..${range.max}`);
  }
  return chosen;
}

/** Shuffles the right answer in with the wrong ones, with a seeded source. */
export function shuffledOptions(answer: string, wrong: readonly string[], random: RandomSource): string[] {
  return shuffle([answer, ...wrong], random);
}

/**
 * Reads a typed whole number. Accepts surrounding spaces, leading zeros and
 * Arabic-Indic digits; rejects anything that is not a plain whole number
 * (decimals, signs, text, empty input).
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
  payload: G1Payload;
  grade?: (value: string) => boolean;
}

export function makeQuestion(input: MakeQuestionInput): TrainingQuestion<G1Payload> {
  return { ...input };
}

/**
 * Builds `count` questions from a one-question generator, re-drawing a few
 * times so the identical question is never asked twice in a row.
 */
export function buildQuestions(
  count: number,
  generate: (index: number) => TrainingQuestion<G1Payload>,
): TrainingQuestion<G1Payload>[] {
  const questions: TrainingQuestion<G1Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

function keyOf(question: TrainingQuestion<G1Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

export interface G1BuildInput {
  difficultyId: string | null;
  count: number;
}

/**
 * Wraps a pure builder into a training activity. The builder always receives
 * its random source from here, so tests can replay a session with a fixed seed.
 */
export function createG1Activity(
  id: string,
  i18nPrefix: string,
  build: (input: G1BuildInput, random: RandomSource) => TrainingQuestion<G1Payload>[],
  random: RandomSource = Math.random,
): TrainingActivityDefinition<G1Payload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: G1_QUESTION_COUNTS,
      defaultQuestionCount: G1_DEFAULT_QUESTION_COUNT,
      difficulties: (['basic', 'intermediate', 'hard'] as const).map((level) => ({
        id: level,
        labelKey: `training.difficulty.${level}`,
        descriptionKey: `${i18nPrefix}.difficulty.${level}`,
      })),
      defaultDifficultyId: 'basic',
      // No timed personal challenge for 6-7 year olds: practice only.
      supportsChallenge: false,
      challengeQuestionCounts: [],
      paceRecordMinAccuracy: 1,
      rulesVersion: 1,
    },
    generateQuestions: ({ difficultyId, count }) => build({ difficultyId, count }, random),
  };
}
