/**
 * Question model of the Grade 5 fractions topics (including a review of earlier fractions). The payload carries
 * everything the picture needs, so the drawing and the answer are always built from the same numbers. Fractions are
 * plain text (`3/4`, mixed `2_3/4`) and are drawn stacked by the view.
 */

export type G5Difficulty = 'basic' | 'intermediate' | 'hard';

export type G5Visual =
  | { kind: 'none' }
  /** A bar of `parts` equal cells with `shaded` of them coloured; `split` > 1 cuts every cell into `split` finer cells (dotted lines). */
  | { kind: 'bar'; parts: number; shaded: number; split: number }
  /** Two bars one under the other, for comparing: the same whole divided in different ways. */
  | { kind: 'barPair'; a: { parts: number; shaded: number }; b: { parts: number; shaded: number } }
  /** `left = right` with expand/reduce arrows between them; a `?` is drawn as an empty box. */
  | { kind: 'arrows'; left: string; right: string; op: '×' | '÷'; factor: string }
  /** `wholes` equal strips, each cut into `parts` cells with one cell per strip coloured: the share of one person when `wholes` strips are shared among `parts` people. */
  | { kind: 'strips'; wholes: number; parts: number }
  /** A measuring jug marked in `parts` equal parts, filled up to `level` of them (one litre in all). */
  | { kind: 'jug'; parts: number; level: number }
  /** Two jugs side by side with the same scale or different scales (adding different fractions of a litre). */
  | { kind: 'jugPair'; a: { parts: number; level: number }; b: { parts: number; level: number } };

/**
 * How the child answers: pick one (`choice`), type one whole number (`number`), type a fraction (`fraction`) or type
 * a mixed number: whole part, numerator, denominator (`mixed`).
 */
export type G5Response = 'choice' | 'number' | 'fraction' | 'mixed';

/** How the answer options are drawn; `order` is a wide option, one per row; `op` is a sentence such as "expanded by 4" (`x4`, `d3`). */
export type G5OptionStyle = 'text' | 'sign' | 'yesno' | 'order' | 'op';

export interface G5Payload {
  /** i18n key of the instruction sentence. */
  promptKey: string;
  promptParams?: Record<string, string | number>;
  /** An expression shown large and left to right; fractions in it are drawn stacked, `?` as an empty box. */
  math?: string;
  math2?: string;
  visual: G5Visual;
  response: G5Response;
  optionStyle: G5OptionStyle;
  /** Short hint shown after a wrong answer; it never states the answer. */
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
