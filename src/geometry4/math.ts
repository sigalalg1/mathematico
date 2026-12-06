/**
 * Grade 4 geometry maths. Everything here is computed from coordinates; no
 * function trusts how a figure "looks". Integer coordinates give exact answers
 * for parallel/perpendicular/diagonal work; triangles (an equilateral triangle
 * cannot sit on integer coordinates) use a small relative tolerance.
 */
export interface Pt {
  x: number;
  y: number;
}

/** Relative tolerance for comparing lengths and for dot/cross products. */
export const EPS = 1e-6;

export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const cross = (u: Pt, v: Pt): number => u.x * v.y - u.y * v.x;
export const dot = (u: Pt, v: Pt): number => u.x * v.x + u.y * v.y;
export const sqLen = (u: Pt): number => u.x * u.x + u.y * u.y;
export const len = (u: Pt): number => Math.sqrt(sqLen(u));
export const dist = (a: Pt, b: Pt): number => len(sub(a, b));
export const samePoint = (a: Pt, b: Pt): boolean => dist(a, b) <= EPS;
export const midpoint = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** A zero-length segment has no direction and is never parallel or perpendicular to anything. */
export const isZeroLength = (a: Pt, b: Pt): boolean => samePoint(a, b);

/** Segments a-b and c-d lie along parallel directions (equal or opposite). Zero-length segments are rejected. */
export function areParallel(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  if (isZeroLength(a, b) || isZeroLength(c, d)) return false;
  const u = sub(b, a);
  const v = sub(d, c);
  return Math.abs(cross(u, v)) <= EPS * len(u) * len(v);
}

/** The directions of a-b and c-d meet at a right angle. Zero-length segments are rejected. */
export function arePerpendicular(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  if (isZeroLength(a, b) || isZeroLength(c, d)) return false;
  const u = sub(b, a);
  const v = sub(d, c);
  return Math.abs(dot(u, v)) <= EPS * len(u) * len(v);
}

/** Parallel directions AND the same supporting line (so the two are not "distinct parallel lines"). */
export function areSameLine(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  if (!areParallel(a, b, c, d)) return false;
  const u = sub(b, a);
  return Math.abs(cross(u, sub(c, a))) <= EPS * len(u) * Math.max(1, dist(a, c));
}

/** Distinct parallel lines: same direction, different supporting lines. */
export function areDistinctParallel(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  return areParallel(a, b, c, d) && !areSameLine(a, b, c, d);
}

/** Intersection of the two supporting lines, or null when they are parallel (or a segment has no length). */
export function supportingLinesIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  if (isZeroLength(a, b) || isZeroLength(c, d) || areParallel(a, b, c, d)) return null;
  const u = sub(b, a);
  const v = sub(d, c);
  const t = cross(sub(c, a), v) / cross(u, v);
  return { x: a.x + t * u.x, y: a.y + t * u.y };
}

/** `p` lies on the closed segment a-b. */
export function pointOnSegment(p: Pt, a: Pt, b: Pt): boolean {
  const u = sub(b, a);
  if (Math.abs(cross(u, sub(p, a))) > EPS * Math.max(1, len(u)) * Math.max(1, dist(a, p))) return false;
  const t = dot(sub(p, a), u) / Math.max(sqLen(u), EPS);
  return t >= -EPS && t <= 1 + EPS;
}

/** The segments share at least one point (touching ends and overlaps included). */
export function segmentsShareAPoint(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  if (pointOnSegment(a, c, d) || pointOnSegment(b, c, d) || pointOnSegment(c, a, b) || pointOnSegment(d, a, b)) return true;
  const o1 = Math.sign(cross(sub(b, a), sub(c, a)));
  const o2 = Math.sign(cross(sub(b, a), sub(d, a)));
  const o3 = Math.sign(cross(sub(d, c), sub(a, c)));
  const o4 = Math.sign(cross(sub(d, c), sub(b, c)));
  return o1 !== o2 && o3 !== o4 && o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0;
}

/** The segments cross at one point interior to both (a genuine "X"). */
export function segmentsProperlyCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const o1 = cross(sub(b, a), sub(c, a));
  const o2 = cross(sub(b, a), sub(d, a));
  const o3 = cross(sub(d, c), sub(a, c));
  const o4 = cross(sub(d, c), sub(b, c));
  const tol = EPS * Math.max(1, dist(a, b) * dist(c, d));
  return o1 * o2 < -tol * tol && o3 * o4 < -tol * tol;
}

/** Twice the signed area (positive when the vertices run counter-clockwise on screen-up axes). */
export function polygonArea2(pts: readonly Pt[]): number {
  let sum = 0;
  for (let i = 0; i < pts.length; i += 1) {
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum;
}

export type PolygonProblem =
  | 'tooFewVertices'
  | 'duplicateVertex'
  | 'zeroLengthSide'
  | 'redundantCollinearVertex'
  | 'selfIntersection'
  | 'overlappingSides';

export type PolygonCheck = { ok: true; convex: boolean; sides: number; area2: number } | { ok: false; problem: PolygonProblem };

/**
 * Is this ordered list of points a simple polygon? Rejects duplicate points,
 * zero-length sides, a vertex that is not a real corner (collinear with its
 * neighbours), self-crossings and sides that overlap or touch non-neighbours.
 */
export function validatePolygon(pts: readonly Pt[]): PolygonCheck {
  const n = pts.length;
  if (n < 3) return { ok: false, problem: 'tooFewVertices' };
  for (let i = 0; i < n; i += 1) {
    if (isZeroLength(pts[i], pts[(i + 1) % n])) return { ok: false, problem: 'zeroLengthSide' };
    for (let j = i + 1; j < n; j += 1) if (samePoint(pts[i], pts[j])) return { ok: false, problem: 'duplicateVertex' };
  }
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i + n - 1) % n];
    const next = pts[(i + 1) % n];
    const turn = cross(sub(pts[i], prev), sub(next, pts[i]));
    if (Math.abs(turn) <= EPS * dist(prev, pts[i]) * dist(pts[i], next)) {
      // Straight through (redundant vertex) or a hairpin (the sides overlap).
      return { ok: false, problem: dot(sub(pts[i], prev), sub(next, pts[i])) > 0 ? 'redundantCollinearVertex' : 'overlappingSides' };
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const neighbours = j === i + 1 || (i === 0 && j === n - 1);
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const c = pts[j];
      const d = pts[(j + 1) % n];
      if (neighbours) {
        // Neighbouring sides may only share their common vertex.
        const shared = j === i + 1 ? b : a;
        const farOne = j === i + 1 ? a : b;
        const farTwo = j === i + 1 ? d : c;
        if (pointOnSegment(farOne, shared, farTwo) || pointOnSegment(farTwo, shared, farOne)) return { ok: false, problem: 'overlappingSides' };
        continue;
      }
      if (segmentsShareAPoint(a, b, c, d)) {
        return { ok: false, problem: segmentsProperlyCross(a, b, c, d) ? 'selfIntersection' : 'overlappingSides' };
      }
    }
  }
  return { ok: true, convex: isConvexPolygon(pts), sides: n, area2: Math.abs(polygonArea2(pts)) };
}

/** Every interior angle is below 180°: all turns go the same way. Assumes a simple polygon. */
export function isConvexPolygon(pts: readonly Pt[]): boolean {
  const n = pts.length;
  let sign = 0;
  for (let i = 0; i < n; i += 1) {
    const turn = cross(sub(pts[(i + 1) % n], pts[i]), sub(pts[(i + 2) % n], pts[(i + 1) % n]));
    if (Math.abs(turn) <= EPS) continue;
    const s = Math.sign(turn);
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** Indices of the reflex (inward-pointing) vertices of a simple polygon. */
export function reflexVertices(pts: readonly Pt[]): number[] {
  const orientation = Math.sign(polygonArea2(pts));
  const n = pts.length;
  const out: number[] = [];
  for (let i = 0; i < n; i += 1) {
    const turn = cross(sub(pts[i], pts[(i + n - 1) % n]), sub(pts[(i + 1) % n], pts[i]));
    if (Math.sign(turn) === -orientation && Math.abs(turn) > EPS) out.push(i);
  }
  return out;
}

/** `p` is strictly inside the simple polygon (the boundary does not count). */
export function pointInPolygon(p: Pt, pts: readonly Pt[]): boolean {
  const n = pts.length;
  for (let i = 0; i < n; i += 1) if (pointOnSegment(p, pts[i], pts[(i + 1) % n])) return false;
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const a = pts[i];
    const b = pts[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

// ---------------------------------------------------------------- diagonals

/** Unordered pair key, so AC and CA are the same segment. */
export function segmentKey(a: string, b: string): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function splitSegmentKey(key: string): [string, string] {
  const [a, b] = key.split('-');
  return [a, b];
}

/** Vertex `i` and `j` of an `n`-gon are neighbours (the last and the first wrap round). */
export function areAdjacent(n: number, i: number, j: number): boolean {
  const d = Math.abs(i - j);
  return d === 1 || d === n - 1;
}

/** n(n-3)/2 — for checking generators; students are never asked for the formula. */
export const diagonalCount = (n: number): number => (n < 4 ? 0 : (n * (n - 3)) / 2);
/** n-3 diagonals leave each vertex. */
export const diagonalsFromEachVertex = (n: number): number => Math.max(0, n - 3);

export type Connection = 'side' | 'diagonal' | 'same';

/** What the segment between two vertices of the polygon (given as ordered ids) is. */
export function classifyConnection(vertexIds: readonly string[], a: string, b: string): Connection {
  if (a === b) return 'same';
  const i = vertexIds.indexOf(a);
  const j = vertexIds.indexOf(b);
  if (i < 0 || j < 0) throw new Error(`classifyConnection: unknown vertex ${i < 0 ? a : b}`);
  return areAdjacent(vertexIds.length, i, j) ? 'side' : 'diagonal';
}

/** Keys of every diagonal of the polygon, in a stable order. */
export function polygonDiagonals(vertexIds: readonly string[]): string[] {
  const keys: string[] = [];
  for (let i = 0; i < vertexIds.length; i += 1) {
    for (let j = i + 1; j < vertexIds.length; j += 1) {
      if (!areAdjacent(vertexIds.length, i, j)) keys.push(segmentKey(vertexIds[i], vertexIds[j]));
    }
  }
  return keys;
}

/** Keys of the diagonals that start at one vertex. */
export function diagonalsFromVertex(vertexIds: readonly string[], vertexId: string): string[] {
  return polygonDiagonals(vertexIds).filter((key) => splitSegmentKey(key).includes(vertexId));
}

export type DiagonalPlacement = 'inside' | 'outside' | 'partlyOutside';

/**
 * Where a diagonal runs relative to the polygon. In a convex polygon every
 * diagonal is inside; a concave polygon can have one that leaves the figure.
 * Both kinds are diagonals.
 */
export function diagonalPlacement(pts: readonly Pt[], i: number, j: number): DiagonalPlacement {
  const a = pts[i];
  const b = pts[j];
  const n = pts.length;
  const cuts = [0, 1];
  for (let k = 0; k < n; k += 1) {
    const c = pts[k];
    const d = pts[(k + 1) % n];
    if (segmentsShareAPoint(a, b, c, d) && !areParallel(a, b, c, d)) {
      const x = supportingLinesIntersection(a, b, c, d);
      if (x) {
        const t = dot(sub(x, a), sub(b, a)) / sqLen(sub(b, a));
        if (t > EPS && t < 1 - EPS) cuts.push(t);
      }
    }
  }
  cuts.sort((p, q) => p - q);
  let inside = 0;
  let outside = 0;
  for (let k = 0; k + 1 < cuts.length; k += 1) {
    if (cuts[k + 1] - cuts[k] <= EPS) continue;
    const t = (cuts[k] + cuts[k + 1]) / 2;
    const probe = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
    if (pointInPolygon(probe, pts)) inside += 1;
    else outside += 1;
  }
  if (outside === 0) return 'inside';
  if (inside === 0) return 'outside';
  return 'partlyOutside';
}

// ---------------------------------------------------------------- triangles

export type SideClass = 'equilateral' | 'isosceles' | 'scalene';
export type AngleClass = 'acute' | 'right' | 'obtuse';

export interface TriangleInfo {
  valid: boolean;
  /** Mutually exclusive: an equilateral triangle is reported as 'equilateral', not 'isosceles'. */
  sides: SideClass;
  /** True for equilateral AND for isosceles — the inclusive reading. */
  atLeastTwoEqual: boolean;
  angles: AngleClass;
  /** Lengths opposite vertices a, b, c. */
  lengths: [number, number, number];
  /** Index (0..2) of the apex (vertex between the two equal sides) when exactly two sides are equal. */
  apex: number | null;
}

const nearlyEqual = (x: number, y: number): boolean => Math.abs(x - y) <= EPS * Math.max(1, x, y);

/** Classifies by sides and by angles from coordinates. A zero-area triple is `valid: false`. */
export function classifyTriangle(a: Pt, b: Pt, c: Pt): TriangleInfo {
  const la = dist(b, c);
  const lb = dist(a, c);
  const lc = dist(a, b);
  const area2 = Math.abs(cross(sub(b, a), sub(c, a)));
  const valid = area2 > EPS * Math.max(1, la * lb);
  const ab = nearlyEqual(lc, lb);
  const bc = nearlyEqual(la, lc);
  const ac = nearlyEqual(la, lb);
  const equalPairs = [ab, bc, ac].filter(Boolean).length;
  const sides: SideClass = equalPairs === 3 ? 'equilateral' : equalPairs >= 1 ? 'isosceles' : 'scalene';
  const dotA = dot(sub(b, a), sub(c, a)) / Math.max(lc * lb, EPS);
  const dotB = dot(sub(a, b), sub(c, b)) / Math.max(lc * la, EPS);
  const dotC = dot(sub(a, c), sub(b, c)) / Math.max(lb * la, EPS);
  const dots = [dotA, dotB, dotC];
  const angles: AngleClass = dots.some((d) => Math.abs(d) <= EPS) ? 'right' : dots.some((d) => d < 0) ? 'obtuse' : 'acute';
  const apex = sides === 'isosceles' ? (ab ? 0 : bc ? 1 : 2) : null;
  return { valid, sides, atLeastTwoEqual: equalPairs >= 1, angles, lengths: [la, lb, lc], apex };
}

/** The 9 cells of the double classification; equilateral triangles can only be acute. */
export function isPossibleTriangleCombination(sides: SideClass, angles: AngleClass): boolean {
  return !(sides === 'equilateral' && angles !== 'acute');
}

// ----------------------------------------------------------------- transform

export function rotatePoint(p: Pt, degrees: number, about: Pt = { x: 0, y: 0 }): Pt {
  const r = (degrees * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const dx = p.x - about.x;
  const dy = p.y - about.y;
  return { x: about.x + dx * c - dy * s, y: about.y + dx * s + dy * c };
}

export function centroidOf(pts: readonly Pt[]): Pt {
  return { x: pts.reduce((s, p) => s + p.x, 0) / pts.length, y: pts.reduce((s, p) => s + p.y, 0) / pts.length };
}

/**
 * Rotates the points about their centre, then scales and centres them to fit a
 * `size`×`size` stage with `margin` to spare. Rotation and uniform scaling keep
 * every parallel, perpendicular, length-ratio and angle relationship intact.
 */
export function fitToStage(pts: readonly Pt[], opts: { rotation?: number; size?: number; margin?: number } = {}): Pt[] {
  const { rotation = 0, size = 320, margin = 40 } = opts;
  const center = centroidOf(pts);
  const rotated = pts.map((p) => rotatePoint(p, rotation, center));
  const xs = rotated.map((p) => p.x);
  const ys = rotated.map((p) => p.y);
  const w = Math.max(...xs) - Math.min(...xs) || 1;
  const h = Math.max(...ys) - Math.min(...ys) || 1;
  const scale = (size - margin * 2) / Math.max(w, h);
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  return rotated.map((p) => ({ x: size / 2 + (p.x - cx) * scale, y: size / 2 + (p.y - cy) * scale }));
}
