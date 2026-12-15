import { columnMarks, digitCount, regroupsAt, resultOf } from '../../grade2/a/columns';
import type { G2Operator } from '../../grade2/a/types';
import { builderFor, createG3Activity, digitAt, entryOr, hasZeroDigit, makeQuestion, MINUS, numericQuestion, pick, randomInt, type G3Builder, type RandomSource } from './common';
import type { G3Difficulty, G3Payload, Scale } from './types';

/**
 * C04 / C08 - adding and subtracting to 1,000 and to 10,000: the vertical layout (with regrouping), mental
 * calculation of the horizontal exercise, and questions about the columns. The level is the amount of regrouping:
 * basic none, intermediate one or two columns (with the marks shown), hard more, with zeros in the minuend.
 */

export type Op = G2Operator;

export interface VerticalProblem {
  scale: Scale;
  op: Op;
  top: number;
  bottom: number;
  result: number;
}

const columnsOf = (scale: Scale): number => (scale === 1000 ? 3 : 4);

/** How many columns carry (addition) or borrow (subtraction). */
export function regroupCount(op: Op, top: number, bottom: number): number {
  return columnMarks(op, top, bottom).filter((mark) => (op === '+' ? mark.carryIn : mark.plus10)).length;
}

function regroupOk(count: number, scale: Scale, difficulty: G3Difficulty): boolean {
  if (difficulty === 'basic') return count === 0;
  if (difficulty === 'intermediate') return scale === 1000 ? count === 1 : count >= 1 && count <= 2;
  return count >= 2;
}

export function generateVertical(scale: Scale, op: Op, difficulty: G3Difficulty, random: RandomSource): VerticalProblem {
  const d = columnsOf(scale);
  const lowest = 10 ** (d - 1);
  const hard = difficulty === 'hard';
  const resultMax = hard ? scale : scale - 1;
  for (let attempt = 0; attempt < 4000; attempt += 1) {
    let top: number;
    let bottom: number;
    const bottomLow = hard && random() < 0.4 ? lowest / 10 + 1 : lowest; // hard: sometimes one digit shorter
    if (op === '+') {
      top = randomInt(random, lowest, resultMax - bottomLow);
      bottom = randomInt(random, bottomLow, resultMax - top);
    } else {
      top = hard && random() < 0.12 ? scale : randomInt(random, lowest + 1, scale - 1);
      if (top > resultMax) continue;
      bottom = randomInt(random, bottomLow, top - 1);
      if (hard && attempt < 2500 && random() < 0.6 && !hasZeroDigit(top)) continue; // zeros in the minuend: borrowing across a zero
    }
    const result = resultOf(op, top, bottom);
    if (result < 1 || result > resultMax) continue;
    if (!regroupOk(regroupCount(op, top, bottom), scale, difficulty)) continue;
    return { scale, op, top, bottom, result };
  }
  return op === '+' ? { scale, op, top: scale === 1000 ? 478 : 4578, bottom: scale === 1000 ? 256 : 2756, result: scale === 1000 ? 734 : 7334 } : { scale, op, top: scale === 1000 ? 503 : 5003, bottom: scale === 1000 ? 178 : 1678, result: scale === 1000 ? 325 : 3325 };
}

export function assertSoundVertical(p: VerticalProblem, difficulty: G3Difficulty): void {
  if (resultOf(p.op, p.top, p.bottom) !== p.result || p.result < 1) throw new Error('vertical: wrong result');
  if (p.result > (difficulty === 'hard' ? p.scale : p.scale - 1)) throw new Error('vertical: result outside the range');
  if (digitCount(p.top) < columnsOf(p.scale) && !(p.top === p.scale)) throw new Error('vertical: minuend too short');
  if (!regroupOk(regroupCount(p.op, p.top, p.bottom), p.scale, difficulty)) throw new Error('vertical: wrong amount of regrouping for the level');
  if (p.op === MINUS && p.top <= p.bottom) throw new Error('vertical: minuend must be larger');
}

/** Slips of column arithmetic: carry forgotten or added twice, borrow forgotten, smaller digit taken from larger. */
export function verticalWrong(p: VerticalProblem): number[] {
  const { op, top, bottom, result } = p;
  const tens = [10, 100, 1000];
  if (op === '+') return [...tens.flatMap((unit) => [result - unit, result + unit]), result + 1, result - 1];
  let swapped = 0;
  for (let column = 0; column < digitCount(top); column += 1) swapped += Math.abs(digitAt(top, column) - digitAt(bottom, column)) * 10 ** column;
  return [swapped, ...tens.flatMap((unit) => [result + unit, result - unit]), top + bottom];
}

export function verticalBuilder(scale: Scale, op: Op): G3Builder {
  const tag = scale === 1000 ? 'k' : 'm';
  return builderFor((difficulty, random, index) => {
    const p = generateVertical(scale, op, difficulty, random);
    assertSoundVertical(p, difficulty);
    return numericQuestion({
      id: `g3v${op === '+' ? 'a' : 's'}${tag}-${index}`,
      prompt: `${p.top} ${op} ${p.bottom}`,
      answer: p.result,
      wrong: verticalWrong(p),
      range: { min: 0, max: scale },
      random,
      payload: {
        promptKey: `grade3A.addSub.prompt.${op === '+' ? 'add' : 'sub'}`,
        visual: { kind: 'vertical', op, top: p.top, bottom: p.bottom, marks: difficulty === 'intermediate', filled: 0, blank: null, shift: 0 },
        response: entryOr(difficulty, 'intermediate'),
        explainKey: `grade3A.addSub.explain.${op === '+' ? 'add' : 'sub'}`,
      },
    });
  });
}

// --- mental calculation ------------------------------------------------------------------------------------------------------

export interface MentalProblem {
  scale: Scale;
  op: Op;
  a: number;
  b: number;
  result: number;
  /** result: a op b = ?   missing: a op ? = result */
  form: 'result' | 'missing';
}

const multiple = (random: RandomSource, unit: number, lo: number, hi: number): number => unit * randomInt(random, Math.ceil(lo / unit), Math.floor(hi / unit));

/** The operands of the level: which unit each one is a multiple of. */
function mentalOperands(scale: Scale, difficulty: G3Difficulty, op: Op, random: RandomSource): { a: number; b: number } {
  const big = scale === 1000 ? 100 : 1000; // whole hundreds (1,000 scale) / whole thousands (10,000 scale)
  const mid = scale === 1000 ? 10 : 100;
  const low = scale === 1000 ? 100 : 1000;
  const top = scale - 1;
  if (difficulty === 'basic') {
    const a = random() < 0.5 ? multiple(random, big, low, top) : randomInt(random, low, top);
    return { a, b: multiple(random, big, big, op === '+' ? top : Math.max(big, a - 1)) };
  }
  if (difficulty === 'intermediate') return { a: multiple(random, mid, low, top), b: multiple(random, mid, mid, top) };
  // hard: a number with ones or tens, and a smaller one, often crossing the next hundred / thousand
  const a = random() < 0.4 ? multiple(random, mid, low, top) : randomInt(random, low, top);
  const bUnit = scale === 1000 ? pick(random, [1, 1, 10]) : pick(random, [10, 100, 100]);
  return { a, b: multiple(random, bUnit, bUnit === 1 ? 11 : bUnit, scale === 1000 ? 99 : 2999) };
}

export function generateMental(scale: Scale, op: Op, difficulty: G3Difficulty, random: RandomSource): MentalProblem {
  const resultMax = difficulty === 'hard' ? scale : scale - 1;
  const cross = scale === 1000 ? 100 : 1000;
  for (let attempt = 0; attempt < 3000; attempt += 1) {
    const { a, b } = mentalOperands(scale, difficulty, op, random);
    if (op === MINUS && a <= b) continue;
    const result = resultOf(op, a, b);
    if (result < 1 || result > resultMax) continue;
    if (difficulty === 'hard' && attempt < 1500) {
      const crosses = op === '+' ? (a % cross) + (b % cross) >= cross : a % cross < b % cross;
      if (!crosses) continue;
    }
    const missing = difficulty === 'hard' && random() < 0.3;
    return { scale, op, a, b, result, form: missing ? 'missing' : 'result' };
  }
  return op === '+' ? { scale, op, a: 300, b: 400, result: 700, form: 'result' } : { scale, op, a: 700, b: 300, result: 400, form: 'result' };
}

export function assertSoundMental(p: MentalProblem, difficulty: G3Difficulty): void {
  if (resultOf(p.op, p.a, p.b) !== p.result || p.result < 1 || p.a < 1 || p.b < 1) throw new Error('mental: wrong result');
  if (p.result > (difficulty === 'hard' ? p.scale : p.scale - 1)) throw new Error('mental: result outside the range');
  if (p.op === MINUS && p.a <= p.b) throw new Error('mental: minuend must be larger');
  if (difficulty === 'basic' && p.b % (p.scale === 1000 ? 100 : 1000) !== 0) throw new Error('mental: basic adds whole hundreds / thousands');
  if (difficulty === 'intermediate' && (p.a % (p.scale === 1000 ? 10 : 100) !== 0 || p.b % (p.scale === 1000 ? 10 : 100) !== 0)) throw new Error('mental: intermediate uses whole tens / hundreds');
  if (p.form === 'missing' && difficulty !== 'hard') throw new Error('mental: missing numbers are hard only');
}

export function mentalBuilder(scale: Scale): G3Builder {
  const tag = scale === 1000 ? 'k' : 'm';
  return builderFor((difficulty, random, index) => {
    const op = pick(random, ['+', MINUS] as const);
    const p = generateMental(scale, op, difficulty, random);
    assertSoundMental(p, difficulty);
    const missing = p.form === 'missing';
    const answer = missing ? p.b : p.result;
    const wrong = missing
      ? [p.result + p.a, p.a + p.b, p.b + 10, p.b - 10, p.b + 100, p.b - 100]
      : [p.result + 10, p.result - 10, p.result + 100, p.result - 100, p.op === '+' ? Math.abs(p.a - p.b) : p.a + p.b, p.result + 1000, p.result - 1000, p.result + 1];
    return numericQuestion({
      id: `g3m${tag}-${index}`,
      prompt: missing ? `${p.a} ${op} ? = ${p.result}` : `${p.a} ${op} ${p.b}`,
      answer,
      wrong,
      range: { min: 0, max: scale },
      random,
      payload: {
        promptKey: `grade3A.addSub.prompt.${missing ? 'mentalMissing' : 'mental'}`,
        math: missing ? `${p.a} ${op} ? = ${p.result}` : `${p.a} ${op} ${p.b} = ?`,
        visual: { kind: 'none' },
        response: entryOr(difficulty, 'intermediate'),
        explainKey: `grade3A.addSub.explain.mental${scale}`,
      },
    });
  });
}

// --- columns -------------------------------------------------------------------------------------------------------------------

export type ColumnsKind = 'align' | 'digit' | 'regroup';

export interface ColumnsSpec {
  kind: ColumnsKind;
  problem: VerticalProblem;
  /** digit / regroup: the column asked about (0 = ones). */
  column: number;
  answer: string;
}

const COLUMN_NAMES = ['ones', 'tens', 'hundreds', 'thousands'] as const;

export function generateColumns(scale: Scale, difficulty: G3Difficulty, random: RandomSource): ColumnsSpec {
  const op = pick(random, ['+', MINUS] as const);
  const kind: ColumnsKind =
    difficulty === 'basic' ? pick(random, ['align', 'digit', 'digit'] as const) : difficulty === 'intermediate' ? pick(random, ['digit', 'regroup', 'regroup', 'align'] as const) : pick(random, ['regroup', 'regroup', 'digit', 'align'] as const);
  if (kind === 'align') {
    const d = columnsOf(scale);
    const top = randomInt(random, 10 ** (d - 1) + 1, 10 ** d - 1);
    const bottom = randomInt(random, 2, random() < 0.5 ? 9 : 10 ** (d - 1) - 1);
    return { kind, problem: { scale, op, top, bottom, result: resultOf(op, top, bottom) }, column: 0, answer: 'shift0' };
  }
  const problem = generateVertical(scale, op, difficulty, random);
  const columns = columnsOf(scale);
  const column = kind === 'digit' ? Math.min(digitCount(problem.result) - 1, randomInt(random, 0, difficulty === 'basic' ? 1 : columns - 1)) : randomInt(random, 0, columns - 2);
  const answer = kind === 'digit' ? String(digitAt(problem.result, column)) : regroupsAt(op, problem.top, problem.bottom, column) ? 'yes' : 'no';
  return { kind, problem, column, answer };
}

export function assertSoundColumns(spec: ColumnsSpec): void {
  const { problem: p, kind, column } = spec;
  if (kind === 'digit' && (column >= digitCount(p.result) || spec.answer !== String(digitAt(p.result, column)))) throw new Error('columns: wrong digit');
  if (kind === 'regroup' && spec.answer !== (regroupsAt(p.op, p.top, p.bottom, column) ? 'yes' : 'no')) throw new Error('columns: wrong regroup answer');
  if (kind === 'align' && digitCount(p.bottom) >= digitCount(p.top)) throw new Error('columns: the bottom number must be shorter');
}

export function columnsBuilder(scale: Scale): G3Builder {
  const tag = scale === 1000 ? 'k' : 'm';
  const prefix = 'grade3A.addSub.prompt';
  return builderFor((difficulty, random, index) => {
    const spec = generateColumns(scale, difficulty, random);
    assertSoundColumns(spec);
    const { problem: p, kind, column } = spec;
    const columnWord = `i18n:grade3A.addSub.column.${COLUMN_NAMES[column]}`;
    if (kind === 'align') {
      return makeQuestion({
        id: `g3c${tag}-${index}`,
        prompt: `${p.top} ${p.op} ${p.bottom}`,
        answer: spec.answer,
        options: pick(random, [['shift0', 'shift1', 'shift2'], ['shift1', 'shift0', 'shift2'], ['shift2', 'shift1', 'shift0']]),
        payload: { promptKey: `${prefix}.align`, math: `${p.top} ${p.op} ${p.bottom}`, visual: { kind: 'none' }, response: 'choice', optionStyle: 'layout', layout: { op: p.op, top: p.top, bottom: p.bottom }, explainKey: 'grade3A.addSub.explain.align' },
      });
    }
    const visual: G3Payload['visual'] = { kind: 'vertical', op: p.op, top: p.top, bottom: p.bottom, marks: false, filled: kind === 'digit' ? column : 0, blank: kind === 'digit' ? column : null, shift: 0 };
    if (kind === 'digit') {
      const digit = Number(spec.answer);
      return numericQuestion({
        id: `g3c${tag}-${index}`,
        prompt: `${p.top} ${p.op} ${p.bottom} ${column}`,
        answer: digit,
        wrong: [digit + 1, digit - 1, digitAt(p.top, column), digitAt(p.bottom, column), (digit + 9) % 10],
        range: { min: 0, max: 9 },
        random,
        payload: { promptKey: `${prefix}.digit`, promptParams: { column: columnWord }, visual, explainKey: 'grade3A.addSub.explain.digit' },
      });
    }
    return makeQuestion({
      id: `g3c${tag}-${index}`,
      prompt: `${p.top} ${p.op} ${p.bottom} ${column}`,
      answer: spec.answer,
      options: ['yes', 'no'],
      payload: { promptKey: `${prefix}.regroup`, promptParams: { column: columnWord }, visual, response: 'choice', optionStyle: 'yesno', explainKey: `grade3A.addSub.explain.${p.op === '+' ? 'regroupAdd' : 'regroupSub'}` },
    });
  });
}

export const ADD_SUB_SKILLS = {
  1000: ['g3Add1000', 'g3Sub1000', 'g3Mental1000', 'g3Columns1000'],
  10000: ['g3Add10000', 'g3Sub10000', 'g3Mental10000', 'g3Columns10000'],
} as const;

export function addSubBuilders(scale: Scale): G3Builder[] {
  return [verticalBuilder(scale, '+'), verticalBuilder(scale, MINUS), mentalBuilder(scale), columnsBuilder(scale)];
}

export const addSubActivities = ([1000, 10000] as const).map((scale) =>
  ADD_SUB_SKILLS[scale].map((id, index) => createG3Activity(id, `grade3A.addSub${scale}.skills.${id}`, addSubBuilders(scale)[index])),
);
