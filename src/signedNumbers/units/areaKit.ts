/**
 * Helpers shared by the G7A-11 generators (perimeter and area): numbers as
 * exact rationals shown as decimals, figures built from exact coordinates so
 * the picture really has the stated measures, side marks for given and asked
 * lengths, composite outlines, and answers with traps (a wrong answer that
 * comes from a known confusion, such as perimeter for area).
 */
import { formatRational, rat, toNumber, type Rational } from '../rational';
import { display } from '../exprTree';
import type { Random } from '../generatorKit';
import { shuffle } from '../generatorKit';
import type { SignedQuestion, Trap } from '../question';
import { place, type PlaceOptions, type Raw } from '../polygons/polyBuild';
import type { AngleMark, Measure, PolyFigure, RegionSpec, SideMark } from '../polygons/polyModel';
import { edgesOf, type Composite, type XY } from '../area/areaModel';
import { dedupeTraps, factory, numeric, type Ctx } from './mulDivKit';
import { choiceOf, type Option } from './algKit';
import { sound } from './angleSumQuestions';
import { chance, pick, ri } from './angleKit';

export { dedupeTraps, numeric, shuffle, choiceOf, sound, chance, pick, ri };
export type { Ctx, Option };

export const K = (name: string): string => `areaUnit.${name}`;
export const T = (name: string): string => K(`trap.${name}`);
export const makeFor = factory;
export type Built = SignedQuestion;

// --- numbers ---------------------------------------------------------------------------------------------------------------

export type Num = number | Rational;
/** A whole number, or tenths and hundredths written as a number, as an exact rational. */
export const R = (value: Num): Rational => (typeof value === 'number' ? (Number.isInteger(value) ? rat(value) : rat(Math.round(value * 100), 100)) : value);
export const num = (value: Num): string => formatRational(R(value), 'decimal');
export const dsp = (value: Num): string => display(num(value));
export const n = (value: Num): number => toNumber(R(value));

/** An exact numeric answer shown in decimals. */
export const answer = (value: Num) => numeric(R(value), 'decimal');

export type Wrong = [Num | null, string, Record<string, string | number>?];

/** Wrong answers a student could give, each with the confusion behind it (the right answer and repeats are dropped). */
export function traps(correct: Num, wrong: Wrong[]): Trap[] {
  return dedupeTraps(
    wrong
      .filter((entry): entry is [Num, string, Record<string, string | number>?] => entry[0] !== null && R(entry[0]).n > 0)
      .map(([value, messageKey, values]) => ({ answer: num(value), messageKey, ...(values ? { values } : {}) })),
    [num(correct)],
  );
}

/** Square units and length units written as text: `cm` and `cm²`. */
export const U = {
  len: (unit: string): string => unit,
  sq: (unit: string): string => `${unit}²`,
};

export const UNIT_PAIRS = ['cm', 'm'] as const;

// --- figures --------------------------------------------------------------------------------------------------------------------

/**
 * A figure from raw coordinates (y up), fitted to the picture. `pxPerUnit`
 * is recorded so the tests can measure the drawing back in units of length.
 */
export function figureOf(random: Random, raw: Raw, rest: Omit<PolyFigure, 'points' | 'pxPerUnit' | 'angles'> & { angles?: AngleMark[] }, options: PlaceOptions = {}): PolyFigure {
  const ids = Object.keys(raw);
  const points = place(raw, random, options);
  const rawLength = Math.hypot(raw[ids[0]][0] - raw[ids[1]][0], raw[ids[0]][1] - raw[ids[1]][1]);
  const pixels = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  return { points, pxPerUnit: pixels / rawLength, angles: [], ...rest };
}

/** A side whose length is written. */
export const given = (a: string, b: string, value: Num, extra: Partial<SideMark> = {}): SideMark => ({ a, b, label: num(value), value: n(value), ...extra });
/** A side whose length is asked: printed `?`. */
export const asked = (a: string, b: string, extra: Partial<SideMark> = {}): SideMark => ({ a, b, label: '?', tone: 'warn', ...extra });
/** A side with only a name (a letter such as `h`), no length. */
export const named = (a: string, b: string, label: string, extra: Partial<SideMark> = {}): SideMark => ({ a, b, label, ...extra });

export const rightAt = (at: string, from: string, to: string): AngleMark => ({ at, from, to, value: 90, right: true });

export const area = (role: 'ask' | 'given', value: Num, add: string[][], sub?: string[][]): Measure => ({ kind: 'area', region: { add, ...(sub ? { sub } : {}) } as RegionSpec, value: n(value), role });
export const length = (role: 'ask' | 'given', a: string, b: string, value: Num): Measure => ({ kind: 'length', a, b, value: n(value), role });
export const perimeter = (role: 'ask' | 'given', value: Num, ...loops: string[][]): Measure => ({ kind: 'perimeter', loops, value: n(value), role });

export const SUMMARY = (name: string): string => K(`summary.${name}`);

/** A rectangle ABCD from its two sides (y up), starting at the origin. */
export const rectRaw = (w: Num, h: Num): Raw => ({ A: [0, 0], B: [n(w), 0], C: [n(w), n(h)], D: [0, n(h)] });

// --- composite outlines ----------------------------------------------------------------------------------------------------

const POINT_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export interface CompositeFigure {
  figure: PolyFigure;
  ids: string[];
  /** The sides left unlabelled (hidden), by index into the outline. */
  hidden: number[];
}

/**
 * The picture of a composite shape: every side labelled except the hidden
 * ones (at most one horizontal and one vertical, so each can be found by
 * closure); the first `ask` hidden side prints `?`. No letters on the corners.
 */
export function compositeFigure(random: Random, shape: Composite, options: { hidden: number[]; asked?: number[]; measures: Measure[] }): CompositeFigure {
  const ids = shape.pts.map((_, i) => POINT_IDS[i]);
  const raw: Raw = Object.fromEntries(shape.pts.map(([x, y], i) => [ids[i], [x, y] as [number, number]]));
  const edges = edgesOf(shape.pts);
  const sides: SideMark[] = edges.flatMap((edge, i) => {
    if (options.hidden.includes(i)) return options.asked?.includes(i) ? [asked(ids[edge.from], ids[edge.to])] : [];
    return [given(ids[edge.from], ids[edge.to], edge.length)];
  });
  const figure = figureOf(random, raw, { outline: ids, sides, unnamed: ids, measures: options.measures, summary: SUMMARY('composite') }, { turn: false, mirror: false });
  return { figure, ids, hidden: options.hidden };
}

/** One hidden horizontal side and one hidden vertical side, chosen at random. */
export function pickHidden(random: Random, shape: Composite, count: 1 | 2): number[] {
  const edges = edgesOf(shape.pts);
  const horizontal = edges.map((edge, i) => (edge.horizontal ? i : -1)).filter((i) => i >= 0);
  const vertical = edges.map((edge, i) => (!edge.horizontal ? i : -1)).filter((i) => i >= 0);
  const h = pick(random, horizontal);
  const v = pick(random, vertical);
  return count === 1 ? [chance(random) ? h : v] : [h, v];
}

export const outlineOf = (ids: string[]): string[] => ids;

export const xy = (points: XY[]): Raw => Object.fromEntries(points.map(([x, y], i) => [POINT_IDS[i], [x, y] as [number, number]]));

// --- yes/no and one-true-claim choices ------------------------------------------------------------------------------------

export function yesNo(yes: boolean, whyWrong?: { yes?: string; no?: string }, values?: Record<string, string | number>) {
  return {
    response: {
      type: 'choice' as const,
      options: [
        { id: 'yes', labelKey: K('common.yes') },
        { id: 'no', labelKey: K('common.no') },
      ],
      correctIds: [yes ? 'yes' : 'no'],
    },
    traps: [yes ? (whyWrong?.no ? { answer: 'no', messageKey: whyWrong.no, ...(values ? { values } : {}) } : null) : whyWrong?.yes ? { answer: 'yes', messageKey: whyWrong.yes, ...(values ? { values } : {}) } : null].filter(
      (trap): trap is NonNullable<typeof trap> => trap !== null,
    ),
    answerText: yes ? 'yes' : 'no',
  };
}

export interface Claim {
  id: string;
  labelKey: string;
  labelValues?: Record<string, string | number>;
  holds: boolean;
  why?: string;
  whyValues?: Record<string, string | number>;
}

/** One-answer choice from statements whose truth was decided by the caller (exactly one must hold). */
export function claimChoice(claims: Claim[], random: Random) {
  const right = claims.filter((claim) => claim.holds);
  if (right.length !== 1) throw new Error(`expected exactly one true claim, got ${right.length}: ${claims.map((c) => c.id).join(' | ')}`);
  return choiceOf(
    claims.map((claim) => ({ id: claim.id, labelKey: claim.labelKey, labelValues: claim.labelValues, why: claim.why, whyValues: claim.whyValues, right: claim.holds })),
    random,
  );
}

/** Names for the vertices of a polygon: the plain A, B, C ... or another set in a random order. */
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T'];
export function vertexNames(random: Random, count: number, plain = 0.5): string[] {
  if (chance(random, plain)) return LETTERS.slice(0, count);
  return shuffle(LETTERS, random).slice(0, count);
}

/** Renames the keys A, B, C ... of a raw figure. */
export function renamed(raw: Raw, names: string[]): Raw {
  return Object.fromEntries(Object.keys(raw).map((key, i) => [i < names.length ? names[i] : key, raw[key]]));
}
