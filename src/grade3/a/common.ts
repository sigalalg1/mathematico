import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { difficultyOf, pick, pickDistractors, shuffledOptions } from '../../grade1Late/common';
import type { G3Difficulty, G3Payload } from './types';

export { difficultyOf, pick, pickDistractors, shuffledOptions, randomInt };
export type { RandomSource };

export const MINUS = '−';

/** Practice lengths: short sessions, practice only (no timed challenge). */
export const G3_QUESTION_COUNTS = [5, 10, 20];
export const G3_DEFAULT_QUESTION_COUNT = 5;

export interface G3BuildInput {
  difficultyId: string | null;
  count: number;
}

export type G3Builder = (input: G3BuildInput, random: RandomSource) => TrainingQuestion<G3Payload>[];

/** 3456 -> "3,456" (display only: answers and options stay plain digits). */
export function fmt(value: number): string {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Puts the thousands separator into every run of four or more digits of a text. */
export function fmtText(text: string): string {
  return text.replace(/\d{4,}/g, (run) => fmt(Number(run)));
}

/** Reads a typed whole number up to 99,999; accepts a thousands separator, spaces and Arabic-Indic digits. */
export function parseNumber(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[,\s]/g, '');
  if (!/^\d{1,5}$/.test(normalized)) return null;
  return Number(normalized);
}

export function digitAt(value: number, place: number): number {
  return Math.floor(value / 10 ** place) % 10;
}

export function hasZeroDigit(value: number): boolean {
  return String(value).includes('0');
}

function keyOf(question: TrainingQuestion<G3Payload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question is never asked twice in a row. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<G3Payload>): TrainingQuestion<G3Payload>[] {
  const questions: TrainingQuestion<G3Payload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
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

type NumericPayload = Omit<G3Payload, 'response' | 'optionStyle'> & { response?: G3Payload['response']; optionStyle?: G3Payload['optionStyle'] };

/** A numeric answer: multiple choice with plausible wrong numbers, or a typed number. Both are graded as numbers. */
export function numericQuestion(input: {
  id: string;
  prompt: string;
  answer: number;
  wrong: readonly number[];
  range: { min: number; max: number };
  payload: NumericPayload;
  random: RandomSource;
}): TrainingQuestion<G3Payload> {
  const { answer, random } = input;
  const wrong = pickDistractors(answer, input.wrong, input.range);
  return makeQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: String(answer),
    options: shuffledOptions(String(answer), wrong.map(String), random),
    payload: { response: 'choice', optionStyle: 'text', ...input.payload },
    grade: (value) => parseNumber(value) === answer,
  });
}

/** The number of lines a typed answer of this size needs: choices below, typing from the level the engine says. */
export const entryOr = (difficulty: G3Difficulty, from: G3Difficulty): G3Payload['response'] => {
  const order = ['basic', 'intermediate', 'hard'];
  return order.indexOf(difficulty) >= order.indexOf(from) ? 'entry' : 'choice';
};
