/**
 * Shared question model for the Grade 1 "late" topics: numbers to 100 (A08),
 * whole tens (A09) and data and time (A10).
 *
 * Every question is a normal training question; the payload carries everything
 * the picture needs, so the drawing and the answer are always built from the
 * same numbers.
 */

export type G1Difficulty = 'basic' | 'intermediate' | 'hard';

export interface TensOnes {
  tens: number;
  ones: number;
}

export type G1DataShape = 'circle' | 'square' | 'triangle' | 'star';

export interface G1DataRow {
  /** i18n key suffix under `grade1Late.dataTime.items.*`. */
  key: string;
  shape: G1DataShape;
  count: number;
}

export type G1Visual =
  | { kind: 'none' }
  | { kind: 'sequence'; terms: (number | null)[] }
  | { kind: 'blocks'; tens: number; ones: number; crossedTens?: number }
  | { kind: 'blockPair'; a: TensOnes; b: TensOnes }
  | { kind: 'tensSum'; first: number; second: number }
  | { kind: 'tensGroups'; total: number }
  | { kind: 'chart'; fromRow: number; toRow: number; hidden: number[]; target: number | null; focus: number | null }
  | { kind: 'clock'; hour: number; minute: number }
  | { kind: 'data'; style: 'icons' | 'tally' | 'bars'; rows: G1DataRow[] };

/** How the answer options are drawn. */
export type G1OptionStyle = 'text' | 'sign' | 'group' | 'clock' | 'item';

export interface G1Payload {
  /** i18n key of the instruction sentence. */
  promptKey: string;
  /** Params for the sentence; a string starting with `i18n:` is translated before use. */
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left-to-right, e.g. `30 + 20 = ?`. */
  math?: string;
  visual: G1Visual;
  /** `choice` shows the options; `entry` asks the child to type a number. */
  response: 'choice' | 'entry';
  optionStyle: G1OptionStyle;
  /** Short hint shown after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
}
