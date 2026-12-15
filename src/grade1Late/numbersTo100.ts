import type { TrainingActivityDefinition, TrainingQuestion } from '../types/training';
import { randomInt, type RandomSource } from '../utils/random';
import {
  buildQuestions,
  createG1Activity,
  difficultyOf,
  makeQuestion,
  pick,
  pickDistractors,
  shuffledOptions,
  swapDigits,
  type G1BuildInput,
} from './common';
import type { G1Difficulty, G1Payload, TensOnes } from './types';

/**
 * A08 - numbers up to 100: sequence, grouping into tens, the hundred chart and
 * comparison. One engine, four activities; every generator is pure and takes
 * its random source, and every answer checker is a plain function.
 *
 * Product choices (not curriculum requirements) are marked "choice" below and
 * listed in docs/grade-1-progress-a08-a10.md.
 */

export type NumbersTo100SkillId = 'g1Seq100' | 'g1Group100' | 'g1Chart100' | 'g1Compare100';

export const NUMBERS_TO_100_SKILL_IDS: NumbersTo100SkillId[] = ['g1Seq100', 'g1Group100', 'g1Chart100', 'g1Compare100'];

const PREFIX = 'grade1Late.numbersTo100';
const MAX = 100;

// --- sequence ---------------------------------------------------------------

export interface SequenceSpec {
  terms: number[];
  step: number;
  /** Index of the hidden term. */
  blank: number;
}

const SEQUENCE_LENGTH = 5;

/**
 * choice: basic is "+1 up to 50"; intermediate adds "-1" and tens (starting on
 * a whole ten); hard adds counting by 2 and 5, tens from any start, and the
 * whole range 1..100.
 */
export function generateSequence(difficulty: G1Difficulty, random: RandomSource): SequenceSpec {
  let step: number;
  let max = MAX;
  let multiple = 1;
  if (difficulty === 'basic') {
    step = 1;
    max = 50;
  } else if (difficulty === 'intermediate') {
    step = pick(random, [1, -1, 10, -10]);
    if (Math.abs(step) === 10) multiple = 10;
  } else {
    step = pick(random, [2, -2, 5, -5, 10, -10, 1, -1]);
    if (Math.abs(step) === 5) multiple = 5;
  }
  const span = (SEQUENCE_LENGTH - 1) * Math.abs(step);
  const lo = step > 0 ? 1 : 1 + span;
  const hi = step > 0 ? max - span : max;
  const candidates: number[] = [];
  for (let value = lo; value <= hi; value += 1) if (value % multiple === 0) candidates.push(value);
  const start = pick(random, candidates);
  const terms = Array.from({ length: SEQUENCE_LENGTH }, (_, index) => start + index * step);
  return { terms, step, blank: randomInt(random, 0, SEQUENCE_LENGTH - 1) };
}

export function sequenceAnswer(spec: SequenceSpec): number {
  return spec.terms[spec.blank];
}

function sequenceQuestion(difficulty: G1Difficulty, random: RandomSource, index: number): TrainingQuestion<G1Payload> {
  const spec = generateSequence(difficulty, random);
  const answer = sequenceAnswer(spec);
  const direction = Math.sign(spec.step);
  const wrong = pickDistractors(
    answer,
    [answer + 1, answer - 1, answer + 10, answer - 10, answer - spec.step, answer + 2 * direction, swapDigits(answer)],
    { min: 1, max: MAX },
  );
  const shown = spec.terms.map((term, position) => (position === spec.blank ? null : term));
  return makeQuestion({
    id: `g1seq-${index}`,
    prompt: spec.terms.map((term, position) => (position === spec.blank ? '?' : String(term))).join(', '),
    answer: String(answer),
    options: shuffledOptions(String(answer), wrong.map(String), random),
    payload: {
      promptKey: `${PREFIX}.seq.prompt`,
      visual: { kind: 'sequence', terms: shown },
      response: 'choice',
      optionStyle: 'text',
      explainKey: spec.step > 0 ? `${PREFIX}.seq.explainUp` : `${PREFIX}.seq.explainDown`,
      explainParams: { step: Math.abs(spec.step) },
    },
  });
}

// --- grouping into tens and ones -------------------------------------------

export type GroupKind = 'count' | 'parts' | 'tensCount';

export interface GroupSpec {
  kind: GroupKind;
  tens: number;
  /** Loose ones; 10 or more means the pictured ones can still be regrouped. */
  ones: number;
  total: number;
}

export function totalOf(tens: number, ones: number): number {
  return tens * 10 + ones;
}

export function generateGroup(difficulty: G1Difficulty, random: RandomSource): GroupSpec {
  const kind: GroupKind =
    difficulty === 'basic' ? 'count' : difficulty === 'intermediate' ? pick(random, ['count', 'parts'] as const) : pick(random, ['count', 'parts', 'tensCount'] as const);

  if (kind === 'count') {
    if (difficulty === 'basic') {
      const tens = randomInt(random, 1, 4);
      const ones = randomInt(random, 0, 9);
      return { kind, tens, ones, total: totalOf(tens, ones) };
    }
    if (difficulty === 'intermediate') {
      const tens = randomInt(random, 1, 9);
      const ones = randomInt(random, 0, 9);
      return { kind, tens, ones, total: totalOf(tens, ones) };
    }
    // hard: some of the ones are already enough for another ten (regrouping), total stays under 100.
    const tens = randomInt(random, 1, 8);
    const ones = randomInt(random, 10, Math.min(19, 99 - tens * 10));
    return { kind, tens, ones, total: totalOf(tens, ones) };
  }

  if (kind === 'parts') {
    const tens = randomInt(random, 1, 9);
    const ones = randomInt(random, 1, 9);
    return { kind, tens, ones, total: totalOf(tens, ones) };
  }

  const total = randomInt(random, 11, MAX);
  return { kind, tens: Math.floor(total / 10), ones: total % 10, total };
}

/** `47` as the canonical tens-and-ones sum: `40 + 7`. */
export function tensOnesExpression(total: number): string {
  return `${Math.floor(total / 10) * 10} + ${total % 10}`;
}

/** True when `value` is an `a + b` sum with a whole ten first, a single digit second, and total `total`. */
export function isTensOnesOf(value: string, total: number): boolean {
  const match = /^(\d+) \+ (\d+)$/.exec(value);
  if (!match) return false;
  const tens = Number(match[1]);
  const ones = Number(match[2]);
  return tens % 10 === 0 && ones < 10 && tens + ones === total;
}

function groupQuestion(difficulty: G1Difficulty, random: RandomSource, index: number): TrainingQuestion<G1Payload> {
  const spec = generateGroup(difficulty, random);
  const { kind, tens, ones, total } = spec;

  if (kind === 'count') {
    const wrong = pickDistractors(
      total,
      [swapDigits(total), tens + ones, total + 1, total - 1, total + 10, total - 10, tens * 10 + (ones % 10)],
      { min: 1, max: MAX },
    );
    return makeQuestion({
      id: `g1grp-${index}`,
      prompt: `${tens} / ${ones}`,
      answer: String(total),
      options: shuffledOptions(String(total), wrong.map(String), random),
      payload: {
        promptKey: `${PREFIX}.group.countPrompt`,
        visual: { kind: 'blocks', tens, ones },
        response: 'choice',
        optionStyle: 'text',
        explainKey: ones >= 10 ? `${PREFIX}.group.explainRegroup` : `${PREFIX}.group.explainCount`,
      },
    });
  }

  if (kind === 'parts') {
    const answer = tensOnesExpression(total);
    const wrongValues = [
      `${ones * 10} + ${tens}`,
      `${tens} + ${ones}`,
      `${(tens + 1) * 10} + ${ones}`,
      `${tens * 10} + ${(ones % 9) + 1}`,
      `${Math.max(0, tens - 1) * 10} + ${ones}`,
    ].filter((candidate) => candidate !== answer && !isTensOnesOf(candidate, total));
    const wrong = [...new Set(wrongValues)].slice(0, 3);
    return makeQuestion({
      id: `g1grp-${index}`,
      prompt: String(total),
      answer,
      options: shuffledOptions(answer, wrong, random),
      payload: {
        promptKey: `${PREFIX}.group.partsPrompt`,
        promptParams: { number: total },
        visual: { kind: 'none' },
        math: String(total),
        response: 'choice',
        optionStyle: 'text',
        explainKey: `${PREFIX}.group.explainParts`,
      },
      grade: (value) => isTensOnesOf(value, total),
    });
  }

  const fullTens = Math.floor(total / 10);
  const wrong = pickDistractors(fullTens, [total % 10, fullTens + 1, fullTens - 1, fullTens + 2], { min: 0, max: 10 });
  return makeQuestion({
    id: `g1grp-${index}`,
    prompt: `${total}`,
    answer: String(fullTens),
    options: shuffledOptions(String(fullTens), wrong.map(String), random),
    payload: {
      promptKey: `${PREFIX}.group.tensCountPrompt`,
      visual: { kind: 'tensGroups', total },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.group.explainTensCount`,
    },
  });
}

// --- hundred chart ----------------------------------------------------------

export type ChartKind = 'missing' | 'relative';
export type ChartMove = 'plus1' | 'minus1' | 'plus10' | 'minus10' | 'plus20' | 'minus20';

const MOVE_DELTA: Record<ChartMove, number> = { plus1: 1, minus1: -1, plus10: 10, minus10: -10, plus20: 20, minus20: -20 };

/** Row (1-10) of a chart number; 10 is the last cell of row 1. */
export function chartRow(value: number): number {
  return Math.ceil(value / 10);
}

export function chartColumn(value: number): number {
  return ((value - 1) % 10) + 1;
}

export interface ChartSpec {
  kind: ChartKind;
  fromRow: number;
  toRow: number;
  hidden: number[];
  /** The cell shown as "?" (missing questions only). */
  target: number | null;
  /** The highlighted cell (relative questions only). */
  focus: number | null;
  move: ChartMove | null;
  answer: number;
}

function windowFor(rows: number[], minRows: number): { fromRow: number; toRow: number } {
  let fromRow = Math.min(...rows);
  let toRow = Math.max(...rows);
  // Grow the window one row at a time, alternating up and down, so the cells stay roughly centred.
  while (toRow - fromRow + 1 < minRows) {
    if ((toRow - fromRow) % 2 === 0 && fromRow > 1) fromRow -= 1;
    else if (toRow < 10) toRow += 1;
    else if (fromRow > 1) fromRow -= 1;
    else break;
  }
  return { fromRow, toRow };
}

function neighbours(value: number): number[] {
  const out: number[] = [];
  if (chartColumn(value) > 1) out.push(value - 1);
  if (chartColumn(value) < 10) out.push(value + 1);
  if (value - 10 >= 1) out.push(value - 10);
  if (value + 10 <= MAX) out.push(value + 10);
  return out;
}

function pickHidden(
  difficulty: G1Difficulty,
  fromRow: number,
  toRow: number,
  protectedCells: number[],
  random: RandomSource,
): number[] {
  const howMany = difficulty === 'basic' ? 0 : difficulty === 'intermediate' ? 3 : 6;
  const pool: number[] = [];
  for (let value = (fromRow - 1) * 10 + 1; value <= toRow * 10; value += 1) if (!protectedCells.includes(value)) pool.push(value);
  const hidden: number[] = [];
  while (hidden.length < howMany && pool.length > 0) {
    const [cell] = pool.splice(randomInt(random, 0, pool.length - 1), 1);
    hidden.push(cell);
  }
  return hidden.sort((a, b) => a - b);
}

export function generateChart(difficulty: G1Difficulty, random: RandomSource): ChartSpec {
  const kind: ChartKind = pick(random, ['missing', 'relative'] as const);
  const minRows = difficulty === 'hard' ? 4 : 3;

  if (kind === 'missing') {
    const target = randomInt(random, 1, MAX);
    const { fromRow, toRow } = windowFor([chartRow(target)], minRows);
    // The target always keeps at least one visible neighbour, so it can be worked out.
    const protectedCells = [target, ...neighbours(target).slice(0, 2)];
    const hidden = pickHidden(difficulty, fromRow, toRow, protectedCells, random);
    return { kind, fromRow, toRow, hidden, target, focus: null, move: null, answer: target };
  }

  const moves: ChartMove[] =
    difficulty === 'basic' ? ['plus1', 'minus1', 'plus10', 'minus10'] : difficulty === 'intermediate' ? ['plus1', 'minus1', 'plus10', 'minus10'] : ['plus10', 'minus10', 'plus20', 'minus20', 'plus1', 'minus1'];
  for (;;) {
    const move = pick(random, moves);
    const focus = randomInt(random, 1, MAX);
    const answer = focus + MOVE_DELTA[move];
    // One more / one less stays inside the same chart; no wrap around a row end.
    if (answer < 1 || answer > MAX) continue;
    if (Math.abs(MOVE_DELTA[move]) === 1 && chartRow(answer) !== chartRow(focus)) continue;
    const { fromRow, toRow } = windowFor([chartRow(focus), chartRow(answer)], minRows);
    const hidden = pickHidden(difficulty, fromRow, toRow, [focus, answer], random);
    return { kind, fromRow, toRow, hidden, target: null, focus, move, answer };
  }
}

function chartQuestion(difficulty: G1Difficulty, random: RandomSource, index: number): TrainingQuestion<G1Payload> {
  const spec = generateChart(difficulty, random);
  const { answer, focus, move } = spec;
  const wrong = pickDistractors(
    answer,
    [answer + 1, answer - 1, answer + 10, answer - 10, swapDigits(answer), answer + 9, answer - 9],
    { min: 1, max: MAX },
  );
  const visual = {
    kind: 'chart' as const,
    fromRow: spec.fromRow,
    toRow: spec.toRow,
    hidden: spec.hidden,
    target: spec.target,
    focus: spec.focus,
  };
  const payload: G1Payload =
    spec.kind === 'missing'
      ? {
          promptKey: `${PREFIX}.chart.missingPrompt`,
          visual,
          response: 'choice',
          optionStyle: 'text',
          explainKey: `${PREFIX}.chart.explainMissing`,
        }
      : {
          promptKey: `${PREFIX}.chart.${move}Prompt`,
          promptParams: { number: focus ?? 0 },
          visual,
          response: 'choice',
          optionStyle: 'text',
          explainKey: Math.abs(MOVE_DELTA[move!]) === 1 ? `${PREFIX}.chart.explainSide` : `${PREFIX}.chart.explainRows`,
        };
  return makeQuestion({
    id: `g1chart-${index}`,
    prompt: spec.kind === 'missing' ? `? (${answer})` : `${focus} ${move}`,
    answer: String(answer),
    options: shuffledOptions(String(answer), wrong.map(String), random),
    payload,
  });
}

// --- comparison --------------------------------------------------------------

export type CompareSign = '<' | '=' | '>';
export const COMPARE_SIGNS: CompareSign[] = ['<', '=', '>'];

/** The only place that decides which sign is right. */
export function compareNumbers(a: number, b: number): CompareSign {
  return a < b ? '<' : a > b ? '>' : '=';
}

/** 'A' / 'B' for the group with more (or fewer), 'same' for equal quantities. */
export type GroupChoice = 'A' | 'B' | 'same';

export function compareGroups(a: TensOnes, b: TensOnes, ask: 'more' | 'fewer'): GroupChoice {
  const left = totalOf(a.tens, a.ones);
  const right = totalOf(b.tens, b.ones);
  if (left === right) return 'same';
  const biggerIsA = left > right;
  return ask === 'more' ? (biggerIsA ? 'A' : 'B') : biggerIsA ? 'B' : 'A';
}

export function extremeOf(numbers: readonly number[], ask: 'largest' | 'smallest'): number {
  return ask === 'largest' ? Math.max(...numbers) : Math.min(...numbers);
}

export function generateNumberPair(difficulty: G1Difficulty, random: RandomSource): [number, number] {
  if (difficulty === 'basic') {
    // Different tens, numbers to 60: the tens digit alone decides.
    const tensA = randomInt(random, 1, 6);
    let tensB = randomInt(random, 1, 6);
    while (tensB === tensA) tensB = randomInt(random, 1, 6);
    return [tensA * 10 + randomInt(random, 0, 9), tensB * 10 + randomInt(random, 0, 9)];
  }
  if (difficulty === 'intermediate') {
    const a = randomInt(random, 10, 99);
    // Half the time the tens match, so the ones digits have to be compared.
    const sameTens = random() < 0.5;
    const b = sameTens ? Math.floor(a / 10) * 10 + randomInt(random, 0, 9) : randomInt(random, 10, 99);
    return [a, b];
  }
  const style = random();
  if (style < 0.35) {
    // Digit swaps (47 and 74): the classic place-value trap.
    const tens = randomInt(random, 1, 9);
    let ones = randomInt(random, 1, 9);
    while (ones === tens) ones = randomInt(random, 1, 9);
    const a = tens * 10 + ones;
    const b = ones * 10 + tens;
    return random() < 0.5 ? [a, b] : [b, a];
  }
  if (style < 0.55) {
    const value = randomInt(random, 10, MAX);
    return [value, value];
  }
  if (style < 0.8) {
    const tens = randomInt(random, 1, 9);
    const a = tens * 10 + randomInt(random, 0, 9);
    return [a, tens * 10 + randomInt(random, 0, 9)];
  }
  const nearTop = randomInt(random, 90, MAX);
  return random() < 0.5 ? [nearTop, randomInt(random, 80, 99)] : [randomInt(random, 80, 99), nearTop];
}

export function generateGroupPair(difficulty: G1Difficulty, random: RandomSource): { a: TensOnes; b: TensOnes } {
  if (difficulty === 'basic') {
    // Different tens, ones under ten: no regrouping.
    const tensA = randomInt(random, 1, 5);
    let tensB = randomInt(random, 1, 5);
    while (tensB === tensA) tensB = randomInt(random, 1, 5);
    return { a: { tens: tensA, ones: randomInt(random, 0, 9) }, b: { tens: tensB, ones: randomInt(random, 0, 9) } };
  }
  if (difficulty === 'intermediate') {
    // Same tens: only the ones can tell the groups apart.
    const tens = randomInt(random, 1, 8);
    const onesA = randomInt(random, 0, 9);
    let onesB = randomInt(random, 0, 9);
    while (onesB === onesA) onesB = randomInt(random, 0, 9);
    return { a: { tens, ones: onesA }, b: { tens, ones: onesB } };
  }
  // hard: one group has loose ones that regroup; half the time the totals are equal.
  const tens = randomInt(random, 2, 7);
  const ones = randomInt(random, 10, 19);
  const regrouped: TensOnes = { tens, ones };
  const total = totalOf(tens, ones);
  const equal = random() < 0.4;
  const other: TensOnes = equal
    ? { tens: Math.floor(total / 10), ones: total % 10 }
    : { tens: Math.max(1, Math.floor(total / 10) + pick(random, [-1, 1])), ones: randomInt(random, 0, 9) };
  return random() < 0.5 ? { a: regrouped, b: other } : { a: other, b: regrouped };
}

function compareQuestion(difficulty: G1Difficulty, random: RandomSource, index: number): TrainingQuestion<G1Payload> {
  const kinds = difficulty === 'basic' ? (['numbers', 'groups'] as const) : (['numbers', 'groups', 'extreme'] as const);
  const kind = pick(random, kinds);

  if (kind === 'numbers') {
    const [a, b] = generateNumberPair(difficulty, random);
    const answer = compareNumbers(a, b);
    return makeQuestion({
      id: `g1cmp-${index}`,
      prompt: `${a} ? ${b}`,
      answer,
      options: [...COMPARE_SIGNS],
      payload: {
        promptKey: `${PREFIX}.compare.numbersPrompt`,
        math: `${a} ? ${b}`,
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'sign',
        explainKey: Math.floor(a / 10) === Math.floor(b / 10) ? `${PREFIX}.compare.explainOnes` : `${PREFIX}.compare.explainTens`,
      },
    });
  }

  if (kind === 'groups') {
    const { a, b } = generateGroupPair(difficulty, random);
    const ask = difficulty === 'basic' ? 'more' : pick(random, ['more', 'fewer'] as const);
    const answer = compareGroups(a, b, ask);
    return makeQuestion({
      id: `g1cmp-${index}`,
      prompt: `${totalOf(a.tens, a.ones)} / ${totalOf(b.tens, b.ones)}`,
      answer,
      options: ['A', 'same', 'B'],
      payload: {
        promptKey: ask === 'more' ? `${PREFIX}.compare.groupsMore` : `${PREFIX}.compare.groupsFewer`,
        visual: { kind: 'blockPair', a, b },
        response: 'choice',
        optionStyle: 'group',
        explainKey: a.ones >= 10 || b.ones >= 10 ? `${PREFIX}.group.explainRegroup` : `${PREFIX}.compare.explainGroups`,
      },
    });
  }

  const size = difficulty === 'hard' ? 4 : 3;
  const ask = pick(random, ['largest', 'smallest'] as const);
  const numbers = new Set<number>();
  while (numbers.size < size) numbers.add(randomInt(random, 10, MAX));
  const list = [...numbers];
  const answer = extremeOf(list, ask);
  return makeQuestion({
    id: `g1cmp-${index}`,
    prompt: list.join(', '),
    answer: String(answer),
    options: shuffledOptions(String(answer), list.filter((value) => value !== answer).map(String), random),
    payload: {
      promptKey: ask === 'largest' ? `${PREFIX}.compare.largestPrompt` : `${PREFIX}.compare.smallestPrompt`,
      visual: { kind: 'none' },
      response: 'choice',
      optionStyle: 'text',
      explainKey: `${PREFIX}.compare.explainTens`,
    },
  });
}

// --- builders and activity definitions ---------------------------------------

type OneQuestion = (difficulty: G1Difficulty, random: RandomSource, index: number) => TrainingQuestion<G1Payload>;

function builderFor(make: OneQuestion) {
  return (input: G1BuildInput, random: RandomSource) => {
    const difficulty = difficultyOf(input.difficultyId);
    return buildQuestions(input.count, (index) => make(difficulty, random, index));
  };
}

export const buildSequenceQuestions = builderFor(sequenceQuestion);
export const buildGroupQuestions = builderFor(groupQuestion);
export const buildChartQuestions = builderFor(chartQuestion);
export const buildCompareQuestions = builderFor(compareQuestion);

export const NUMBERS_TO_100_BUILDERS: Record<NumbersTo100SkillId, ReturnType<typeof builderFor>> = {
  g1Seq100: buildSequenceQuestions,
  g1Group100: buildGroupQuestions,
  g1Chart100: buildChartQuestions,
  g1Compare100: buildCompareQuestions,
};

export const numbersTo100Activities: TrainingActivityDefinition<G1Payload>[] = NUMBERS_TO_100_SKILL_IDS.map((id) =>
  createG1Activity(id, `${PREFIX}.skills.${id}`, NUMBERS_TO_100_BUILDERS[id]),
);
