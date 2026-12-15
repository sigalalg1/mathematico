import type { TrainingActivityDefinition, TrainingQuestion } from '../types/training';
import { randomInt, type RandomSource } from '../utils/random';
import {
  buildQuestions,
  createG1Activity,
  difficultyOf,
  makeQuestion,
  parseWholeNumber,
  pick,
  pickDistractors,
  shuffledOptions,
  type G1BuildInput,
} from './common';
import type { G1Difficulty, G1Payload } from './types';

/**
 * A09 - adding and subtracting whole tens (30 + 20, 70 - 30, 40 + ? = 90).
 *
 * Everything is built in units of ten and multiplied by ten at the end, so an
 * operand is a whole ten by construction, a total never passes 100 and a
 * difference is never negative. This deliberately does NOT open general
 * addition and subtraction to 100: only whole tens.
 */

export type WholeTensSkillId = 'g1TensAdd' | 'g1TensSub' | 'g1TensMissing';
export const WHOLE_TENS_SKILL_IDS: WholeTensSkillId[] = ['g1TensAdd', 'g1TensSub', 'g1TensMissing'];

const PREFIX = 'grade1Late.wholeTens';
const MINUS = '−';

export type TensOperator = '+' | typeof MINUS;
/** Which of the three numbers the child has to find. */
export type TensUnknown = 'result' | 'second' | 'first';

export interface TensProblem {
  operator: TensOperator;
  first: number;
  second: number;
  result: number;
  unknown: TensUnknown;
  answer: number;
}

function problem(operator: TensOperator, firstTens: number, secondTens: number, unknown: TensUnknown): TensProblem {
  const first = firstTens * 10;
  const second = secondTens * 10;
  const result = operator === '+' ? first + second : first - second;
  const answer = unknown === 'result' ? result : unknown === 'second' ? second : first;
  return { operator, first, second, result, unknown, answer };
}

/** The expression as shown, left to right, with `?` where the answer goes. */
export function tensExpression(p: TensProblem): string {
  const first = p.unknown === 'first' ? '?' : String(p.first);
  const second = p.unknown === 'second' ? '?' : String(p.second);
  const result = p.unknown === 'result' ? '?' : String(p.result);
  return `${first} ${p.operator} ${second} = ${result}`;
}

/** Soundness: every claim the difficulty copy makes, re-checked on every generated problem. */
export function assertSoundTensProblem(p: TensProblem): void {
  const { first, second, result, operator } = p;
  for (const value of [first, second, result]) {
    if (!Number.isInteger(value) || value < 0 || value > 100 || value % 10 !== 0) {
      throw new Error(`whole tens: ${value} is not a whole ten in 0..100`);
    }
  }
  if (operator === '+' ? first + second !== result : first - second !== result) {
    throw new Error(`whole tens: ${first} ${operator} ${second} is not ${result}`);
  }
  if (p.unknown !== 'result' && (p.answer === 0 || p.answer % 10 !== 0)) {
    throw new Error('whole tens: a missing number must be a non-zero whole ten');
  }
}

/** Addition: operands start at 10, the total never passes 50 (basic) or 100. */
export function generateTensAdd(difficulty: G1Difficulty, random: RandomSource): TensProblem {
  const maxSum = difficulty === 'basic' ? 5 : 10;
  const firstTens = randomInt(random, 1, maxSum - 1);
  const secondTens = randomInt(random, 1, maxSum - firstTens);
  return problem('+', firstTens, secondTens, 'result');
}

/** Subtraction: hard may land on 0 (50 - 50), the other levels always leave a ten. */
export function generateTensSub(difficulty: G1Difficulty, random: RandomSource): TensProblem {
  const maxFirst = difficulty === 'basic' ? 5 : 10;
  const firstTens = randomInt(random, 2, maxFirst);
  const secondTens = randomInt(random, 1, difficulty === 'hard' ? firstTens : firstTens - 1);
  return problem(MINUS, firstTens, secondTens, 'result');
}

/** Missing-number forms. Basic keeps to 50 and finds the second number; intermediate and hard use all forms to 100. */
export function generateTensMissing(difficulty: G1Difficulty, random: RandomSource): TensProblem {
  const maxTotal = difficulty === 'basic' ? 5 : 10;
  const forms: Array<{ op: TensOperator; unknown: TensUnknown }> =
    difficulty === 'basic'
      ? [
          { op: '+', unknown: 'second' },
          { op: MINUS, unknown: 'second' },
        ]
      : [
          { op: '+', unknown: 'second' },
          { op: '+', unknown: 'first' },
          { op: MINUS, unknown: 'second' },
          { op: MINUS, unknown: 'first' },
        ];
  const form = pick(random, forms);
  if (form.op === '+') {
    const firstTens = randomInt(random, 1, maxTotal - 1);
    return problem('+', firstTens, randomInt(random, 1, maxTotal - firstTens), form.unknown);
  }
  const firstTens = randomInt(random, 2, maxTotal);
  return problem(MINUS, firstTens, randomInt(random, 1, firstTens - 1), form.unknown);
}

function tensQuestion(
  make: (difficulty: G1Difficulty, random: RandomSource) => TensProblem,
): (difficulty: G1Difficulty, random: RandomSource, index: number) => TrainingQuestion<G1Payload> {
  return (difficulty, random, index) => {
    const p = make(difficulty, random);
    assertSoundTensProblem(p);
    const { answer } = p;
    const wrong = pickDistractors(
      answer,
      [
        answer >= 10 ? answer / 10 : -1,
        answer + 10,
        answer - 10,
        p.operator === '+' ? Math.abs(p.first - p.second) : p.first + p.second,
        answer + 20,
        answer - 20,
      ],
      { min: answer === 0 ? 0 : 1, max: 100 },
    );
    const firstTens = p.first / 10;
    const secondTens = p.second / 10;
    const showPicture = difficulty === 'basic' && p.unknown === 'result';
    const visual: G1Payload['visual'] = !showPicture
      ? { kind: 'none' }
      : p.operator === '+'
        ? { kind: 'tensSum', first: firstTens, second: secondTens }
        : { kind: 'blocks', tens: firstTens, ones: 0, crossedTens: secondTens };
    return makeQuestion({
      id: `g1tens-${index}`,
      prompt: tensExpression(p),
      answer: String(answer),
      options: shuffledOptions(String(answer), wrong.map(String), random),
      payload: {
        promptKey: `${PREFIX}.prompt.${p.unknown === 'result' ? 'result' : 'missing'}`,
        math: tensExpression(p),
        visual,
        response: difficulty === 'hard' ? 'entry' : 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.explain.${p.unknown === 'result' ? (p.operator === '+' ? 'add' : 'sub') : 'missing'}`,
        explainParams: { a: firstTens, b: secondTens },
      },
      // Typed and chosen answers are both read as a number: " 050 " equals 50.
      grade: (value) => parseWholeNumber(value) === answer,
    });
  };
}

function builderFor(make: ReturnType<typeof tensQuestion>) {
  return (input: G1BuildInput, random: RandomSource) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

export const buildTensAddQuestions = builderFor(tensQuestion(generateTensAdd));
export const buildTensSubQuestions = builderFor(tensQuestion(generateTensSub));
export const buildTensMissingQuestions = builderFor(tensQuestion(generateTensMissing));

export const WHOLE_TENS_BUILDERS: Record<WholeTensSkillId, ReturnType<typeof builderFor>> = {
  g1TensAdd: buildTensAddQuestions,
  g1TensSub: buildTensSubQuestions,
  g1TensMissing: buildTensMissingQuestions,
};

export const wholeTensActivities: TrainingActivityDefinition<G1Payload>[] = WHOLE_TENS_SKILL_IDS.map((id) =>
  createG1Activity(id, `${PREFIX}.skills.${id}`, WHOLE_TENS_BUILDERS[id]),
);
