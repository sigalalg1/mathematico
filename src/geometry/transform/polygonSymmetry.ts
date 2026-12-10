/**
 * Symmetry of a polygon outline, decided from the geometry and never from how it is drawn (G4G-05).
 *
 * A polygon here is a list of corners going round (any start, either direction). A turn or a flip
 * is a symmetry when the moved corners are the same closed outline: the same corners joined in the
 * same cyclic order, in either direction. The comparison is independent of the starting corner and
 * of the direction, and uses a controlled tolerance relative to the size of the figure, so a
 * regular hexagon with floating-point corners still has exactly 6 axes while a corner nudged by a
 * visible amount destroys the symmetry. Shapes whose corners are whole numbers can also be
 * analysed exactly with the shared Grade 7 model (`analyzeLatticePolygon`).
 *
 * Counting rules (used by every question of the symmetry units):
 * - `order` is the number of turns, 360 degrees counted ONCE, that carry the figure onto itself
 *   (the full turn is the identity). Order 1 therefore means "no turn symmetry other than the
 *   full turn".
 * - `axisCount` is the number of different mirror lines.
 */
import { symmetryAxes, turnSymmetries } from '../../signedNumbers/transform/motionModel';
import type { Pt } from '../../signedNumbers/plane/planeModel';

export interface Vec {
  x: number;
  y: number;
}

/** Tolerance, as a fraction of the figure's radius. */
export const SYMMETRY_TOLERANCE = 1e-7;

const RAD = Math.PI / 180;

export const centroidOf = (points: readonly Vec[]): Vec => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

export const distance = (a: Vec, b: Vec): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Counterclockwise turn of `p` about `c` by `deg` degrees (y up). */
export function rotatePoint(p: Vec, c: Vec, deg: number): Vec {
  const cos = Math.cos(deg * RAD);
  const sin = Math.sin(deg * RAD);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}

/** Mirror image of `p` in the line through `c` that makes the angle `axisDeg` with the x axis. */
export function reflectPoint(p: Vec, c: Vec, axisDeg: number): Vec {
  const cos = Math.cos(2 * axisDeg * RAD);
  const sin = Math.sin(2 * axisDeg * RAD);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos + dy * sin, y: c.y + dx * sin - dy * cos };
}

/** Are the two corner lists the same closed outline: same corners, same cyclic order, any start, either direction? */
export function sameOutlineWithin(a: readonly Vec[], b: readonly Vec[], eps: number): boolean {
  const n = a.length;
  if (b.length !== n || n === 0) return false;
  for (let start = 0; start < n; start += 1) {
    for (const dir of [1, -1]) {
      let ok = true;
      for (let i = 0; i < n && ok; i += 1) ok = distance(a[i], b[(((start + dir * i) % n) + n) % n]) <= eps;
      if (ok) return true;
    }
  }
  return false;
}

export type SymmetryClass = 'both' | 'reflection' | 'rotation' | 'neither';

/** The four classes of the lesson: reflection only, rotation only, both or neither (rotation means a turn other than the full turn). */
export const symmetryClass = (axisCount: number, order: number): SymmetryClass =>
  axisCount > 0 ? (order > 1 ? 'both' : 'reflection') : order > 1 ? 'rotation' : 'neither';

export interface PolygonSymmetry {
  /** The only point a turn symmetry can turn about (the centroid of the corners). */
  center: Vec;
  /** Direction of each mirror line, degrees in [0, 180), ascending. */
  axes: number[];
  /** The nontrivial turns, degrees in (0, 360), ascending (the full turn is not listed). */
  rotations: number[];
  axisCount: number;
  /** Number of turns that fit, the full turn counted once: 1 means none other than the full turn. */
  order: number;
  symmetryClass: SymmetryClass;
}

const modulo = (value: number, m: number): number => ((value % m) + m) % m;

/** Sorted angles with duplicates (and the wrap-around at `m`) merged. */
function uniqueAngles(angles: number[], m: number): number[] {
  const sorted = angles.map((a) => modulo(a, m)).sort((a, b) => a - b);
  const out: number[] = [];
  for (const a of sorted) if (out.length === 0 || a - out[out.length - 1] > 1e-5) out.push(a);
  if (out.length > 1 && m - out[out.length - 1] + out[0] < 1e-5) out.pop();
  return out;
}

/**
 * Every mirror line and every turn that carries the polygon onto itself. Any symmetry of the outline
 * fixes the centroid of the corners and sends the corner farthest from it to a corner at the same
 * distance, so those few candidates are tried against the whole outline. Corners must be real corners
 * (no three consecutive corners on a line).
 */
export function analyzePolygon(poly: readonly Vec[], tol = SYMMETRY_TOLERANCE): PolygonSymmetry {
  const center = centroidOf(poly);
  const radii = poly.map((p) => distance(p, center));
  const size = Math.max(...radii);
  const eps = tol * Math.max(size, 1e-9);
  const base = radii.indexOf(size);
  const baseAngle = Math.atan2(poly[base].y - center.y, poly[base].x - center.x) / RAD;
  const axes: number[] = [];
  const rotations: number[] = [];
  poly.forEach((p, j) => {
    if (Math.abs(radii[j] - size) > eps * 4) return;
    const angle = Math.atan2(p.y - center.y, p.x - center.x) / RAD;
    if (j !== base) {
      const turn = modulo(angle - baseAngle, 360);
      if (sameOutlineWithin(poly.map((q) => rotatePoint(q, center, turn)), poly, eps)) rotations.push(turn);
    }
    const axis = modulo((angle + baseAngle) / 2, 180);
    if (sameOutlineWithin(poly.map((q) => reflectPoint(q, center, axis)), poly, eps)) axes.push(axis);
  });
  const uniqueAxes = uniqueAngles(axes, 180);
  const uniqueTurns = uniqueAngles(rotations, 360).filter((a) => a > 1e-5);
  return { center, axes: uniqueAxes, rotations: uniqueTurns, axisCount: uniqueAxes.length, order: 1 + uniqueTurns.length, symmetryClass: symmetryClass(uniqueAxes.length, 1 + uniqueTurns.length) };
}

/** Does turning the polygon by `deg` about `center` give the same outline? (The centre need not be the centroid: a wrong centre just fails.) */
export function rotationMatches(poly: readonly Vec[], center: Vec, deg: number, tol = SYMMETRY_TOLERANCE): boolean {
  const eps = tol * Math.max(...poly.map((p) => distance(p, centroidOf(poly))), 1e-9);
  return sameOutlineWithin(poly.map((q) => rotatePoint(q, center, deg)), poly, eps);
}

/** Does flipping the polygon in the line through `through` at angle `axisDeg` give the same outline? */
export function reflectionMatches(poly: readonly Vec[], through: Vec, axisDeg: number, tol = SYMMETRY_TOLERANCE): boolean {
  const eps = tol * Math.max(...poly.map((p) => distance(p, centroidOf(poly))), 1e-9);
  return sameOutlineWithin(poly.map((q) => reflectPoint(q, through, axisDeg)), poly, eps);
}

/** Exact analysis of a polygon with whole-number (rational) corners, using the shared Grade 7 motion model. */
export function analyzeLatticePolygon(poly: Pt[]): { axisCount: number; order: number; symmetryClass: SymmetryClass } {
  const axisCount = symmetryAxes(poly).length;
  const order = 1 + turnSymmetries(poly).length;
  return { axisCount, order, symmetryClass: symmetryClass(axisCount, order) };
}

// --- builders -----------------------------------------------------------------------------------------------

/** Regular n-gon: radius `r`, first corner at angle `phaseDeg`. */
export function regularPolygon(n: number, r = 1, phaseDeg = 90, center: Vec = { x: 0, y: 0 }): Vec[] {
  return Array.from({ length: n }, (_, i) => ({ x: center.x + r * Math.cos((phaseDeg + (360 / n) * i) * RAD), y: center.y + r * Math.sin((phaseDeg + (360 / n) * i) * RAD) }));
}

export const turnAll = (poly: readonly Vec[], center: Vec, deg: number): Vec[] => poly.map((p) => rotatePoint(p, center, deg));
export const flipAll = (poly: readonly Vec[], through: Vec, axisDeg: number): Vec[] => poly.map((p) => reflectPoint(p, through, axisDeg));

/** A closed outline that repeats one motif `n` times about `center` (a turn symmetry of order n, no mirror line unless the motif has one). */
export function repeatMotif(motif: readonly Vec[], n: number, center: Vec = { x: 0, y: 0 }): Vec[] {
  return Array.from({ length: n }, (_, i) => turnAll(motif, center, (360 / n) * i)).flat();
}
