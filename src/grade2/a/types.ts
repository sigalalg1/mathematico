/**
 * Shared question model for the Grade 2 base-arithmetic topics (B01 add/subtract to 20, B02 place value and
 * even/odd, B03 add/subtract without regrouping, B04 with regrouping, B09 numbers to 1,000, B10 vertical layout).
 *
 * Every question is a normal training question; the payload carries everything the picture needs, so the drawing
 * and the answer are always built from the same numbers.
 */

import type { G1Scene } from '../../grade1/a04a07/common';

export type G2Difficulty = 'basic' | 'intermediate' | 'hard';

/** Hundreds, tens and ones of a base-ten picture. */
export interface PlaceBlocks {
  hundreds: number;
  tens: number;
  ones: number;
}

export type G2Operator = '+' | '−';

export type G2Visual =
  | { kind: 'none' }
  | { kind: 'sequence'; terms: (number | null)[] }
  | { kind: 'blocks'; hundreds: number; tens: number; ones: number; crossedTens?: number; crossedOnes?: number }
  | { kind: 'blockPair'; a: PlaceBlocks; b: PlaceBlocks }
  | { kind: 'blockSum'; a: PlaceBlocks; b: PlaceBlocks }
  /** `total` dots in two columns: a dot without a partner is left over when the number is odd. */
  | { kind: 'pairs'; total: number }
  /** Two rows of dots (a and b), for doubles and near doubles. */
  | { kind: 'rows'; a: number; b: number }
  /**
   * A column calculation. `marks` shows the carry / regroup marks, `filled` is how many result columns (from the
   * right) are written, `blank` the result column drawn as "?" (counted from the right), `shift` moves the bottom
   * number to the left (only used to show a wrongly lined-up layout).
   */
  | { kind: 'vertical'; op: G2Operator; top: number; bottom: number; marks: boolean; filled: number; blank: number | null; shift: number };

/** How the answer options are drawn. */
export type G2OptionStyle = 'text' | 'sign' | 'parity' | 'yesno' | 'layout';

export interface G2Payload {
  /** i18n key of the instruction sentence. */
  promptKey: string;
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left-to-right, e.g. `7 + ? = 15`. */
  math?: string;
  visual: G2Visual;
  /** `choice` shows the options; `entry` asks the child to type a number. */
  response: 'choice' | 'entry';
  optionStyle: G2OptionStyle;
  /** Only for `layout` options: the calculation every option draws, each with its own shift. */
  layout?: { op: G2Operator; top: number; bottom: number };
  /** Short hint shown after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
}

/** One step of a short lesson: a picture, a title and one sentence (copy lives under the lesson's own key). */
export interface G2LessonStep {
  key: string;
  visual: G2Visual;
  /** Grade 1 scene (number line with hops, groups) for the add/subtract-to-20 lesson; wins over `visual` when set. */
  scene?: G1Scene;
  /** The solved equation under the picture. */
  equation?: string;
}

export interface G2Lesson {
  id: string;
  steps: G2LessonStep[];
}
