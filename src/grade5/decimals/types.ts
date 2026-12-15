/**
 * Question model for the Grade 5 decimals, conversion, rounding and percent topics. The payload carries everything the
 * picture needs, so the drawing and the answer are always built from the same numbers. Values in a visual are thousandths.
 */

export type G5Difficulty = 'basic' | 'intermediate' | 'hard';

export interface LineMarker {
  value: number;
  /** A short label drawn above the marker; empty for none. */
  label: string;
}

export type G5Visual =
  | { kind: 'none' }
  /** `whole` completely shaded 10 x 10 grids, then one grid with `shaded` of `of` parts shaded (tenths = columns, hundredths = squares, thousandths = tenths of a square). */
  | { kind: 'grid'; whole: number; shaded: number; of: 10 | 100 | 1000 }
  /** A place-value table: the head of every column and the digit in it ('' empty, '?' unknown). */
  | { kind: 'table'; heads: string[]; digits: string[] }
  /** A number line of ten equal steps from `lo` to `hi` (thousandths). */
  | { kind: 'line'; lo: number; hi: number; places: number; markers: LineMarker[]; showEnds: boolean; showMid: boolean }
  /** A column calculation with the decimal points under each other; `marks` has one small mark per column. */
  | { kind: 'vertical'; op: '+' | '−'; top: string; bottom: string; result: string | null; resultShape: string; marks: string[] }
  /** A tall bar filled to `percent` (0-100) with a line at every tenth. */
  | { kind: 'bar'; percent: number }
  /** A run of numbers; null is the missing one. */
  | { kind: 'sequence'; terms: (string | null)[] };

export type G5OptionStyle = 'text' | 'sign' | 'order';

export interface G5Payload {
  promptKey: string;
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left to right; `a/b` and `w a/b` are drawn as stacked fractions. */
  math?: string;
  math2?: string;
  visual: G5Visual;
  response: 'choice' | 'entry';
  optionStyle: G5OptionStyle;
  /** Written next to the typed answer (a shekel sign or a percent sign). */
  entryUnit?: string;
  explainKey: string;
  explainParams?: Record<string, string | number>;
}

export interface G5LessonStep {
  key: string;
  visual: G5Visual;
  equation?: string;
}

export interface G5Lesson {
  id: string;
  steps: G5LessonStep[];
}
