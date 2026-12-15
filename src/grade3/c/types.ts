/**
 * Shared question model for the Grade 3 topics of part C: the distributive
 * property (C10), division by one digit (C11), gematria (C13) and time (C16).
 * Every question carries everything its picture needs, so the drawing and the
 * answer are always built from the same numbers.
 */
import type { ClockTime } from '../../grade1Late/clock';

export type G3Difficulty = 'basic' | 'intermediate' | 'hard';

/** One step of a long division, computed by `longDivision`. */
export interface LongDivStep {
  /** Index (0-based) of the last dividend digit used by this step; the quotient digit is written above it. */
  endCol: number;
  quotientDigit: number;
  /** quotientDigit x divisor. */
  product: number;
  /** Number taken into this step minus the product. */
  remainder: number;
}

export interface ScheduleRow {
  /** i18n key suffix under `grade3Time.schedule.items.*`. */
  key: string;
  /** null: not shown ("-"). */
  start: ClockTime | null;
  minutes: number;
  /** The end time of this row is what the child works out (drawn as "?"); other end times are not shown. */
  asked: boolean;
}

export type G3Visual =
  | { kind: 'none' }
  /**
   * A rectangle of height `a` split along its width into two parts. `inside` says what is written in the parts;
   * `blank` replaces one number by "?" (p1/p2 the part products, b2 the second part width, b the whole width).
   */
  | { kind: 'area'; a: number; parts: [number, number]; inside: 'factors' | 'products' | 'none'; blank: null | 'p1' | 'p2' | 'b2' | 'b'; bigFirst: boolean }
  /** A bar of `total` split into two parts (the parts sum to the total). */
  | { kind: 'bar'; total: number; parts: [number, number] }
  /** A long division: `frame` is the empty layout, `input` has boxes for the child, `solved` shows the finished work. */
  | { kind: 'longdiv'; divisor: number; dividend: number; steps: LongDivStep[]; mode: 'frame' | 'input' | 'solved' }
  | { kind: 'clock'; hour: number; minute: number }
  | { kind: 'clockPair'; start: ClockTime; end: ClockTime | null }
  | { kind: 'schedule'; rows: ScheduleRow[] }
  /** One or several Hebrew letters shown large (a single letter, or a word). */
  | { kind: 'letters'; text: string }
  /** The letter-value table from letter index `from` up to (not including) `to` in the alphabet. */
  | { kind: 'letterTable'; from: number; to: number };

export type StepCell =
  | { k: 'text'; v: string; /** Hebrew text: right to left, Hebrew font. */ he?: boolean }
  /** A translated word or phrase (an i18n key). */
  | { k: 'label'; key: string }
  | { k: 'input'; /** i18n key of the spoken label of this box. */ label?: string; /** i18n key of a unit word after the box. */ unit?: string };

/** The typed-answer layout: rows of text and input boxes. */
export interface StepRow {
  cells: StepCell[];
}

/** How the answer options are drawn. */
export type G3OptionStyle = 'text' | 'clock' | 'hebrew';

export interface G3Payload {
  promptKey: string;
  /** Params for the sentence; a string starting with `i18n:` is translated before use. */
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left-to-right, e.g. `7 × 14`. */
  math?: string;
  visual: G3Visual;
  /** `choice` shows the options; `entry` is one number box; `steps` is a layout of several boxes. */
  response: 'choice' | 'entry' | 'steps';
  optionStyle: G3OptionStyle;
  /** For `steps`: the layout of text and boxes (omitted when the long-division visual is the layout). */
  rows?: StepRow[];
  /** For `steps`: the expected number for every box, in reading order. */
  answers?: number[];
  /** Short hint shown after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
  /** Unit word shown after a one-box answer. */
  entryUnit?: string;
}
