/**
 * Helpers shared by the four coordinate-plane generators (G7A-01): drawing a
 * plane that fits its points, labelled points as text, numeric and multi-select
 * responses. All numbers are exact rationals; nothing is measured on a screen.
 */
import { formatRational, rat, type Rational } from '../rational';
import { shuffle, type Random } from '../generatorKit';
import { encodeMulti, type ChoiceOption, type MultiResponse, type Trap } from '../question';
import { pt, ptText, type AxisSpec, type PlaneFigure, type PlaneLayer, type PlanePoint, type Pt } from '../plane/planeModel';
import { dedupeTraps, factory, numeric, type Ctx } from './mulDivKit';

export { dedupeTraps, numeric, shuffle };
export type { Ctx };

export const K = (name: string): string => `coordUnit.${name}`;
export const makeFor = factory;

export const fmt = (value: Rational | number): string => formatRational(typeof value === 'number' ? rat(value) : value);
export { ptText, pt };

/** `A(-3, 2)`: a labelled point as maths text. */
export const named = (name: string, p: Pt): string => `${name}${ptText(p)}`;

const floorDiv = (value: Rational, step: Rational): number => Math.floor((value.n * step.d) / (value.d * step.n));
const ceilDiv = (value: Rational, step: Rational): number => Math.ceil((value.n * step.d) / (value.d * step.n));

export interface AxisOptions {
  /** Whole intervals of space kept around the points. Default 1. */
  pad?: number;
  /** Always include zero (the origin is on the axis). Default true. */
  zero?: boolean;
  labelEvery?: number;
  title?: string;
  /** At least this many intervals, so a tiny figure is not drawn tiny. */
  minIntervals?: number;
  labels?: AxisSpec['labels'];
}

/** An axis that holds all `values` (and zero), in whole steps. */
export function fitAxis(values: Rational[], step: Rational | number, options: AxisOptions = {}): AxisSpec {
  const s = typeof step === 'number' ? rat(step) : step;
  const pad = options.pad ?? 1;
  const all = options.zero === false ? values : [...values, rat(0)];
  let lowIndex = Math.min(...all.map((v) => floorDiv(v, s))) - pad;
  let highIndex = Math.max(...all.map((v) => ceilDiv(v, s))) + pad;
  const minimum = options.minIntervals ?? 4;
  while (highIndex - lowIndex < minimum) {
    highIndex += 1;
    if (highIndex - lowIndex < minimum) lowIndex -= 1;
  }
  const times = (k: number): Rational => rat(k * s.n, s.d);
  return { min: times(lowIndex), max: times(highIndex), step: s, ...(options.labelEvery ? { labelEvery: options.labelEvery } : {}), ...(options.title ? { title: options.title } : {}), ...(options.labels ? { labels: options.labels } : {}) };
}

export interface PlaneOptions {
  step?: Rational | number;
  xStep?: Rational | number;
  yStep?: Rational | number;
  grid?: PlaneFigure['grid'];
  pad?: number;
  zero?: boolean;
  labelEvery?: number;
  minIntervals?: number;
  xTitle?: string;
  yTitle?: string;
  summary?: string;
  /** Extra points that must fit on the plane though they are not drawn (the answer). */
  alsoFit?: Pt[];
  xLabels?: AxisSpec['labels'];
  yLabels?: AxisSpec['labels'];
}

/** A plane sized to hold the layer's points (and the hidden `alsoFit` points), with equal steps unless told otherwise. */
export function planeFor(layer: PlaneLayer, reveal: PlaneLayer | undefined, options: PlaneOptions = {}): PlaneFigure {
  const all: Pt[] = [...(options.alsoFit ?? [])];
  for (const part of [layer, reveal ?? {}]) {
    all.push(...(part.points ?? []).map((p) => p.at));
    for (const segment of part.segments ?? []) all.push(segment.from, segment.to);
    for (const polygon of part.polygons ?? []) all.push(...polygon.vertices);
  }
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const common = { pad: options.pad, zero: options.zero, minIntervals: options.minIntervals };
  return {
    ...layer,
    x: fitAxis(xs, options.xStep ?? options.step ?? 1, { ...common, labelEvery: options.labelEvery, title: options.xTitle, labels: options.xLabels }),
    y: fitAxis(ys, options.yStep ?? options.step ?? 1, { ...common, labelEvery: options.labelEvery, title: options.yTitle, labels: options.yLabels }),
    grid: options.grid ?? 'full',
    ...(reveal ? { reveal } : {}),
    ...(options.summary ? { summary: options.summary } : {}),
  };
}

export const dot = (id: string, at: Pt, extra: Partial<PlanePoint> = {}): PlanePoint => ({ id, at, label: id, ...extra });

// --- multi-select ----------------------------------------------------------------------------------------------

export interface MultiOption {
  id: string;
  label?: string;
  labelKey?: string;
  labelValues?: Record<string, string | number>;
  right: boolean;
}

/** A shuffled multi-select response; the answer is the set of ids marked `right`. */
export function multiOf(options: MultiOption[], random: Random): { response: MultiResponse; answerText: string } {
  const order = shuffle(options, random);
  const choices: ChoiceOption[] = order.map((option) => ({
    id: option.id,
    ...(option.labelKey ? { labelKey: option.labelKey, ...(option.labelValues ? { labelValues: option.labelValues } : {}) } : { label: option.label ?? option.id }),
  }));
  const correct = options.filter((option) => option.right).map((option) => option.id);
  return { response: { type: 'multi', options: choices, correctIds: correct }, answerText: encodeMulti(correct) };
}

export const trapsFor = (traps: Trap[], correct: string[]): Trap[] => dedupeTraps(traps, correct);

// --- numbers ----------------------------------------------------------------------------------------------------------

export const ri = (random: Random, min: number, max: number): number => min + Math.floor(random() * (max - min + 1));
export const pick = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];

/** An integer in [min, max] other than any of `not`. */
export function riNot(random: Random, min: number, max: number, not: number[] = []): number {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const v = ri(random, min, max);
    if (!not.includes(v)) return v;
  }
  throw new Error('no value left in the range');
}

/** A half-integer or tenth with a fractional part, in [-limit, limit]. */
export function fractional(random: Random, limit: number, kind: 'half' | 'tenth' | 'quarter' = 'half'): Rational {
  const d = kind === 'half' ? 2 : kind === 'quarter' ? 4 : 10;
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const n = ri(random, -limit * d, limit * d);
    if (n % d !== 0) return rat(n, d);
  }
  throw new Error('no fractional value');
}
