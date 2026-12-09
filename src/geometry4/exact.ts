/**
 * Exact (integer) shape facts for quadrilaterals and triangles.
 *
 * Every verdict here comes from integer arithmetic on lattice points: squared
 * lengths for "equal sides", dot products for "right angle", cross products for
 * "parallel". Nothing is compared through floating point, so a corner that is
 * 89 degrees can never pass as a right angle, and a figure never has to "look"
 * right. Inputs that are not whole numbers are refused (null), never guessed.
 *
 * This is the shared pure engine for quadrilateral work; the maths knows
 * nothing about colours, grids or grades.
 *
 * TRAPEZOID CONVENTION (kept from the Grade 4 repository, see
 * `classifyQuad` in units/polygons/shapes.ts and the "exactly one pair" build
 * tasks in units/lines): a trapezoid has EXACTLY ONE pair of parallel sides, so
 * a parallelogram (and therefore a rectangle, a rhombus or a square) is NOT a
 * trapezoid. Squares, rectangles and rhombi ARE parallelograms (inclusion).
 */
import { validatePolygon, type Pt } from './math';

export type QuadName = 'square' | 'rectangle' | 'rhombus' | 'parallelogram' | 'trapezoid' | 'kite' | 'other';

/** The names a quadrilateral can satisfy at the same time (inclusion), without "other". */
export type QuadKindName = Exclude<QuadName, 'other'>;
export const QUAD_KIND_NAMES: QuadKindName[] = ['square', 'rectangle', 'rhombus', 'parallelogram', 'trapezoid', 'kite'];

export interface QuadFacts {
  /** Squared length of side i (vertex i to vertex i+1). */
  sidesSq: [number, number, number, number];
  /** Dot product of the two sides that meet at vertex i (0 exactly when the corner is a right angle). */
  cornerDot: [number, number, number, number];
  /** Cross product (twice the signed triangle area) at vertex i; its sign is the turning direction. */
  cornerCross: [number, number, number, number];
  rightCorners: number[];
  /** side 0 is parallel to side 2 / side 1 is parallel to side 3 (cross product exactly 0). */
  parallelPairs: [boolean, boolean];
  parallelPairCount: 0 | 1 | 2;
  allSidesEqual: boolean;
  oppositeSidesEqual: boolean;
  /** Two pairs of equal ADJACENT sides (a rhombus has this too), convex only. */
  adjacentPairsEqual: boolean;
  convex: boolean;
  /** Twice the area. */
  area2: number;
  isSquare: boolean;
  isRectangle: boolean;
  isRhombus: boolean;
  isParallelogram: boolean;
  /** Exactly one pair of parallel sides (repository convention). */
  isTrapezoid: boolean;
  /** Most specific name. */
  name: QuadName;
}

const isInt = (n: number): boolean => Number.isSafeInteger(n);
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (u: Pt, v: Pt): number => u.x * v.x + u.y * v.y;
const cross = (u: Pt, v: Pt): number => u.x * v.y - u.y * v.x;
const sq = (u: Pt): number => u.x * u.x + u.y * u.y;

/** Facts about a quadrilateral given as four integer points in order; null when it is not a simple, non-degenerate quadrilateral on whole-number points. */
export function quadFacts(pts: readonly Pt[]): QuadFacts | null {
  if (pts.length !== 4 || !pts.every((p) => isInt(p.x) && isInt(p.y))) return null;
  if (!validatePolygon(pts).ok) return null;
  const side = (i: number): Pt => sub(pts[(i + 1) % 4], pts[i]);
  const sidesSq = [0, 1, 2, 3].map((i) => sq(side(i))) as QuadFacts['sidesSq'];
  const cornerDot = [0, 1, 2, 3].map((i) => dot(sub(pts[(i + 3) % 4], pts[i]), side(i))) as QuadFacts['cornerDot'];
  const cornerCross = [0, 1, 2, 3].map((i) => cross(side((i + 3) % 4), side(i))) as QuadFacts['cornerCross'];
  const rightCorners = [0, 1, 2, 3].filter((i) => cornerDot[i] === 0);
  const p0 = cross(side(0), side(2)) === 0;
  const p1 = cross(side(1), side(3)) === 0;
  const parallelPairCount = ((p0 ? 1 : 0) + (p1 ? 1 : 0)) as 0 | 1 | 2;
  const allSidesEqual = sidesSq.every((s) => s === sidesSq[0]);
  const oppositeSidesEqual = sidesSq[0] === sidesSq[2] && sidesSq[1] === sidesSq[3];
  const convex = cornerCross.every((c) => c > 0) || cornerCross.every((c) => c < 0);
  const adjacentPairsEqual = convex && ((sidesSq[0] === sidesSq[1] && sidesSq[2] === sidesSq[3]) || (sidesSq[1] === sidesSq[2] && sidesSq[3] === sidesSq[0]));
  const isRectangle = rightCorners.length === 4;
  const isSquare = isRectangle && allSidesEqual;
  const isRhombus = convex && allSidesEqual;
  const isParallelogram = parallelPairCount === 2;
  const isTrapezoid = parallelPairCount === 1 && convex;
  let name: QuadName = 'other';
  if (isSquare) name = 'square';
  else if (isRectangle) name = 'rectangle';
  else if (isRhombus) name = 'rhombus';
  else if (isParallelogram) name = 'parallelogram';
  else if (isTrapezoid) name = 'trapezoid';
  else if (adjacentPairsEqual) name = 'kite';
  let area2 = 0;
  for (let i = 0; i < 4; i += 1) area2 += pts[i].x * pts[(i + 1) % 4].y - pts[(i + 1) % 4].x * pts[i].y;
  return {
    sidesSq,
    cornerDot,
    cornerCross,
    rightCorners,
    parallelPairs: [p0, p1],
    parallelPairCount,
    allSidesEqual,
    oppositeSidesEqual,
    adjacentPairsEqual,
    convex,
    area2: Math.abs(area2),
    isSquare,
    isRectangle,
    isRhombus,
    isParallelogram,
    isTrapezoid,
    name,
  };
}

/** Every name the quadrilateral satisfies (a square is also a rectangle, a rhombus and a parallelogram). */
export function quadMemberships(facts: QuadFacts): Record<QuadKindName, boolean> {
  return {
    square: facts.isSquare,
    rectangle: facts.isRectangle,
    rhombus: facts.isRhombus,
    parallelogram: facts.isParallelogram,
    trapezoid: facts.isTrapezoid,
    kite: facts.adjacentPairsEqual,
  };
}

/** The angle at corner i in degrees, for display and for spacing checks only (verdicts never use it). */
export function cornerDegrees(pts: readonly Pt[], i: number): number {
  const n = pts.length;
  const u = sub(pts[(i + n - 1) % n], pts[i]);
  const v = sub(pts[(i + 1) % n], pts[i]);
  return (Math.atan2(Math.abs(cross(u, v)), dot(u, v)) * 180) / Math.PI;
}

/** Smallest distance in degrees of any corner from a right angle. */
export function minRightDeviation(pts: readonly Pt[]): number {
  return Math.min(...pts.map((_, i) => Math.abs(cornerDegrees(pts, i) - 90)));
}

/** Smallest distance in degrees of any NON-right corner from a right angle (corners that are exactly right are skipped). */
export function minNonRightDeviation(pts: readonly Pt[]): number {
  const devs = pts.map((_, i) => Math.abs(cornerDegrees(pts, i) - 90)).filter((d) => d > 1e-9);
  return devs.length === 0 ? 90 : Math.min(...devs);
}

// ------------------------------------------------------------------ triangles

export type ExactSides = 'equilateral' | 'isosceles' | 'scalene';
export type ExactAngles = 'acute' | 'right' | 'obtuse';

export interface TriangleFacts {
  sidesSq: [number, number, number];
  /** Dot product at each vertex. */
  cornerDot: [number, number, number];
  /** Mutually exclusive: isosceles means exactly two equal sides. */
  sides: ExactSides;
  /** The inclusive reading: at least two equal sides. */
  atLeastTwoEqual: boolean;
  angles: ExactAngles;
}

/** Exact triangle classification on whole-number points; null for collinear or non-integer input. */
export function triangleFacts(a: Pt, b: Pt, c: Pt): TriangleFacts | null {
  if (![a, b, c].every((p) => isInt(p.x) && isInt(p.y))) return null;
  if (cross(sub(b, a), sub(c, a)) === 0) return null;
  const sidesSq: TriangleFacts['sidesSq'] = [sq(sub(c, b)), sq(sub(c, a)), sq(sub(b, a))];
  const cornerDot: TriangleFacts['cornerDot'] = [dot(sub(b, a), sub(c, a)), dot(sub(a, b), sub(c, b)), dot(sub(a, c), sub(b, c))];
  const equalPairs = [sidesSq[0] === sidesSq[1], sidesSq[1] === sidesSq[2], sidesSq[0] === sidesSq[2]].filter(Boolean).length;
  const sides: ExactSides = equalPairs === 3 ? 'equilateral' : equalPairs >= 1 ? 'isosceles' : 'scalene';
  const angles: ExactAngles = cornerDot.some((d) => d === 0) ? 'right' : cornerDot.some((d) => d < 0) ? 'obtuse' : 'acute';
  return { sidesSq, cornerDot, sides, atLeastTwoEqual: equalPairs >= 1, angles };
}
