/**
 * Shared question model for the Grade 3 place-value and add/subtract topics (C03, C04, C07, C08, C09, C12).
 * It extends the Grade 2 payload (same shell, same pictures for blocks and column calculation) with a place-value
 * chart, a number line and a shift picture. The payload carries everything the picture needs, so the drawing and
 * the answer are always built from the same numbers.
 */

import type { G2Difficulty, G2OptionStyle, G2Payload, G2Visual } from '../../grade2/a/types';

export type G3Difficulty = G2Difficulty;

/** 1,000 or 10,000: the largest number of the topic. */
export type Scale = 1000 | 10000;

export type G3Visual =
  | G2Visual
  /** Digits of `value` in place-value columns (ones, tens, hundreds and, for 4 columns, thousands). `blank` hides one column as "?". */
  | { kind: 'placeChart'; value: number; columns: 3 | 4 | 5; blank: number | null }
  /** A number line from `lo` to `hi` in 10 equal steps, with an optional marked number. */
  | { kind: 'numberLine'; lo: number; hi: number; marker: number | null; label: 'none' | 'value' | 'question'; ends: boolean }
  /** A number moving left or right in the place-value chart: x10, x100, x1000 (mul) or the reverse (div). */
  | { kind: 'shift'; from: number; to: number; dir: 'mul' | 'div'; factor: number; hideTo: boolean };

/** How the answer options are drawn; `order` is a wide option, one per row (three numbers in order, or a calculation). */
export type G3OptionStyle = G2OptionStyle | 'order';

export interface G3Payload extends Omit<G2Payload, 'visual' | 'optionStyle'> {
  visual: G3Visual;
  optionStyle: G3OptionStyle;
  /** A second expression line under `math`, e.g. the question after a given fact. */
  math2?: string;
}

export interface G3LessonStep {
  key: string;
  visual: G3Visual;
  equation?: string;
}

export interface G3Lesson {
  id: string;
  steps: G3LessonStep[];
}
