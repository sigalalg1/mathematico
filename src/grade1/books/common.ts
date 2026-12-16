import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { shuffle } from '../../utils/shuffle';
import { difficultyOf, parseWholeNumber, pick, pickDistractors, shuffledOptions } from '../../grade1Late/common';
import type { BDifficulty, BPayload, BShape, Pt } from './types';

export { difficultyOf, parseWholeNumber, pick, pickDistractors, shuffledOptions, randomInt, shuffle };
export type { RandomSource };

/** Practice lengths: short sessions, practice only (no timed challenge). */
export const BOOKS_QUESTION_COUNTS = [5, 10, 20];
export const BOOKS_DEFAULT_QUESTION_COUNT = 5;

export const ALL_SHAPES: readonly BShape[] = ['circle', 'square', 'triangle', 'star', 'diamond', 'heart'];

export interface BuildInput {
  difficultyId: string | null;
  count: number;
}

export type Builder = (input: BuildInput, random: RandomSource) => TrainingQuestion<BPayload>[];

function keyOf(question: TrainingQuestion<BPayload>): string {
  return `${question.payload?.promptKey ?? ''}|${question.prompt}|${question.answer}|${JSON.stringify(question.payload?.visual ?? '')}`;
}

/** Builds `count` questions, re-drawing a few times so the identical question is never asked twice in a row. */
export function buildQuestions(count: number, generate: (index: number) => TrainingQuestion<BPayload>): TrainingQuestion<BPayload>[] {
  const questions: TrainingQuestion<BPayload>[] = [];
  let previousKey = '';
  for (let index = 0; index < count; index += 1) {
    let question = generate(index);
    for (let attempt = 0; attempt < 8 && keyOf(question) === previousKey; attempt += 1) question = generate(index);
    previousKey = keyOf(question);
    questions.push(question);
  }
  return questions;
}

export function builderFor(make: (difficulty: BDifficulty, random: RandomSource, index: number) => TrainingQuestion<BPayload>): Builder {
  return (input, random) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

export function createBooksActivity(id: string, i18nPrefix: string, build: Builder, random: RandomSource = Math.random): TrainingActivityDefinition<BPayload> {
  return {
    id,
    i18nPrefix,
    capabilities: {
      questionCounts: BOOKS_QUESTION_COUNTS,
      defaultQuestionCount: BOOKS_DEFAULT_QUESTION_COUNT,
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

export function makeQuestion(input: { id: string; prompt: string; answer: string; options: string[]; payload: BPayload; grade?: (value: string) => boolean }): TrainingQuestion<BPayload> {
  return { ...input };
}

/** A multiple-choice question whose options are given (already distinct, the answer among them), shuffled with the seeded source. */
export function choiceQuestion(input: {
  id: string;
  prompt: string;
  answer: string;
  wrong: readonly string[];
  payload: Omit<BPayload, 'response'> & { response?: BPayload['response'] };
  random: RandomSource;
  keepOrder?: boolean;
}): TrainingQuestion<BPayload> {
  const unique = [...new Set(input.wrong.filter((value) => value !== input.answer))];
  if (unique.length !== input.wrong.length) throw new Error(`grade1Books: duplicate or equal wrong options for ${input.id}`);
  const options = input.keepOrder ? [input.answer, ...unique].sort() : shuffledOptions(input.answer, unique, input.random);
  return makeQuestion({ id: input.id, prompt: input.prompt, answer: input.answer, options, payload: { response: 'choice', ...input.payload } });
}

/** A whole-number answer picked from four numbers. */
export function numberQuestion(input: {
  id: string;
  prompt: string;
  answer: number;
  slips: readonly number[];
  range: { min: number; max: number };
  payload: Omit<BPayload, 'response' | 'optionStyle'> & { optionStyle?: BPayload['optionStyle'] };
  random: RandomSource;
}): TrainingQuestion<BPayload> {
  const wrong = pickDistractors(input.answer, input.slips, input.range);
  return makeQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: String(input.answer),
    options: shuffledOptions(String(input.answer), wrong.map(String), input.random),
    payload: { response: 'choice', optionStyle: 'text', ...input.payload },
  });
}

/** `count` distinct shapes in random order. */
export function distinctShapes(random: RandomSource, count: number, from: readonly BShape[] = ALL_SHAPES): BShape[] {
  return shuffle([...from], random).slice(0, count);
}

/**
 * Scattered positions for `count` objects: they sit on distinct cells of a grid (so nothing overlaps) with a small
 * seeded jitter. The picture is built from exactly these points.
 */
export function scatterPoints(random: RandomSource, count: number, width = 340, height = 230): Pt[] {
  const cols = 6;
  const rows = 4;
  const cellW = width / cols;
  const cellH = height / rows;
  const cells = shuffle(Array.from({ length: cols * rows }, (_, i) => i), random).slice(0, count);
  return cells.map((cell) => ({
    x: Math.round((cell % cols) * cellW + cellW / 2 + (random() - 0.5) * cellW * 0.3),
    y: Math.round(Math.floor(cell / cols) * cellH + cellH / 2 + (random() - 0.5) * cellH * 0.3),
  }));
}

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Reads `a,b` pairs (`frames` answers). */
export function parsePair(value: string): [number, number] | null {
  const match = /^(\d+),(\d+)$/.exec(value.trim());
  return match ? [Number(match[1]), Number(match[2])] : null;
}
