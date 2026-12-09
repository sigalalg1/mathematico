/**
 * The exact model of the coordinate plane for the G7A-01 units.
 *
 * Everything here is plain data and exact rational arithmetic: a point is two
 * rationals, a figure is axes plus points, segments and polygons, and every
 * answer is judged by a declarative rule (a point must be 4 units from P along
 * an axis, a polygon must be a rectangle of area 24), never by comparing with
 * one hard-coded answer. Only axis-parallel geometry exists: lengths are
 * differences of one coordinate, areas are products of two such lengths, and
 * nothing here knows a diagonal distance.
 */
import { abs, add, cmp, eq, formatRational, mul, parseRational, rat, sign, sub, uniqueValues, type Rational } from '../rational';

export interface Pt {
  x: Rational;
  y: Rational;
}

export const pt = (x: number | Rational, y: number | Rational): Pt => ({ x: typeof x === 'number' ? rat(x) : x, y: typeof y === 'number' ? rat(y) : y });
export const ptEq = (a: Pt, b: Pt): boolean => eq(a.x, b.x) && eq(a.y, b.y);
/** `(-3, 4)`, `(1/2, 0)`; the canonical text for a point. */
export const ptText = (p: Pt): string => `(${formatRational(p.x)}, ${formatRational(p.y)})`;
export const ptKey = (p: Pt): string => `${formatRational(p.x)},${formatRational(p.y)}`;
export const swapPt = (p: Pt): Pt => ({ x: p.y, y: p.x });

export function uniquePoints(points: Pt[]): Pt[] {
  const out: Pt[] = [];
  for (const p of points) if (!out.some((q) => ptEq(p, q))) out.push(p);
  return out;
}

export const samePointSet = (a: Pt[], b: Pt[]): boolean => {
  const ua = uniquePoints(a);
  const ub = uniquePoints(b);
  return ua.length === ub.length && ua.every((p) => ub.some((q) => ptEq(p, q)));
};

// --- answers: points typed or tapped ------------------------------------------------------------

export const encodePoints = (points: Pt[]): string => JSON.stringify(points.map((p) => [formatRational(p.x), formatRational(p.y)]));

export function decodePoints(answer: string): Pt[] | null {
  try {
    const parsed: unknown = JSON.parse(answer);
    if (!Array.isArray(parsed)) return null;
    const out: Pt[] = [];
    for (const entry of parsed) {
      if (!Array.isArray(entry) || entry.length !== 2) return null;
      const x = typeof entry[0] === 'string' ? parseRational(entry[0]) : null;
      const y = typeof entry[1] === 'string' ? parseRational(entry[1]) : null;
      if (!x || !y) return null;
      out.push({ x, y });
    }
    return out;
  } catch {
    return null;
  }
}

// --- lengths, quadrants ------------------------------------------------------------------------------

export type SegmentKind = 'horizontal' | 'vertical' | 'neither' | 'point';

export function segmentKind(a: Pt, b: Pt): SegmentKind {
  const sameX = eq(a.x, b.x);
  const sameY = eq(a.y, b.y);
  if (sameX && sameY) return 'point';
  if (sameY) return 'horizontal';
  if (sameX) return 'vertical';
  return 'neither';
}

/** Length of an axis-parallel segment: the absolute difference of the one coordinate that changes. `null` for a diagonal. */
export function segmentLength(a: Pt, b: Pt): Rational | null {
  const kind = segmentKind(a, b);
  if (kind === 'neither') return null;
  return kind === 'vertical' ? abs(sub(b.y, a.y)) : abs(sub(b.x, a.x));
}

/** 1-4, or 0 for a point on an axis (including the origin): axes belong to no quadrant. */
export function quadrantOf(p: Pt): 0 | 1 | 2 | 3 | 4 {
  const sx = sign(p.x);
  const sy = sign(p.y);
  if (sx === 0 || sy === 0) return 0;
  if (sx > 0) return sy > 0 ? 1 : 4;
  return sy > 0 ? 2 : 3;
}

export const ROMAN = ['', 'I', 'II', 'III', 'IV'] as const;

// --- rectilinear polygons ----------------------------------------------------------------------------------

/** Twice the signed area by the shoelace sum: exact. Only used to validate; the student is taught rectangles and splitting. */
function shoelace2(vertices: Pt[]): Rational {
  let total = rat(0);
  for (let i = 0; i < vertices.length; i += 1) {
    const a = vertices[i];
    const b = vertices[(i + 1) % vertices.length];
    total = add(total, sub(mul(a.x, b.y), mul(b.x, a.y)));
  }
  return total;
}

export interface Rectilinear {
  area: Rational;
  perimeter: Rational;
}

type Edge = [Pt, Pt];

const edgesOf = (vertices: Pt[]): Edge[] => vertices.map((v, i) => [v, vertices[(i + 1) % vertices.length]] as Edge);

const between = (v: Rational, a: Rational, b: Rational): boolean => cmp(v, a) >= 0 && cmp(v, b) <= 0;
const lo = (a: Rational, b: Rational): Rational => (cmp(a, b) <= 0 ? a : b);
const hi = (a: Rational, b: Rational): Rational => (cmp(a, b) >= 0 ? a : b);

/** Do two axis-parallel segments share any point? */
function edgesTouch(e: Edge, f: Edge): boolean {
  const [ea, eb] = e;
  const [fa, fb] = f;
  return (
    cmp(lo(ea.x, eb.x), hi(fa.x, fb.x)) <= 0 &&
    cmp(lo(fa.x, fb.x), hi(ea.x, eb.x)) <= 0 &&
    cmp(lo(ea.y, eb.y), hi(fa.y, fb.y)) <= 0 &&
    cmp(lo(fa.y, fb.y), hi(ea.y, eb.y)) <= 0
  );
}

export type PolygonProblem = 'tooFew' | 'duplicate' | 'diagonal' | 'selfIntersecting' | 'degenerate';

/**
 * A simple rectilinear polygon (every side parallel to an axis, no side
 * crossing or touching another except consecutive sides at their shared
 * corner, nonzero area). Returns its area and perimeter, or the reason it is
 * not one.
 */
export function rectilinearProperties(vertices: Pt[]): Rectilinear | PolygonProblem {
  if (vertices.length < 4) return 'tooFew';
  if (uniquePoints(vertices).length !== vertices.length) return 'duplicate';
  const edges = edgesOf(vertices);
  if (edges.some(([a, b]) => segmentKind(a, b) === 'neither')) return 'diagonal';
  const n = edges.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const adjacent = j === i + 1 || (i === 0 && j === n - 1);
      if (!edgesTouch(edges[i], edges[j])) continue;
      if (!adjacent) return 'selfIntersecting';
      // Consecutive sides may meet only at their common corner, and must turn there.
      const kindI = segmentKind(edges[i][0], edges[i][1]);
      const kindJ = segmentKind(edges[j][0], edges[j][1]);
      if (kindI === kindJ) return 'degenerate';
    }
  }
  const twice = shoelace2(vertices);
  if (twice.n === 0) return 'degenerate';
  let perimeter = rat(0);
  for (const [a, b] of edges) perimeter = add(perimeter, segmentLength(a, b)!);
  return { area: mul(abs(twice), rat(1, 2)), perimeter };
}

export const isPolygonProblem = (value: Rectilinear | PolygonProblem): value is PolygonProblem => typeof value === 'string';

export type RectangleProblem = PolygonProblem | 'notRectangle';

/** The width and height of an axis-parallel rectangle given its four vertices in order. */
export function rectangleSides(vertices: Pt[]): { w: Rational; h: Rational } | RectangleProblem {
  if (vertices.length !== 4) return 'tooFew';
  const props = rectilinearProperties(vertices);
  if (isPolygonProblem(props)) return props;
  const xs = uniqueValues(vertices.map((v) => v.x));
  const ys = uniqueValues(vertices.map((v) => v.y));
  if (xs.length !== 2 || ys.length !== 2) return 'notRectangle';
  return { w: abs(sub(xs[0], xs[1])), h: abs(sub(ys[0], ys[1])) };
}

export const isRectangleProblem = (value: { w: Rational; h: Rational } | RectangleProblem): value is RectangleProblem => typeof value === 'string';

/** Axis-parallel rectangle from two opposite corners, vertices in order A(min,min) B(max,min) C(max,max) D(min,max). */
export function rectFrom(x1: number, y1: number, x2: number, y2: number): Pt[] {
  const [xa, xb] = x1 <= x2 ? [x1, x2] : [x2, x1];
  const [ya, yb] = y1 <= y2 ? [y1, y2] : [y2, y1];
  return [pt(xa, ya), pt(xb, ya), pt(xb, yb), pt(xa, yb)];
}

/** The bounds of a rectangle given its vertices. */
export function boundsOf(vertices: Pt[]): { x1: Rational; x2: Rational; y1: Rational; y2: Rational } {
  const xs = vertices.map((v) => v.x);
  const ys = vertices.map((v) => v.y);
  return {
    x1: xs.reduce((m, v) => (cmp(v, m) < 0 ? v : m)),
    x2: xs.reduce((m, v) => (cmp(v, m) > 0 ? v : m)),
    y1: ys.reduce((m, v) => (cmp(v, m) < 0 ? v : m)),
    y2: ys.reduce((m, v) => (cmp(v, m) > 0 ? v : m)),
  };
}

/** Where a point lies compared with a rectilinear polygon: inside, on its boundary or outside. */
export function locate(p: Pt, vertices: Pt[]): 'interior' | 'boundary' | 'exterior' {
  for (const [a, b] of edgesOf(vertices)) {
    if (between(p.x, lo(a.x, b.x), hi(a.x, b.x)) && between(p.y, lo(a.y, b.y), hi(a.y, b.y))) return 'boundary';
  }
  // Ray to the right: count vertical sides that straddle the point's height (half-open so a corner is counted once).
  let crossings = 0;
  for (const [a, b] of edgesOf(vertices)) {
    if (segmentKind(a, b) !== 'vertical') continue;
    const low = lo(a.y, b.y);
    const high = hi(a.y, b.y);
    if (cmp(a.x, p.x) > 0 && cmp(p.y, low) >= 0 && cmp(p.y, high) < 0) crossings += 1;
  }
  return crossings % 2 === 1 ? 'interior' : 'exterior';
}

/** The quadrants whose open region the rectangle's interior overlaps. */
export function quadrantsOverlapped(bounds: ReturnType<typeof boundsOf>): (1 | 2 | 3 | 4)[] {
  const out: (1 | 2 | 3 | 4)[] = [];
  const posX = sign(bounds.x2) > 0;
  const negX = sign(bounds.x1) < 0;
  const posY = sign(bounds.y2) > 0;
  const negY = sign(bounds.y1) < 0;
  if (posX && posY) out.push(1);
  if (negX && posY) out.push(2);
  if (negX && negY) out.push(3);
  if (posX && negY) out.push(4);
  return out;
}

// --- rules a point must satisfy ----------------------------------------------------------------------------

export type Direction = 'horizontal' | 'vertical' | 'right' | 'left' | 'up' | 'down' | 'any';

export type PointRule =
  | { kind: 'is'; points: Pt[] }
  | { kind: 'quadrant'; quadrant: 1 | 2 | 3 | 4 }
  | { kind: 'onXAxis' }
  | { kind: 'onYAxis' }
  | { kind: 'xEquals'; value: Rational }
  | { kind: 'yEquals'; value: Rational }
  /** On an axis-parallel segment of this length from `from`, optionally in one direction. */
  | { kind: 'axisParallel'; from: Pt; length: Rational; direction: Direction }
  /** A relation between the two coordinates: a·x + b·y = c (x = y, x + y = 7, y = x + 1, y = 2x). */
  | { kind: 'relation'; a: Rational; b: Rational; c: Rational }
  | { kind: 'all'; of: PointRule[] }
  | { kind: 'not'; of: PointRule };

export function satisfiesPoint(p: Pt, rule: PointRule): boolean {
  switch (rule.kind) {
    case 'is':
      return rule.points.some((q) => ptEq(p, q));
    case 'quadrant':
      return quadrantOf(p) === rule.quadrant;
    case 'onXAxis':
      return sign(p.y) === 0;
    case 'onYAxis':
      return sign(p.x) === 0;
    case 'xEquals':
      return eq(p.x, rule.value);
    case 'yEquals':
      return eq(p.y, rule.value);
    case 'axisParallel': {
      const { from, length, direction } = rule;
      const dx = sub(p.x, from.x);
      const dy = sub(p.y, from.y);
      const horizontal = sign(dy) === 0 && eq(abs(dx), length);
      const vertical = sign(dx) === 0 && eq(abs(dy), length);
      switch (direction) {
        case 'horizontal':
          return horizontal;
        case 'vertical':
          return vertical;
        case 'right':
          return horizontal && sign(dx) > 0;
        case 'left':
          return horizontal && sign(dx) < 0;
        case 'up':
          return vertical && sign(dy) > 0;
        case 'down':
          return vertical && sign(dy) < 0;
        default:
          return horizontal || vertical;
      }
    }
    case 'relation':
      return eq(add(mul(rule.a, p.x), mul(rule.b, p.y)), rule.c);
    case 'all':
      return rule.of.every((part) => satisfiesPoint(p, part));
    case 'not':
      return !satisfiesPoint(p, rule.of);
  }
}

/** Every point of a small search box that satisfies the rule (halves included): the brute force the tests use. */
export function pointsSatisfying(rule: PointRule, box: { min: number; max: number }, denominators = [1]): Pt[] {
  const values: Rational[] = [];
  for (const d of denominators) for (let n = box.min * d; n <= box.max * d; n += 1) values.push(rat(n, d));
  const unique = uniqueValues(values);
  const out: Pt[] = [];
  for (const x of unique) for (const y of unique) if (satisfiesPoint({ x, y }, rule)) out.push({ x, y });
  return out;
}

export function describeRuleSolutions(rule: PointRule): Pt[] | null {
  if (rule.kind === 'is') return rule.points;
  return null;
}

// --- rules a polygon must satisfy --------------------------------------------------------------------------

export type ShapeRule =
  /** Four vertices in order: an axis-parallel rectangle (or square) with these properties. */
  | { kind: 'rectangle'; area?: Rational; perimeter?: Rational; square?: boolean; include?: Pt[] }
  /** These vertices, in order, starting anywhere and going either way round. */
  | { kind: 'sameCycle'; vertices: Pt[] };

export type ShapeProblem = RectangleProblem | 'wrongArea' | 'wrongPerimeter' | 'notSquare' | 'missingVertex' | 'wrongPolygon' | 'count';

export function diagnoseShape(rule: ShapeRule, vertices: Pt[]): ShapeProblem | null {
  if (rule.kind === 'sameCycle') {
    const n = rule.vertices.length;
    if (vertices.length !== n) return 'count';
    for (let start = 0; start < n; start += 1) {
      for (const dir of [1, -1]) {
        if (vertices.every((v, i) => ptEq(v, rule.vertices[(((start + dir * i) % n) + n) % n]))) return null;
      }
    }
    return 'wrongPolygon';
  }
  const sides = rectangleSides(vertices);
  if (isRectangleProblem(sides)) return sides;
  if (rule.square && !eq(sides.w, sides.h)) return 'notSquare';
  if (rule.area && !eq(mul(sides.w, sides.h), rule.area)) return 'wrongArea';
  if (rule.perimeter && !eq(mul(rat(2), add(sides.w, sides.h)), rule.perimeter)) return 'wrongPerimeter';
  if (rule.include && !rule.include.every((needed) => vertices.some((v) => ptEq(v, needed)))) return 'missingVertex';
  return null;
}

// --- what a figure shows ----------------------------------------------------------------------------------------

export interface AxisSpec {
  min: Rational;
  max: Rational;
  /** The value of one grid interval on this axis. */
  step: Rational;
  /** Replaces the printed number of tick `index` (0 = the `min` tick); `null` leaves it blank, `'?'` marks the unknown one. */
  labels?: Record<number, string | null>;
  /** Print a number at every `labelEvery`-th tick only (counted from the first tick that is a multiple). Default 1. */
  labelEvery?: number;
  /** What the axis measures, for a graph about something ("hours", "km"). Default is the letter x or y. */
  title?: string;
}

export interface PlanePoint {
  id: string;
  at: Pt;
  label?: string;
  /** Print the pair next to the point. */
  showPair?: boolean;
  /** Draw a hollow ring instead of a dot (a point that is asked about). */
  ring?: boolean;
  tone?: 'main' | 'alt' | 'accent';
}

export interface PlaneSegment {
  from: Pt;
  to: Pt;
  label?: string;
  tone?: 'main' | 'alt' | 'accent';
  /** A length marker drawn beside the segment (a dimension line), not part of the shape. */
  dimension?: boolean;
}

export interface PlanePolygon {
  vertices: Pt[];
  /** Fill with unit squares drawn lightly (an area picture). */
  fill?: boolean;
  tone?: 'main' | 'alt' | 'accent';
  /** Written in the middle of the shape (the shape's own name). */
  label?: string;
  /** Tint the inside with the shape's colour (congruence and transformation figures). */
  tint?: boolean;
}

export interface PlaneLayer {
  points?: PlanePoint[];
  segments?: PlaneSegment[];
  polygons?: PlanePolygon[];
}

export interface PlaneFigure extends PlaneLayer {
  x: AxisSpec;
  y: AxisSpec;
  /** `full` draws every grid line, `ticks` only the tick marks on the axes, `none` leaves the plane blank. */
  grid: 'full' | 'ticks' | 'none';
  /** Drawn only after the student has answered (the missing vertex, the length). */
  reveal?: PlaneLayer;
  /** A short description for screen readers. */
  summary?: string;
}

/** Number of grid intervals along one axis. */
export const intervalsOf = (axis: AxisSpec): number => {
  const span = sub(axis.max, axis.min);
  return span.n / span.d / (axis.step.n / axis.step.d);
};

/** Is the picture drawn at one scale on both axes (equal geometric unit)? */
export const hasEqualScale = (figure: PlaneFigure): boolean => eq(figure.x.step, figure.y.step);

/** The value at tick `index` of an axis. */
export const tickValue = (axis: AxisSpec, index: number): Rational => add(axis.min, mul(axis.step, rat(index)));

export function figureProblems(figure: PlaneFigure): string[] {
  const problems: string[] = [];
  for (const [name, axis] of [['x', figure.x], ['y', figure.y]] as const) {
    const n = intervalsOf(axis);
    if (!Number.isInteger(n) || n < 1) problems.push(`${name} axis does not divide into whole intervals`);
    if (n > 24) problems.push(`${name} axis has too many intervals (${n})`);
  }
  const inside = (p: Pt): boolean =>
    cmp(p.x, figure.x.min) >= 0 && cmp(p.x, figure.x.max) <= 0 && cmp(p.y, figure.y.min) >= 0 && cmp(p.y, figure.y.max) <= 0;
  const layers = [figure, figure.reveal ?? {}];
  for (const layer of layers) {
    for (const p of layer.points ?? []) if (!inside(p.at)) problems.push(`point ${p.id} is off the plane`);
    for (const s of layer.segments ?? []) if (!inside(s.from) || !inside(s.to)) problems.push('segment leaves the plane');
    for (const poly of layer.polygons ?? []) if (!poly.vertices.every(inside)) problems.push('polygon leaves the plane');
  }
  return problems;
}
