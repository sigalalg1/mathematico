/**
 * The mathematics of a number line, separate from how it is drawn.
 *
 * A line is an evenly spaced run of ticks. `min`, `max` and `step` are exact
 * rationals, so a 0.5, 0.25 or ⅓ scale lands every tick on its true value —
 * there is no accumulated floating-point drift. The renderer and the question
 * generators both go through this module, so "where is -2.5 on screen" and
 * "does -2.5 sit on a tick" can never disagree.
 */
import {
  abs,
  add,
  cmp,
  eq,
  isInteger,
  mul,
  rat,
  sub,
  toNumber,
  type Rational,
} from './rational';

export interface LineScale {
  min: Rational;
  max: Rational;
  /** The value distance between neighbouring ticks. Positive. */
  step: Rational;
}

/** Number of intervals between `min` and `max`, or `null` when the step does not divide the span. */
export function intervalCount(scale: LineScale): number | null {
  const span = sub(scale.max, scale.min);
  if (span.n <= 0 || scale.step.n <= 0) return null;
  const quotient = mul(span, rat(scale.step.d, scale.step.n));
  return isInteger(quotient) ? quotient.n : null;
}

/** True for a usable scale: positive step that divides the span exactly. */
export function isValidScale(scale: LineScale): boolean {
  return intervalCount(scale) !== null;
}

/** The value of tick number `index`, counting from 0 at `min`. */
export function tickAt(scale: LineScale, index: number): Rational {
  return add(scale.min, mul(scale.step, rat(index)));
}

/** All tick values, left (or bottom) to right (or top). */
export function tickValues(scale: LineScale): Rational[] {
  const count = intervalCount(scale);
  if (count === null) throw new Error('step does not divide the span of the line');
  return Array.from({ length: count + 1 }, (_, index) => tickAt(scale, index));
}

/** Index of the tick holding `value`, or `null` when the value sits between ticks (or off the line). */
export function tickIndexOf(scale: LineScale, value: Rational): number | null {
  const offset = mul(sub(value, scale.min), rat(scale.step.d, scale.step.n));
  if (!isInteger(offset)) return null;
  const count = intervalCount(scale);
  return count !== null && offset.n >= 0 && offset.n <= count ? offset.n : null;
}

export const isOnTick = (scale: LineScale, value: Rational): boolean => tickIndexOf(scale, value) !== null;

/** Does the line contain this value at all (between its ends, inclusive)? */
export const containsValue = (scale: LineScale, value: Rational): boolean =>
  cmp(value, scale.min) >= 0 && cmp(value, scale.max) <= 0;

/** Does the line include zero as a tick? Questions about an unmarked zero rely on this. */
export const hasZeroTick = (scale: LineScale): boolean => isOnTick(scale, rat(0));

/**
 * Where a value sits along the line as a fraction in [0, 1] (0 = `min`,
 * 1 = `max`). Values off the line fall outside that range rather than clamp,
 * so callers can detect them.
 */
export function fractionAlong(scale: LineScale, value: number | Rational): number {
  const v = typeof value === 'number' ? value : toNumber(value);
  const lo = toNumber(scale.min);
  const hi = toNumber(scale.max);
  return (v - lo) / (hi - lo);
}

/** Inverse of `fractionAlong`. */
export function valueAtFraction(scale: LineScale, fraction: number): number {
  const lo = toNumber(scale.min);
  const hi = toNumber(scale.max);
  return lo + fraction * (hi - lo);
}

/**
 * Snaps a continuous position to the nearest multiple of `snap` that lies on
 * the line. The snap interval is a *mathematical* quantity chosen by the
 * question (a whole tick, or half a tick for "between the ticks" answers), so
 * a tap never needs to be pixel-perfect and never lands on a value the
 * question could not mean.
 */
export function snapToInterval(scale: LineScale, raw: number, snap: Rational = scale.step): Rational {
  const lo = toNumber(scale.min);
  const unit = toNumber(snap);
  const steps = Math.round((raw - lo) / unit);
  const maxSteps = Math.round((toNumber(scale.max) - lo) / unit);
  const clamped = Math.min(Math.max(steps, 0), maxSteps);
  return add(scale.min, mul(snap, rat(clamped)));
}

/** The snapped value for a pointer fraction (0–1) across the line. */
export function snapFraction(scale: LineScale, fraction: number, snap: Rational = scale.step): Rational {
  return snapToInterval(scale, valueAtFraction(scale, Math.min(Math.max(fraction, 0), 1)), snap);
}

/** Is a placed value close enough to the target? `tolerance` is in value units (0 = exact). */
export function isWithinTolerance(placed: Rational, target: Rational, tolerance: Rational): boolean {
  return cmp(abs(sub(placed, target)), tolerance) <= 0;
}

export type LabelPlan =
  /** Every tick carries its number. */
  | { kind: 'all' }
  /** Only these tick indices carry a number; the rest are bare marks. */
  | { kind: 'some'; indices: number[] };

/** Tick indices that carry a label under a plan. */
export function labeledIndices(scale: LineScale, plan: LabelPlan): number[] {
  const count = intervalCount(scale);
  if (count === null) return [];
  if (plan.kind === 'all') return Array.from({ length: count + 1 }, (_, index) => index);
  return [...new Set(plan.indices)].filter((index) => index >= 0 && index <= count).sort((a, b) => a - b);
}

/**
 * The smallest stride (in ticks) at which labels are far enough apart to read.
 * `minGap` and `width` are in the same drawing units. Always 1 for short lines.
 */
export function labelStride(tickCount: number, width: number, minGap: number): number {
  if (tickCount <= 1) return 1;
  const spacing = width / (tickCount - 1);
  return Math.max(1, Math.ceil(minGap / spacing));
}

/**
 * A partial-labelling plan that always keeps the question solvable: the
 * indices given are the "anchors" the student reads the scale from. Returns
 * `null` when fewer than two anchors are labelled, because a single label
 * cannot fix a scale unless zero is also visible.
 */
export function anchorsDetermineScale(scale: LineScale, plan: LabelPlan, zeroVisible: boolean): boolean {
  const indices = labeledIndices(scale, plan);
  if (indices.length >= 2) return true;
  if (indices.length === 1 && zeroVisible) {
    const zeroIndex = tickIndexOf(scale, rat(0));
    return zeroIndex !== null && zeroIndex !== indices[0];
  }
  return false;
}

/**
 * Infers the step of a line from two labelled ticks: the values `a` and `b`
 * written at tick positions `i` and `j`. Returns `null` when they cannot
 * describe a line (same position, or a step of zero or the wrong direction).
 */
export function inferStep(a: Rational, i: number, b: Rational, j: number): Rational | null {
  if (i === j) return null;
  const step = mul(sub(b, a), rat(1, j - i));
  return step.n > 0 ? step : null;
}

/**
 * A line is *valid* when the labels written on equally spaced ticks form an
 * arithmetic sequence that increases in the direction of the arrow. The
 * textbook's "is this a proper number line?" question asks exactly this.
 */
export function isConsistentLabelling(labels: Rational[]): boolean {
  if (labels.length < 2) return true;
  const step = sub(labels[1], labels[0]);
  if (step.n <= 0) return false;
  for (let index = 2; index < labels.length; index += 1) {
    if (!eq(sub(labels[index], labels[index - 1]), step)) return false;
  }
  return true;
}
