import type { G2Operator } from './types';

/**
 * Column arithmetic: the one place that knows which column carries or borrows. The vertical drawing and the
 * engines both read it, so a regrouping mark can never disagree with the answer.
 */

export interface ColumnMark {
  /** Addition: a carried ten (or hundred) arrives in this column - shown as a small 1 above it. */
  carryIn: boolean;
  /** Subtraction: this column borrows, its digit becomes ten more - shown as a small +10. */
  plus10: boolean;
  /** Subtraction: a column to the right borrowed from this one - shown as a small -1. */
  minus1: boolean;
}

export function digitCount(value: number): number {
  return String(value).length;
}

/** The digit of `value` in `column` (0 = ones); 0 beyond its length. */
export function digitAt(value: number, column: number): number {
  return Math.floor(value / 10 ** column) % 10;
}

export function resultOf(op: G2Operator, top: number, bottom: number): number {
  return op === '+' ? top + bottom : top - bottom;
}

/** One mark per result column (addition) or top column (subtraction), index 0 = ones. */
export function columnMarks(op: G2Operator, top: number, bottom: number): ColumnMark[] {
  const columns = Math.max(digitCount(top), digitCount(bottom), digitCount(resultOf(op, top, bottom)));
  const marks: ColumnMark[] = Array.from({ length: columns }, () => ({ carryIn: false, plus10: false, minus1: false }));
  let carry = 0;
  for (let column = 0; column < columns; column += 1) {
    if (op === '+') {
      marks[column].carryIn = carry === 1;
      carry = digitAt(top, column) + digitAt(bottom, column) + carry >= 10 ? 1 : 0;
    } else {
      marks[column].minus1 = carry === 1;
      const needs = digitAt(top, column) - carry - digitAt(bottom, column) < 0;
      marks[column].plus10 = needs;
      carry = needs ? 1 : 0;
    }
  }
  return marks;
}

/** Whether the given column regroups: carries out (addition) or borrows (subtraction). */
export function regroupsAt(op: G2Operator, top: number, bottom: number, column: number): boolean {
  const marks = columnMarks(op, top, bottom);
  return op === '+' ? (marks[column + 1]?.carryIn ?? false) : (marks[column]?.plus10 ?? false);
}
