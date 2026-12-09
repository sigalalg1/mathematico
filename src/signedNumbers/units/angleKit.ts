/**
 * Helpers shared by the G7A-08 angle generators: letters and angle names (with
 * the endpoints sometimes written in the other order), figures that are
 * turned and mirrored at random, degrees as numbers and as maths text, and
 * choice questions whose right answers are decided by measuring the figure
 * rather than by a hand-written flag.
 */
import { rat } from '../rational';
import { display } from '../exprTree';
import type { Random } from '../generatorKit';
import { shuffle } from '../generatorKit';
import type { ChoiceOption, SignedQuestion, Trap } from '../question';
import { between, transformFigure, type AngleArc, type AngleFigure } from '../angles/angleModel';
import { dedupeTraps, factory, numeric, type Ctx } from './mulDivKit';
import { choiceOf, type Option } from './algKit';

export { dedupeTraps, numeric, shuffle, choiceOf };
export type { Ctx, Option };

export const K = (name: string): string => `angleUnit.${name}`;
export const makeFor = factory;

export const ri = (random: Random, min: number, max: number): number => min + Math.floor(random() * (max - min + 1));
export const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];
export const chance = (random: Random, p = 0.5): boolean => random() < p;

const VERTICES = ['O', 'M', 'P', 'Q', 'V', 'H'];
const POINTS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'K', 'L', 'N', 'R', 'S', 'T', 'U', 'W', 'X', 'Y', 'Z'];

export interface Letters {
  v: string;
  /** Distinct letters for the rays, in the order asked for (not sorted, so a diagram is not always A, B, C). */
  ids: string[];
}

/** Sometimes the plain A, B, C, ...; otherwise a random set of letters. */
export function letters(random: Random, count: number, plain = 0.4): Letters {
  const v = pick(random, VERTICES);
  if (chance(random, plain)) return { v: v === 'O' || chance(random, 0.5) ? v : 'O', ids: POINTS.slice(0, count) };
  return { v, ids: shuffle([...POINTS], random).slice(0, count) };
}

/** `∠AOC`, with the end letters swapped half the time (`∠COA` is the same angle). */
export function ang(random: Random, a: string, v: string, b: string): string {
  return chance(random) ? `∠${a}${v}${b}` : `∠${b}${v}${a}`;
}
/** The canonical form of an angle name, for comparing. */
export const angKey = (a: string, v: string, b: string): string => (a < b ? `∠${a}${v}${b}` : `∠${b}${v}${a}`);

export const degText = (n: number): string => display(`${n}°`);
export const deg = (n: number): string => `${n}°`;

/** A numeric answer in whole degrees. */
export const degreesAnswer = (n: number) => numeric(rat(n), 'decimal');

/** Wrong degree answers a student could give, each with the idea behind it (never the right answer). */
export function degreeTraps(correct: number, wrong: [number, string, Record<string, string | number>?][]): Trap[] {
  return dedupeTraps(
    wrong.filter(([value]) => Number.isInteger(value) && value > 0 && value <= 360).map(([value, messageKey, values]) => ({ answer: String(value), messageKey, ...(values ? { values } : {}) })),
    [String(correct)],
  );
}

/** Which ray sits where: ids in order, canonical directions (the first at zero). */
export function figureOf(
  random: Random,
  v: string,
  ids: string[],
  degrees: number[],
  arcs: AngleArc[],
  extra: Partial<AngleFigure> = {},
  options: { turn?: boolean } = {},
): AngleFigure {
  const base: AngleFigure = {
    vertex: v,
    rays: ids.map((id, index) => ({ id, deg: degrees[index] })),
    arcs,
    ...extra,
  };
  if (options.turn === false) return base;
  return transformFigure(base, ri(random, 0, 359), chance(random));
}

/** Directions that put the rays at the given running totals (first at zero): gaps 30, 20 give 0, 30, 50. */
export const runningTotals = (gaps: number[]): number[] => gaps.reduce<number[]>((all, gap) => [...all, all[all.length - 1] + gap], [0]);

/** Draws `count` gaps of at least `min` degrees that add up to exactly `total`. */
export function splitTotal(random: Random, total: number, count: number, min: number): number[] {
  const gaps = Array.from({ length: count }, () => min);
  let left = total - min * count;
  if (left < 0) throw new Error('total too small');
  while (left > 0) {
    const index = ri(random, 0, count - 1);
    const add = Math.min(left, ri(random, 1, Math.max(1, Math.ceil(left / 2))));
    gaps[index] += add;
    left -= add;
  }
  return gaps;
}

/** The measure of the angle between two rays of a figure, re-measured from the drawing. */
export const measured = (figure: AngleFigure, a: string, b: string): number => {
  const ra = figure.rays.find((ray) => ray.id === a)!;
  const rb = figure.rays.find((ray) => ray.id === b)!;
  return Math.round(between(ra.deg, rb.deg) * 1e6) / 1e6;
};

// --- options decided by the figure -----------------------------------------------------------------------------

export interface Statement {
  /** The maths shown (`∠AOC = ∠AOB + ∠BOC`) or a translated phrase. */
  id: string;
  labelKey?: string;
  labelValues?: Record<string, string | number>;
  /** Decided by measuring, never written by hand. */
  holds: boolean;
  why?: string;
  whyValues?: Record<string, string | number>;
}

/** One-answer choice: the options that hold are the answer (exactly one must). */
export function statementChoice(statements: Statement[], random: Random) {
  const right = statements.filter((statement) => statement.holds);
  if (right.length !== 1) throw new Error(`expected exactly one true statement, got ${right.length}: ${statements.map((s) => s.id).join(' | ')}`);
  return choiceOf(
    statements.map((statement) => ({
      id: statement.id,
      labelKey: statement.labelKey,
      labelValues: statement.labelValues,
      why: statement.why,
      whyValues: statement.whyValues,
      right: statement.holds,
    })),
    random,
  );
}

export const TF: ChoiceOption[] = [
  { id: 'true', labelKey: K('common.true') },
  { id: 'false', labelKey: K('common.false') },
];

export function trueFalse(holds: boolean, whyFalse?: string, whyValues?: Record<string, string | number>) {
  return {
    response: { type: 'choice' as const, options: TF, correctIds: [holds ? 'true' : 'false'] },
    traps: whyFalse ? [{ answer: holds ? 'false' : 'true', messageKey: whyFalse, ...(whyValues ? { values: whyValues } : {}) }] : [],
    answerText: holds ? 'true' : 'false',
  };
}

export type Built = SignedQuestion;

// --- "can it be found?" ---------------------------------------------------------------------------------------------

export type Verdict = 'determined' | 'insufficient' | 'contradiction';
export const VERDICTS: Verdict[] = ['determined', 'insufficient', 'contradiction'];

/**
 * The three honest answers to "can the angle be found from these facts?":
 * yes, no because something is missing, or no because the facts contradict
 * each other. Each wrong choice gets feedback about the idea behind it.
 */
export function verdictResponse(correct: Verdict) {
  return {
    response: { type: 'choice' as const, options: VERDICTS.map((id) => ({ id, labelKey: K(`common.verdict.${id}`) })), correctIds: [correct] },
    traps: VERDICTS.filter((id) => id !== correct).map((id) => ({ answer: id, messageKey: K(`trap.said.${id}`) })),
    answerText: correct,
  };
}

/** The coordinate-axis lines are drawn when a figure is meant to be read on the plane. */
export const degreesOf = (x: number, y: number): number => ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
