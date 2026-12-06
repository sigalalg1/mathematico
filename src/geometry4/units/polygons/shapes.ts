/**
 * Figure generators for the Polygons unit. Every polygon is produced in
 * "unit coordinates", then validated from its coordinates (validatePolygon,
 * convexity, minimum corner turn, minimum side length, no near-touching) before
 * it is used. Non-polygons (open, self-crossing, curved, disconnected) are
 * derived from valid polygons so each one has exactly one flaw.
 */
import {
  arePerpendicular,
  areParallel,
  cross,
  dist,
  dot,
  isConvexPolygon,
  reflexVertices,
  segmentsProperlyCross,
  sub,
  validatePolygon,
  type Pt,
} from '../../math';

export type Rand = () => number;

export const rr = (r: Rand, a: number, b: number): number => a + r() * (b - a);
export const ri = (r: Rand, a: number, b: number): number => a + Math.floor(r() * (b - a + 1));
export const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[ri(r, 0, xs.length - 1)];
export function shuffle<T>(r: Rand, xs: readonly T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export type PolyStyle = 'regular' | 'convex' | 'concave';

export interface PolyFig {
  kind: 'polygon';
  pts: Pt[];
  n: number;
  convex: boolean;
  regular: boolean;
}
export interface OpenFig {
  kind: 'open';
  pts: Pt[];
  n: number;
}
export interface CrossFig {
  kind: 'crossing';
  pts: Pt[];
  n: number;
}
export interface CircleFig {
  kind: 'circle';
}
export interface ApartFig {
  kind: 'apart';
  pieces: [Pt, Pt][];
}
export type Fig = PolyFig | OpenFig | CrossFig | CircleFig | ApartFig;
export type NonPolygonKind = 'open' | 'crossing' | 'circle' | 'apart';
export const NON_POLYGON_KINDS: NonPolygonKind[] = ['open', 'crossing', 'circle', 'apart'];

export const isPolygonFig = (f: Fig): f is PolyFig => f.kind === 'polygon';

// ------------------------------------------------------------- quality

const diagOf = (pts: readonly Pt[]): number => {
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
};

function pointSegmentDistance(p: Pt, a: Pt, b: Pt): number {
  const ab = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), ab) / (dot(ab, ab) || 1)));
  return dist(p, { x: a.x + ab.x * t, y: a.y + ab.y * t });
}

/** Turn (exterior angle) at vertex i in degrees, 0..180. */
export function turnDegrees(pts: readonly Pt[], i: number): number {
  const n = pts.length;
  const e1 = sub(pts[i], pts[(i + n - 1) % n]);
  const e2 = sub(pts[(i + 1) % n], pts[i]);
  return (Math.abs(Math.atan2(cross(e1, e2), dot(e1, e2))) * 180) / Math.PI;
}

/** Interior angle at vertex i in degrees (0..360), for a simple polygon. */
export function interiorDegrees(pts: readonly Pt[], i: number): number {
  const turn = turnDegrees(pts, i);
  return reflexVertices(pts).includes(i) ? 180 + turn : 180 - turn;
}

/**
 * Valid simple polygon AND comfortably readable: no tiny sides, no nearly
 * straight corners, no vertex hugging a non-neighbouring side.
 */
export function isWellShaped(pts: readonly Pt[], minTurn = 20): boolean {
  if (!validatePolygon(pts).ok) return false;
  const n = pts.length;
  const d = diagOf(pts);
  for (let i = 0; i < n; i += 1) {
    if (dist(pts[i], pts[(i + 1) % n]) < 0.22 * d) return false;
    if (turnDegrees(pts, i) < minTurn) return false;
    for (let j = 0; j < n; j += 1) {
      if (j === i || (j + 1) % n === i) continue;
      if (pointSegmentDistance(pts[i], pts[j], pts[(j + 1) % n]) < 0.15 * d) return false;
    }
  }
  return true;
}

// ------------------------------------------------------------- polygons

/**
 * A polygon of `n` sides with the requested character.
 *  - regular: all sides and angles equal
 *  - convex: irregular, every corner points outward (sometimes narrow or wide)
 *  - concave: irregular, at least one corner points inward
 */
export function makePolygon(random: Rand, n: number, style: PolyStyle): PolyFig {
  if (style === 'concave' && n < 4) throw new Error('a triangle cannot have an inward corner');
  for (let tries = 0; tries < 500; tries += 1) {
    const jitter = style === 'regular' ? 0 : style === 'convex' ? 0.5 : n === 4 ? 0.6 : 0.3;
    const weights = Array.from({ length: n }, () => 1 + (random() * 2 - 1) * jitter);
    const total = weights.reduce((s, w) => s + w, 0);
    let angle = random() * Math.PI * 2;
    const angles = weights.map((w) => {
      const a = angle;
      angle += (w / total) * Math.PI * 2;
      return a;
    });
    const radii = Array.from({ length: n }, () => (style === 'concave' ? rr(random, 0.85, 1) : 1));
    if (style === 'concave') {
      const dents = n >= 6 && random() < 0.35 ? 2 : 1;
      const first = ri(random, 0, n - 1);
      const chosen = dents === 2 ? [first, (first + ri(random, 2, n - 2)) % n] : [first];
      let ok = true;
      for (const i of chosen) {
        const p = { x: Math.cos(angles[(i + n - 1) % n]) * radii[(i + n - 1) % n], y: Math.sin(angles[(i + n - 1) % n]) * radii[(i + n - 1) % n] };
        const q = { x: Math.cos(angles[(i + 1) % n]) * radii[(i + 1) % n], y: Math.sin(angles[(i + 1) % n]) * radii[(i + 1) % n] };
        // The two neighbours must span less than a half turn round the dent, or its ray never meets their chord.
        const span = (((angles[(i + 1) % n] - angles[(i + n - 1) % n]) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        if (span > Math.PI * 0.92 || span < Math.PI * 0.25) {
          ok = false;
          break;
        }
        const dir = { x: Math.cos(angles[i]), y: Math.sin(angles[i]) };
        const chord = sub(q, p);
        const denom = cross(dir, chord);
        if (Math.abs(denom) < 1e-9) {
          ok = false;
          break;
        }
        // Distance along the vertex's own ray at which it would lie exactly on the chord of its neighbours.
        const hit = cross(p, chord) / denom;
        if (hit <= 0.2) {
          ok = false;
          break;
        }
        radii[i] = hit * rr(random, 0.35, 0.72);
      }
      if (!ok) continue;
    }
    const squash = style === 'regular' ? 1 : random() < 0.5 ? 1 : rr(random, 0.5, 0.8);
    const pts = angles.map((a, i) => ({ x: Math.cos(a) * radii[i] * squash, y: Math.sin(a) * radii[i] }));
    if (!isWellShaped(pts)) continue;
    const convex = isConvexPolygon(pts);
    if (style === 'concave') {
      const reflex = reflexVertices(pts);
      if (convex || reflex.length === 0 || reflex.some((i) => turnDegrees(pts, i) < 28)) continue;
    } else if (!convex) continue;
    if (style === 'convex') {
      const sides = pts.map((p, i) => dist(p, pts[(i + 1) % n]));
      if (Math.max(...sides) / Math.min(...sides) < 1.2) continue;
    }
    return { kind: 'polygon', pts, n, convex, regular: style === 'regular' };
  }
  throw new Error(`could not generate a ${style} ${n}-gon`);
}

// ------------------------------------------------------------- non-polygons

/** A path that is a polygon with one side left out (not closed). */
export function makeOpen(random: Rand, n = ri(random, 4, 6)): OpenFig {
  const style: PolyStyle = n >= 5 && random() < 0.35 ? 'concave' : 'convex';
  const base = makePolygon(random, n, style);
  return { kind: 'open', pts: base.pts, n };
}

/** A closed figure whose sides cross: two neighbouring corners swapped in a convex polygon. */
export function makeCrossing(random: Rand, n = ri(random, 4, 6)): CrossFig {
  for (let tries = 0; tries < 300; tries += 1) {
    const base = makePolygon(random, n, 'convex');
    const i = ri(random, 0, n - 2);
    const pts = base.pts.slice();
    [pts[i], pts[i + 1]] = [pts[i + 1], pts[i]];
    const check = validatePolygon(pts);
    if (check.ok || check.problem !== 'selfIntersection') continue;
    if (crossingIsClear(pts)) return { kind: 'crossing', pts, n };
  }
  throw new Error('could not generate a self-crossing figure');
}

/** Every crossing happens well inside both sides (so it is not a touching corner). */
function crossingIsClear(pts: readonly Pt[]): boolean {
  const n = pts.length;
  let crossings = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const c = pts[j];
      const d = pts[(j + 1) % n];
      if (!segmentsProperlyCross(a, b, c, d)) continue;
      crossings += 1;
      const u = sub(b, a);
      const v = sub(d, c);
      const t = cross(sub(c, a), v) / cross(u, v);
      const s = cross(sub(c, a), u) / cross(u, v);
      if (t < 0.2 || t > 0.8 || s < 0.2 || s > 0.8) return false;
    }
  }
  return crossings > 0;
}

/** Separate segments around a gap-filled outline: pieces of a shape that never join up. */
export function makeApart(random: Rand): ApartFig {
  const n = ri(random, 3, 5);
  const base = makePolygon(random, n, 'convex');
  const pieces: [Pt, Pt][] = base.pts.map((p, i) => {
    const q = base.pts[(i + 1) % n];
    const lerp = (t: number): Pt => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
    return [lerp(0.17), lerp(0.83)];
  });
  return { kind: 'apart', pieces };
}

export function makeNonPolygon(random: Rand, kind: NonPolygonKind): Fig {
  switch (kind) {
    case 'open':
      return makeOpen(random);
    case 'crossing':
      return makeCrossing(random);
    case 'apart':
      return makeApart(random);
    default:
      return { kind: 'circle' };
  }
}

// ------------------------------------------------------------- quadrilaterals

export type QuadKind = 'square' | 'rectangle' | 'rhombus' | 'parallelogram' | 'trapezoid' | 'kite';
export const QUAD_KINDS: QuadKind[] = ['square', 'rectangle', 'rhombus', 'parallelogram', 'trapezoid', 'kite'];

const nearly = (x: number, y: number): boolean => Math.abs(x - y) <= 1e-6 * Math.max(1, x, y);

/** Classification of a quadrilateral from its coordinates. Squares are reported as squares (and are also rectangles). */
export function classifyQuad(pts: readonly Pt[]): QuadKind | 'other' {
  if (pts.length !== 4 || !validatePolygon(pts).ok) return 'other';
  const side = (i: number): [Pt, Pt] => [pts[i], pts[(i + 1) % 4]];
  const len = (i: number): number => dist(...side(i));
  const rightAll = [0, 1, 2, 3].every((i) => arePerpendicular(...side(i), ...side((i + 1) % 4)));
  const equalAll = nearly(len(0), len(1)) && nearly(len(1), len(2)) && nearly(len(2), len(3));
  if (rightAll && equalAll) return 'square';
  if (rightAll) return 'rectangle';
  if (equalAll) return 'rhombus';
  const par02 = areParallel(...side(0), ...side(2));
  const par13 = areParallel(...side(1), ...side(3));
  if (par02 && par13) return 'parallelogram';
  if (par02 || par13) return 'trapezoid';
  const kite = (nearly(len(0), len(1)) && nearly(len(2), len(3))) || (nearly(len(1), len(2)) && nearly(len(3), len(0)));
  if (kite && isConvexPolygon(pts)) return 'kite';
  return 'other';
}

/** The smallest distance (degrees) of any interior angle from 90°. Used to avoid near-right angles in visual questions. */
export function minRightDeviation(pts: readonly Pt[]): number {
  return Math.min(...pts.map((_, i) => Math.abs(interiorDegrees(pts, i) - 90)));
}

const rad = (deg: number): number => (deg * Math.PI) / 180;

/** A quadrilateral of the requested family in unit coordinates, with real proportions and no near-right angles unless it is a rectangle/square. */
export function makeQuad(random: Rand, kind: QuadKind): Pt[] {
  for (let tries = 0; tries < 300; tries += 1) {
    let pts: Pt[];
    if (kind === 'square') pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
    else if (kind === 'rectangle') {
      const h = rr(random, 0.38, 0.62);
      pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: h }, { x: 0, y: h }];
    } else if (kind === 'rhombus') {
      const t = rad(rr(random, 48, 68));
      pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1 + Math.cos(t), y: Math.sin(t) }, { x: Math.cos(t), y: Math.sin(t) }];
    } else if (kind === 'parallelogram') {
      const t = rad(rr(random, 48, 66));
      const s = rr(random, 0.45, 0.72);
      pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1 + s * Math.cos(t), y: s * Math.sin(t) }, { x: s * Math.cos(t), y: s * Math.sin(t) }];
    } else if (kind === 'trapezoid') {
      const top = rr(random, 0.35, 0.6);
      const off = rr(random, 0.12, 0.3);
      const h = rr(random, 0.45, 0.7);
      pts = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: off + top, y: h }, { x: off, y: h }];
    } else {
      const h1 = rr(random, 0.28, 0.42);
      const w = random() < 0.5 ? rr(random, 0.78, 0.95) : rr(random, 0.18, 0.28);
      pts = [{ x: 0, y: 0 }, { x: w, y: h1 }, { x: 0, y: 1 }, { x: -w, y: h1 }];
    }
    if (!isWellShaped(pts, 25)) continue;
    if (classifyQuad(pts) !== kind) continue;
    if (kind !== 'square' && kind !== 'rectangle' && minRightDeviation(pts) < 22) continue;
    return pts;
  }
  throw new Error(`could not generate a ${kind}`);
}

/** Describes a figure for coverage tests. */
export function sidesOf(fig: Fig): number | null {
  return fig.kind === 'polygon' || fig.kind === 'open' || fig.kind === 'crossing' ? fig.n : null;
}
