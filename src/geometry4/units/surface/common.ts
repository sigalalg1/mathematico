/**
 * Shared helpers of the surface-area and net units (G4G-07). Every number and every verdict comes from the shared
 * solid and net engine (`src/geometry/solids`), never from what a generator intended: a generator only chooses
 * seeded, bounded, whole dimensions, a layout and a viewpoint.
 */
import { decodeIds, encodeIds, sameIds, setMarks, type ChoiceOption, type Evaluation, type Geo4Difficulty, type Geo4Question, type Mark } from '../../question';
import { int, pick, shuffled, type Rand } from '../area/common';

export { int, pick, shuffled };
export type { Rand };

export const SA = 'geometry4.surfaceArea';
export const NT = 'geometry4.nets';
export const ks = (suffix: string): string => `${SA}.${suffix}`;
export const kn = (suffix: string): string => `${NT}.${suffix}`;

export interface Feedback {
  messageKey: string;
  messageParams?: Record<string, string | number>;
}

export const dimsText = (dims: readonly number[]): string => dims.join(' × ');

/** A small arithmetic expression: printed and evaluated from the same tree, so a label can never disagree with its value. */
export type Expr = number | { op: '+' | '×'; args: Expr[] };
export const sum = (...args: Expr[]): Expr => ({ op: '+', args });
export const prod = (...args: Expr[]): Expr => ({ op: '×', args });
export const evaluate = (e: Expr): number => (typeof e === 'number' ? e : e.op === '+' ? e.args.reduce<number>((s, x) => s + evaluate(x), 0) : e.args.reduce<number>((p, x) => p * evaluate(x), 1));
/** Products inside a product and sums inside a product are bracketed; a product inside a sum is not. */
export const show = (e: Expr, parent?: '+' | '×'): string => {
  if (typeof e === 'number') return String(e);
  const body = e.args.map((x) => show(x, e.op)).join(` ${e.op} `);
  return parent === '×' ? `(${body})` : body;
};

interface MultiSpec {
  id: string;
  family: string;
  difficulty: Geo4Difficulty;
  promptKey: string;
  promptParams?: Record<string, string | number>;
  noteKey?: string;
  options: ChoiceOption[];
  /** The option ids that are right. */
  correct: string[];
  columns?: 2 | 3 | 4;
  explain: (chosen: string[]) => Feedback;
  answerText: string;
}

/** "Pick every one that applies": right exactly when the chosen set equals the right set. Unknown ids are ignored, never errors. */
export function multiQuestion(spec: MultiSpec): Geo4Question {
  const { options, correct, columns, explain, answerText, ...base } = spec;
  const known = new Set(options.map((o) => o.id));
  return {
    ...base,
    response: { type: 'multi', options, columns },
    evaluate: (value): Evaluation => {
      const chosen = decodeIds(value).filter((id) => known.has(id));
      const marks: Record<string, Mark> = setMarks(chosen, correct);
      return { correct: sameIds(chosen, correct), ...explain(chosen), marks };
    },
    solution: encodeIds(correct),
    answerText,
  };
}

/** Distinct whole numbers near `value`, never `value` itself: wrong options and plausible mistakes. */
export function nearbyNumbers(r: Rand, value: number, count: number, lo = 1): number[] {
  const out = new Set<number>();
  let guard = 0;
  while (out.size < count && guard < 200) {
    guard += 1;
    const step = pick(r, [-3, -2, -1, 1, 2, 3, 4, -4]);
    const candidate = value + step * Math.max(1, Math.round(value / 8));
    if (candidate !== value && candidate >= lo) out.add(candidate);
  }
  return [...out];
}
