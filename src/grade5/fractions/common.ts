import type { TrainingActivityDefinition, TrainingQuestion } from '../../types/training';
import { randomInt, type RandomSource } from '../../utils/random';
import { difficultyOf, pick, pickDistractors, shuffledOptions } from '../../grade1Late/common';
import { fmtFrac, parseAnswer, sameValue, type Frac } from './frac';
import type { G5Difficulty, G5Payload } from './types';

export { difficultyOf, pick, pickDistractors, shuffledOptions, randomInt };
export type { RandomSource };

/** Practice lengths: short sessions, practice only (no timed challenge). */
export const G5_QUESTION_COUNTS = [5, 10, 20];
export const G5_DEFAULT_QUESTION_COUNT = 5;

export interface G5BuildInput {
  difficultyId: string | null;
  count: number;
}

export type G5Builder = (input: G5BuildInput, random: RandomSource) => TrainingQuestion<G5Payload>[];

/** Reads a typed whole number up to 9,999; accepts spaces and Arabic-Indic digits. */
export function parseNumber(raw: string): number | null {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[,\s]/g, '');
  if (!/^\d{1,4}$/.test(normalized)) return null;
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

export function makeQuestion(input: {
  id: string;
  prompt: string;
  answer: string;
  options: string[];
  payload: G5Payload;
  grade?: (value: string) => boolean;
}): TrainingQuestion<G5Payload> {
  return { ...input };
}

type PayloadInput = Omit<G5Payload, 'response' | 'optionStyle'> & { response?: G5Payload['response']; optionStyle?: G5Payload['optionStyle'] };

/** A whole-number answer: choose from plausible wrong numbers, or type it. Graded as a number. */
export function numericQuestion(input: {
  id: string;
  prompt: string;
  answer: number;
  wrong: readonly number[];
  range: { min: number; max: number };
  payload: PayloadInput;
  random: RandomSource;
  typed?: boolean;
}): TrainingQuestion<G5Payload> {
  const { answer, random } = input;
  const wrong = pickDistractors(answer, input.wrong, input.range);
  return makeQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: String(answer),
    options: input.typed ? [String(answer)] : shuffledOptions(String(answer), wrong.map(String), random),
    payload: { response: input.typed ? 'number' : 'choice', optionStyle: 'text', ...input.payload },
    grade: (value) => parseNumber(value) === answer,
  });
}

/** Three wrong fractions for a choice question: the likely slips first, then near values, never equal in value to the answer. */
export function wrongFractions(answer: Frac, slips: readonly Frac[], random: RandomSource, howMany = 3): Frac[] {
  const taken = new Set<string>([fmtFrac(answer)]);
  const chosen: Frac[] = [];
  const take = (candidate: Frac) => {
    if (chosen.length >= howMany) return;
    if (!Number.isInteger(candidate.n) || !Number.isInteger(candidate.d) || candidate.n < 1 || candidate.d < 2 || candidate.d > 99 || candidate.n > 199) return;
    if (taken.has(fmtFrac(candidate)) || sameValue(candidate, answer) || chosen.some((other) => sameValue(other, candidate))) return;
    taken.add(fmtFrac(candidate));
    chosen.push(candidate);
  };
  for (const slip of slips) take(slip);
  for (let attempt = 0; attempt < 200 && chosen.length < howMany; attempt += 1) {
    const dn = randomInt(random, -2, 2);
    const dd = randomInt(random, -2, 2);
    take({ n: answer.n + dn, d: answer.d + dd });
  }
  for (let step = 1; chosen.length < howMany && step < 40; step += 1) take({ n: answer.n + step, d: answer.d });
  if (chosen.length < howMany) throw new Error('grade5: cannot build wrong fractions');
  return chosen;
}

/** A multiple-choice question whose options are fractions or mixed numbers (the text forms of `frac.ts`). */
export function textChoiceQuestion(input: {
  id: string;
  prompt: string;
  answer: string;
  wrong: readonly string[];
  payload: PayloadInput;
  random: RandomSource;
}): TrainingQuestion<G5Payload> {
  const wrong = [...new Set(input.wrong.filter((value) => value !== input.answer))];
  if (wrong.length < 1) throw new Error('grade5: a choice question needs a wrong option');
  return makeQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: input.answer,
    options: shuffledOptions(input.answer, wrong.slice(0, 3), input.random),
    payload: { response: 'choice', optionStyle: 'text', ...input.payload },
  });
}

/** How strictly a typed fraction is graded: any equal value, or only the simplest form. */
export type FractionGrading = 'any' | 'simplest' | 'mixedForm';

/** Grades a typed fraction or mixed number by its value (so 6/8 = 3/4 = 0_3/4); `simplest` also wants the lowest terms. */
export function valueGrader(answer: Frac, grading: FractionGrading = 'any'): (value: string) => boolean {
  return (value) => {
    const typed = parseAnswer(value);
    if (!typed || !sameValue(typed, answer)) return false;
    if (grading === 'simplest' && gcdOf(typed.n, typed.d) !== 1) return false;
    if (grading === 'mixedForm') {
      // a whole number and a proper fraction (or just the whole number, or just a proper fraction below one whole)
      const parts = /^(?:(\d+)_)?(\d+)\/(\d+)$/.exec(value.trim());
      if (parts && Number(parts[2]) >= Number(parts[3])) return false;
      if (!parts && !/^\d+$/.test(value.trim())) return false;
      if (parts && parts[1] === undefined && answer.n >= answer.d) return false;
    }
    return true;
  };
}

function gcdOf(a: number, b: number): number {
  return b === 0 ? a : gcdOf(b, a % b);
}

/** The answer text and graded entry for a value: a fraction below one whole, a mixed number from one whole up. */
export function entryQuestion(input: {
  id: string;
  prompt: string;
  answerText: string;
  value: Frac;
  grading?: FractionGrading;
  payload: PayloadInput;
}): TrainingQuestion<G5Payload> {
  return makeQuestion({
    id: input.id,
    prompt: input.prompt,
    answer: input.answerText,
    options: [input.answerText],
    payload: { response: input.value.n >= input.value.d ? 'mixed' : 'fraction', optionStyle: 'text', ...input.payload },
    grade: valueGrader(input.value, input.grading ?? 'any'),
  });
}
