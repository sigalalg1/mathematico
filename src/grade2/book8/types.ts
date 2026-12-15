/**
 * Question model for the Grade 2 "book 8" gap-filling activities (see
 * docs/grade-2-progress-book8.md). Every picture is drawn from the visual of
 * the payload, which is built from the same numbers as the answer.
 */

export type B8Difficulty = 'basic' | 'intermediate' | 'hard';

/** A cell that may be hidden: `null` is drawn as a question mark. */
export type Hidden = number | null;

export interface ChainStep {
  op: '+' | '−' | '×' | '÷';
  n: number;
  /** The value after this step. */
  value: Hidden;
}

export type B8Visual =
  | { kind: 'none' }
  /** Multiplication and division template: containers, in each, in all. */
  | { kind: 'template'; containers: Hidden; each: Hidden; total: Hidden }
  /** A table with headers: a multiplication-table row or an addition table. */
  | { kind: 'table'; corner: string; colHeads: Hidden[]; rowHeads: Hidden[]; cells: Hidden[][] }
  /** A written column: each string may contain one `?` for the hidden digit. */
  | { kind: 'column'; op: '+' | '−'; top: string; bottom: string; result: string }
  | { kind: 'numberLine'; from: number; to: number; step: number; marker: number }
  /** A cut-out of a hundred board, top row first. */
  | { kind: 'board'; rows: Hidden[][] }
  /** Lines of symbol equations (shape puzzles), each shown left to right. */
  | { kind: 'lines'; lines: string[] }
  | { kind: 'chain'; start: Hidden; steps: ChainStep[] }
  | { kind: 'sequence'; terms: Hidden[] }
  /** A number pyramid, top row first: every number is the sum of the two below it. */
  | { kind: 'pyramid'; rows: Hidden[][] }
  /** A list of clues for a riddle; `key` is an i18n key, `n` its optional number. */
  | { kind: 'conditions'; items: { key: string; n?: number }[] };

/** How an option is shown: as written, as a term name, as number words, or as a rule (`+4`, `-3`). */
export type B8OptionMode = 'text' | 'term' | 'words' | 'rule';

export interface B8Payload {
  promptKey: string;
  /** A string starting with `i18n:` is translated before use. */
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left to right. */
  math?: string;
  visual: B8Visual;
  response: 'choice' | 'entry' | 'sentence';
  optionMode: B8OptionMode;
  /** Short hint after a wrong answer; it never states the answer. */
  explainKey: string;
  explainParams?: Record<string, string | number>;
}
