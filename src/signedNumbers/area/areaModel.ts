/**
 * G7A-11: the exact geometry behind the perimeter and area units.
 *
 * Composite shapes are orthogonal polygons on whole-number coordinates; every
 * measure is computed twice, from the formula of the construction and from the
 * vertices (shoelace), and the two must agree before a shape is used. Missing
 * sides are inferred from closure: going round a closed orthogonal outline,
 * the total length moved right equals the total moved left (and up equals
 * down), so one unlabelled side in each direction can always be found.
 */
import type { Random } from '../generatorKit';
import { pt } from '../plane/planeModel';
import { isPolygonProblem, rectilinearProperties } from '../plane/planeModel';

export type XY = [number, number];

const ri = (random: Random, min: number, max: number): number => min + Math.floor(random() * (max - min + 1));

/** Twice the signed area of a polygon with whole-number vertices. */
export const shoelace2 = (pts: XY[]): number => pts.reduce((sum, [x, y], i) => sum + x * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * y, 0);

export const polygonArea = (pts: XY[]): number => Math.abs(shoelace2(pts)) / 2;

export interface Edge {
  from: number;
  to: number;
  horizontal: boolean;
  length: number;
}

/** The sides of an orthogonal outline (throws on a slanted side). */
export function edgesOf(pts: XY[]): Edge[] {
  return pts.map(([x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length];
    if (x !== x2 && y !== y2) throw new Error('a side is not axis-parallel');
    return { from: i, to: (i + 1) % pts.length, horizontal: y === y2, length: Math.abs(x2 - x) + Math.abs(y2 - y) };
  });
}

export const perimeterOf = (pts: XY[]): number => edgesOf(pts).reduce((sum, edge) => sum + edge.length, 0);

/**
 * The length of one hidden side found from closure alone: the lengths of the
 * sides in the same direction that run the same way must add up to the lengths
 * of those that run back. Returns `null` when two or more sides of that
 * direction are hidden (closure gives one equation per direction).
 */
export function inferHidden(pts: XY[], hidden: number[], index: number): number | null {
  const edges = edgesOf(pts);
  const mine = edges[index];
  const sameDirection = edges.filter((edge) => edge.horizontal === mine.horizontal);
  if (sameDirection.filter((edge) => hidden.includes(edges.indexOf(edge))).length !== 1) return null;
  const signed = (edge: Edge): number => {
    const [x, y] = pts[edge.from];
    const [x2, y2] = pts[edge.to];
    return edge.horizontal ? Math.sign(x2 - x) * edge.length : Math.sign(y2 - y) * edge.length;
  };
  const known = sameDirection.filter((edge) => edge !== mine).reduce((sum, edge) => sum + signed(edge), 0);
  return Math.abs(known);
}

export type CompositeKind = 'L' | 'T' | 'U' | 'step';

export interface Composite {
  kind: CompositeKind;
  pts: XY[];
  area: number;
  perimeter: number;
  width: number;
  height: number;
  /** A partition into rectangles whose areas add up to the area: [x, y, w, h]. */
  parts: [number, number, number, number][];
  /** The area of the bounding box minus the notches: the same area from the other direction. */
  boundingBox: number;
}

const normalise = (pts: XY[]): XY[] => {
  const minX = Math.min(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1]));
  return pts.map(([x, y]) => [x - minX, y - minY]);
};

/** Mirrors and turns by quarter turns at random (the shape stays the same, its sides change direction). */
function orient(random: Random, pts: XY[]): XY[] {
  let out = pts;
  if (random() < 0.5) out = out.map(([x, y]) => [-x, y] as XY);
  if (random() < 0.5) out = out.map(([x, y]) => [x, -y] as XY);
  if (random() < 0.5) out = out.map(([x, y]) => [y, x] as XY);
  return normalise(out);
}

/** A random orthogonal polygon of one kind, checked against the exact polygon model. */
export function compositeShape(random: Random, kind: CompositeKind): Composite {
  let pts: XY[];
  let parts: [number, number, number, number][];
  let area: number;
  if (kind === 'L') {
    const W = ri(random, 6, 10);
    const H = ri(random, 5, 9);
    const w = ri(random, 2, W - 2);
    const h = ri(random, 2, H - 2);
    pts = [[0, 0], [W, 0], [W, h], [w, h], [w, H], [0, H]];
    parts = [[0, 0, W, h], [0, h, w, H - h]];
    area = W * h + w * (H - h);
  } else if (kind === 'T') {
    const W = ri(random, 7, 10);
    const H = ri(random, 6, 9);
    const t = ri(random, 2, 3);
    const s = ri(random, 2, W - 4);
    const a = ri(random, 2, W - s - 2);
    pts = [[a, 0], [a + s, 0], [a + s, H - t], [W, H - t], [W, H], [0, H], [0, H - t], [a, H - t]];
    parts = [[a, 0, s, H - t], [0, H - t, W, t]];
    area = s * (H - t) + W * t;
  } else if (kind === 'U') {
    const W = ri(random, 7, 10);
    const H = ri(random, 6, 9);
    const a1 = ri(random, 2, 3);
    const a2 = ri(random, 2, 3);
    const d = ri(random, 2, H - 3);
    pts = [[0, 0], [W, 0], [W, H], [W - a2, H], [W - a2, d], [a1, d], [a1, H], [0, H]];
    parts = [[0, 0, W, d], [0, d, a1, H - d], [W - a2, d, a2, H - d]];
    area = W * d + (a1 + a2) * (H - d);
  } else {
    const W = ri(random, 7, 10);
    const H = ri(random, 6, 9);
    const x1 = ri(random, 2, 3);
    const x2 = ri(random, x1 + 2, W - 2);
    const h1 = ri(random, 2, 3);
    const h2 = ri(random, h1 + 2, H - 2);
    pts = [[0, 0], [W, 0], [W, h1], [x2, h1], [x2, h2], [x1, h2], [x1, H], [0, H]];
    parts = [[0, 0, W, h1], [0, h1, x2, h2 - h1], [0, h2, x1, H - h2]];
    area = W * h1 + x2 * (h2 - h1) + x1 * (H - h2);
  }
  pts = orient(random, pts);
  const width = Math.max(...pts.map((p) => p[0]));
  const height = Math.max(...pts.map((p) => p[1]));
  const exact = rectilinearProperties(pts.map(([x, y]) => pt(x, y)));
  if (isPolygonProblem(exact)) throw new Error(`bad ${kind} shape: ${exact}`);
  const perimeter = perimeterOf(pts);
  if (exact.area.n !== area || exact.area.d !== 1 || polygonArea(pts) !== area) throw new Error('shape area disagrees with the model');
  if (exact.perimeter.n !== perimeter || exact.perimeter.d !== 1) throw new Error('shape perimeter disagrees with the model');
  if (parts.reduce((sum, [, , w, h]) => sum + w * h, 0) !== area) throw new Error('partition does not add up to the area');
  return { kind, pts, area, perimeter, width, height, parts, boundingBox: width * height };
}

// --- quadrilaterals with perpendicular diagonals --------------------------------------------------------------------------

export interface DiagonalQuad {
  /** Vertices A (left end of the horizontal diagonal), B (top), C (right), D (bottom), counter-clockwise from the left. */
  pts: XY[];
  /** The horizontal diagonal AC and the vertical diagonal BD. */
  d1: number;
  d2: number;
  /** Where the vertical diagonal crosses the horizontal one, and where the horizontal one crosses the vertical. */
  left: number;
  right: number;
  up: number;
  down: number;
  area: number;
}

/**
 * A convex quadrilateral whose diagonals are perpendicular because they lie
 * on the axes: AC horizontal (left, right of the crossing) and BD vertical
 * (up, down). The crossing is anywhere on both diagonals, so neither has to
 * bisect the other.
 */
export function diagonalQuad(left: number, right: number, up: number, down: number): DiagonalQuad {
  const pts: XY[] = [[-left, 0], [0, up], [right, 0], [0, -down]];
  const d1 = left + right;
  const d2 = up + down;
  return { pts, d1, d2, left, right, up, down, area: polygonArea(pts) };
}

/** Is the polygon's own area exactly half the product of its two diagonals? (Only perpendicular diagonals do this.) */
export function halfProductFits(quad: XY[]): boolean {
  const [p, q, r, s] = quad;
  const d1: XY = [r[0] - p[0], r[1] - p[1]];
  const d2: XY = [s[0] - q[0], s[1] - q[1]];
  const dot = d1[0] * d2[0] + d1[1] * d2[1];
  const cross = d1[0] * d2[1] - d1[1] * d2[0];
  // Area is |cross| / 2 and the claimed half-product is |d1||d2| / 2: equal exactly when |cross| = |d1||d2| (dot = 0).
  return dot === 0 && Math.abs(cross) > 0;
}
