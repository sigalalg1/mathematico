import {
  builderFor,
  createG2Activity,
  makeQuestion,
  MINUS,
  numericQuestion,
  pick,
  randomInt,
  type G2Builder,
  type RandomSource,
} from './common';
import { columnMarks, digitAt, digitCount, regroupsAt, resultOf } from './columns';
import type { G2Difficulty, G2Operator, G2OptionStyle } from './types';

/**
 * B10 - column (vertical) calculation. Levels: basic is two-digit without regrouping, intermediate is two-digit with
 * regrouping (the marks are shown), hard is three-digit with regrouping (needs verification: the Grade 2 curriculum
 * may stop at 100). Subtractions never borrow across a zero, so a regrouping mark is always a single, plain step.
 */

export type VerticalSkillId = 'g2VerticalAdd' | 'g2VerticalSub' | 'g2VerticalColumns';
export const VERTICAL_SKILL_IDS: VerticalSkillId[] = ['g2VerticalAdd', 'g2VerticalSub', 'g2VerticalColumns'];

const PREFIX = 'grade2A.vertical';

export interface VerticalProblem {
  op: G2Operator;
  top: number;
  bottom: number;
  result: number;
}

export function anyRegroup(op: G2Operator, top: number, bottom: number): boolean {
  return columnMarks(op, top, bottom).some((mark) => (op === '+' ? mark.carryIn : mark.plus10));
}

const noZeroDigits = (n: number): boolean => String(n).indexOf('0') === -1;

export function generateVertical(op: G2Operator, difficulty: G2Difficulty, random: RandomSource): VerticalProblem {
  const wantRegroup = difficulty !== 'basic';
  const threeDigit = difficulty === 'hard';
  for (let attempt = 0; attempt < 800; attempt += 1) {
    const top = threeDigit ? randomInt(random, op === '+' ? 100 : 201, op === '+' ? 899 : 999) : randomInt(random, 21, op === '+' ? 89 : 99);
    const bottom = threeDigit ? randomInt(random, random() < 0.4 ? 11 : 101, op === '+' ? 899 : top - 1) : randomInt(random, 11, op === '+' ? 89 : top - 1);
    if (bottom >= top && op === MINUS) continue;
    const result = resultOf(op, top, bottom);
    if (result < 1 || result > (threeDigit ? 999 : 99)) continue;
    if (anyRegroup(op, top, bottom) !== wantRegroup) continue;
    if (op === MINUS && !noZeroDigits(top)) continue;
    if (op === '+' && !threeDigit && difficulty === 'basic' && (top % 10 === 0 || bottom % 10 === 0)) continue;
    return { op, top, bottom, result };
  }
  return op === '+' ? { op, top: 38, bottom: 27, result: 65 } : { op, top: 52, bottom: 27, result: 25 };
}

export function assertSoundVertical(p: VerticalProblem, difficulty: G2Difficulty): void {
  if (resultOf(p.op, p.top, p.bottom) !== p.result || p.result < 1) throw new Error('vertical: wrong result');
  if (difficulty === 'hard' ? p.result > 999 : p.result > 99) throw new Error('vertical: result outside the level range');
  if (anyRegroup(p.op, p.top, p.bottom) !== (difficulty !== 'basic')) throw new Error('vertical: wrong regrouping for the level');
  if (digitCount(p.top) !== (difficulty === 'hard' ? 3 : 2)) throw new Error('vertical: wrong digit count for the level');
  if (p.op === MINUS && !noZeroDigits(p.top)) throw new Error('vertical: no zero digits in a minuend');
}

/** Slips of column arithmetic: carry forgotten, borrow forgotten, smaller from larger per column. */
export function verticalWrong(p: VerticalProblem): number[] {
  const { op, top, bottom, result } = p;
  if (op === '+') return [result - 10, result + 10, result - 100, result + 1, result - 1];
  let swapped = 0;
  for (let column = 0; column < digitCount(top); column += 1) swapped += Math.abs(digitAt(top, column) - digitAt(bottom, column)) * 10 ** column;
  return [swapped, result + 10, result - 10, result + 100, result + 1, top + bottom];
}

function verticalBuilder(op: G2Operator): G2Builder {
  return builderFor((difficulty, random, index) => {
    const p = generateVertical(op, difficulty, random);
    assertSoundVertical(p, difficulty);
    return numericQuestion({
      id: `g2v${op === '+' ? 'a' : 's'}-${index}`,
      prompt: `${p.top} ${op} ${p.bottom}`,
      answer: p.result,
      wrong: verticalWrong(p),
      range: { min: 0, max: 999 },
      random,
      payload: {
        promptKey: `${PREFIX}.prompt.${op === '+' ? 'add' : 'sub'}`,
        visual: { kind: 'vertical', op, top: p.top, bottom: p.bottom, marks: difficulty === 'intermediate', filled: 0, blank: null, shift: 0 },
        response: difficulty === 'basic' ? 'choice' : 'entry',
        explainKey: `${PREFIX}.explain.${op === '+' ? 'add' : 'sub'}`,
      },
    });
  });
}

// --- column questions -----------------------------------------------------------------------------------------------

export type ColumnsKind = 'align' | 'digit' | 'regroup';

export interface ColumnsSpec {
  kind: ColumnsKind;
  problem: VerticalProblem;
  /** digit / regroup: the column asked about (0 = ones). */
  column: number;
  answer: string;
}

const COLUMN_NAMES = ['ones', 'tens', 'hundreds'] as const;

export function generateColumns(difficulty: G2Difficulty, random: RandomSource): ColumnsSpec {
  const op = pick(random, ['+', MINUS] as const);
  const kind: ColumnsKind = difficulty === 'basic' ? pick(random, ['align', 'digit'] as const) : difficulty === 'intermediate' ? pick(random, ['align', 'digit', 'regroup', 'regroup'] as const) : pick(random, ['digit', 'regroup', 'regroup'] as const);
  if (kind === 'align') {
    // A shorter number under a longer one: the place where it goes wrong when it is not pushed to the right.
    const top = difficulty === 'basic' ? randomInt(random, 21, 89) : randomInt(random, 101, 899);
    const bottom = difficulty === 'basic' ? randomInt(random, 2, 9) : randomInt(random, 2, random() < 0.5 ? 9 : 89);
    return { kind, problem: { op, top, bottom, result: resultOf(op, top, bottom) }, column: 0, answer: 'shift0' };
  }
  const problem = generateVertical(op, difficulty, random);
  const columns = kind === 'regroup' ? digitCount(problem.top) - 1 : digitCount(problem.result);
  const column = kind === 'digit' ? randomInt(random, 0, difficulty === 'basic' ? 0 : columns - 1) : randomInt(random, 0, Math.min(1, columns - 1));
  const answer = kind === 'digit' ? String(digitAt(problem.result, column)) : regroupsAt(op, problem.top, problem.bottom, column) ? 'yes' : 'no';
  return { kind, problem, column, answer };
}

export function assertSoundColumns(spec: ColumnsSpec): void {
  const { problem: p, kind, column } = spec;
  if (kind === 'digit' && (column >= digitCount(p.result) || spec.answer !== String(digitAt(p.result, column)))) throw new Error('columns: wrong digit');
  if (kind === 'regroup' && spec.answer !== (regroupsAt(p.op, p.top, p.bottom, column) ? 'yes' : 'no')) throw new Error('columns: wrong regroup answer');
  if (kind === 'align' && digitCount(p.bottom) >= digitCount(p.top)) throw new Error('columns: the bottom number must be shorter to be mis-aligned');
}

const columnsBuilder = builderFor((difficulty, random, index) => {
  const spec = generateColumns(difficulty, random);
  assertSoundColumns(spec);
  const { problem: p, kind, column } = spec;
  const columnWord = `i18n:${PREFIX}.column.${COLUMN_NAMES[column]}`;
  if (kind === 'align') {
    return makeQuestion({
      id: `g2vc-${index}`,
      prompt: `${p.top} ${p.op} ${p.bottom}`,
      answer: spec.answer,
      options: pick(random, [['shift0', 'shift1', 'shift2'], ['shift1', 'shift0', 'shift2'], ['shift2', 'shift1', 'shift0']]),
      payload: {
        promptKey: `${PREFIX}.prompt.align`,
        math: `${p.top} ${p.op} ${p.bottom}`,
        visual: { kind: 'none' },
        response: 'choice',
        optionStyle: 'layout',
        layout: { op: p.op, top: p.top, bottom: p.bottom },
        explainKey: `${PREFIX}.explain.align`,
      },
    });
  }
  const visual = { kind: 'vertical' as const, op: p.op, top: p.top, bottom: p.bottom, marks: false, filled: kind === 'digit' ? column : 0, blank: kind === 'digit' ? column : null, shift: 0 };
  if (kind === 'digit') {
    return numericQuestion({
      id: `g2vc-${index}`,
      prompt: `${p.top} ${p.op} ${p.bottom} ${column}`,
      answer: Number(spec.answer),
      wrong: [Number(spec.answer) + 1, Number(spec.answer) - 1, digitAt(p.top, column), digitAt(p.bottom, column), (Number(spec.answer) + 10 - 1) % 10],
      range: { min: 0, max: 9 },
      random,
      payload: { promptKey: `${PREFIX}.prompt.digit`, promptParams: { column: columnWord }, visual, explainKey: `${PREFIX}.explain.digit` },
    });
  }
  const optionStyle: G2OptionStyle = 'yesno';
  return makeQuestion({
    id: `g2vc-${index}`,
    prompt: `${p.top} ${p.op} ${p.bottom} ${column}`,
    answer: spec.answer,
    options: ['yes', 'no'],
    payload: {
      promptKey: `${PREFIX}.prompt.regroup`,
      promptParams: { column: columnWord },
      visual,
      response: 'choice',
      optionStyle,
      explainKey: `${PREFIX}.explain.${p.op === '+' ? 'regroupAdd' : 'regroupSub'}`,
    },
  });
});

export const VERTICAL_BUILDERS: Record<VerticalSkillId, G2Builder> = {
  g2VerticalAdd: verticalBuilder('+'),
  g2VerticalSub: verticalBuilder(MINUS),
  g2VerticalColumns: columnsBuilder,
};

export const verticalActivities = VERTICAL_SKILL_IDS.map((id) => createG2Activity(id, `${PREFIX}.skills.${id}`, VERTICAL_BUILDERS[id]));
