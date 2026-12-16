import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { difficultyOf, pick, pickDistractors, shuffledOptions } from '../../grade1Late/common';
import type { G5Difficulty, G5Payload } from './types';

export { difficultyOf, pick, pickDistractors, shuffledOptions, randomInt };
export type { RandomSource };

export const MINUS = '−';
export const TIMES = '×';
export const DIVIDE = ':';

/** Practice lengths: practice only (no timed challenge). */
export const G5_QUESTION_COUNTS = [5, 10, 20];
export const G5_DEFAULT_QUESTION_COUNT = 5;

export interface G5BuildInput {
  difficultyId: string | null;
  count: number;
}
export type G5Builder = (input: G5BuildInput, random: RandomSource) => TrainingQuestion<G5Payload>[];

/** 1234567 -> "1,234,567" (display only: answers and options stay plain digits). */
export function fmt(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Puts the thousands separator into every run of four or more digits of a text. */
export function fmtText(text: string): string {
  return text.replace(/\d{4,}/g, (run) => fmt(Number(run)));
}

/** Reads a typed whole number up to 12 digits; accepts a thousands separator, spaces and Arabic-Indic digits. */
export function parseNumber(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[,\s]/g, '');
  if (!/^\d{1,12}$/.test(normalized)) return null;
  return Number(normalized);
}

function keyOf(question: TrainingQuestion<G5Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question is never asked twice in a row. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<G5Payload>): TrainingQuestion<G5Payload>[] {
  const questions: TrainingQuestion<G5Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

export function builderFor(make: (difficulty: G5Difficulty, random: RandomSource, index: number) => TrainingQuestion<G5Payload>): G5Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

export function createG5Activity(id: string, i18nPrefix: string, build: G5Builder, random: RandomSource = Math.random): TrainingActivityDefinition<G5Payload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: G5_QUESTION_COUNTS,
      defaultQuestionCount: G5_DEFAULT_QUESTION_COUNT,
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

type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle' | 'visual'> & { visual?: G5Payload['visual']; response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

function fill(payload: PayloadInput): G5Payload {
  return { visual: { kind: 'none' }, response: 'choice', optionStyle: 'text', ...payload };
}

/** A numeric answer: multiple choice with plausible wrong numbers, or a typed number. Both are graded as numbers. */
export function numericQuestion(input: {
  id: string;
  prompt: string;
  answer: number;
  wrong: readonly number[];
  range?: { min: number; max: number };
  payload: PayloadInput;
  random: RandomSource;
}): TrainingQuestion<G5Payload> {
  const { answer, random } = input;
  const range = input.range ?? { min: 0, max: Math.max(answer * 10, answer + 50) };
  const wrong = pickDistractors(answer, input.wrong, range);
  return {
    id: input.id,
    prompt: input.prompt,
    answer: String(answer),
    options: shuffledOptions(String(answer), wrong.map(String), random),
    payload: fill(input.payload),
    grade: (value) => parseNumber(value) === answer,
  };
}

/** A text answer chosen from options (Roman numerals, times, expressions, signs). Wrong options are made distinct and exactly three. */
export function textQuestion(input: {
  id: string;
  prompt: string;
  answer: string;
  wrong: readonly string[];
  payload: PayloadInput;
  random: RandomSource;
  /** How many wrong options to keep (default 3). */
  howMany?: number;
}): TrainingQuestion<G5Payload> {
  const howMany = input.howMany ?? 3;
  const unique = [...new Set(input.wrong)].filter((value) => value !== input.answer).slice(0, howMany);
  if (unique.length < howMany) throw new Error(`grade5: only ${unique.length} distinct wrong options for ${input.prompt}`);
  return {
    id: input.id,
    prompt: input.prompt,
    answer: input.answer,
    options: shuffledOptions(input.answer, unique, input.random),
    payload: fill({ ...input.payload, response: 'choice' }),
  };
}

/** Typed from this level on, otherwise choices. */
export const entryOr = (difficulty: G5Difficulty, from: G5Difficulty): G5Payload['response'] => {
  const order = ['basic', 'intermediate', 'hard'];
  return order.indexOf(difficulty) >= order.indexOf(from) ? 'entry' : 'choice';
};

export function sumOf(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}
