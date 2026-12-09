/**
 * Lattice quadrilaterals for the Quadrilaterals unit. Every figure is built on
 * whole-number points, so its name, its right angles, its parallel sides and
 * its equal sides are EXACT facts (see ../../exact.ts). The picture may be
 * turned to any angle afterwards; turning never changes a fact.
 *
 * This is generator code: it contains no colours or sizes, only geometry.
 */
import type { Pt } from '../../math';
import { cornerDegrees, minNonRightDeviation, quadFacts, type QuadFacts, type QuadName } from '../../exact';

export type Rand = () => number;
const ri = (r: Rand, a: number, b: number): number => a + Math.floor(r() * (b - a + 1));
const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[ri(r, 0, xs.length - 1)];

export function shuffleOf<T>(r: Rand, xs: readonly T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A corner that is not a right angle must differ from 90 degrees by at least this much, so no student has to judge a 2-degree difference by eye. */
export const MIN_VISIBLE_DEVIATION = 12;
/** No corner may be sharper than this (or the figure is a sliver). */
export const MIN_CORNER_DEGREES = 22;
/** Two opposite sides that are not parallel must differ in direction by at least this much. */
export const MIN_LEAN_DEGREES = 14;
/** A parallelogram that is not a rhombus: its two side lengths must differ clearly (squared ratio). */
export const MIN_SQUARED_RATIO = 1.5;

export type Orientation = 'axis' | 'tilt' | 'any';

export type LatticeKind = 'square' | 'rectangle' | 'rhombus' | 'parallelogram' | 'trapezoid' | 'rightTrapezoid' | 'kite' | 'other' | 'oneRight';

/** The name each lattice kind must have (right trapezoids are trapezoids). */
export const KIND_NAME: Record<LatticeKind, QuadName> = {
  square: 'square',
  rectangle: 'rectangle',
  rhombus: 'rhombus',
  parallelogram: 'parallelogram',
  trapezoid: 'trapezoid',
  rightTrapezoid: 'trapezoid',
  kite: 'kite',
  other: 'other',
  /** Exactly one right angle and no parallel sides: never a rectangle, a trapezoid or a parallelogram. */
  oneRight: 'other',
};

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** Primitive directions (a, b) with a, b in 1..3 that are not 45 degrees, plus the 45 degree one. */
const TILT_DIRS: Pt[] = [];
for (let a = 1; a <= 3; a += 1) for (let b = 1; b <= 3; b += 1) if (gcd(a, b) === 1 && a !== b) TILT_DIRS.push({ x: a, y: b });
const DIAG: Pt = { x: 1, y: 1 };

function direction(r: Rand, orientation: Orientation): Pt {
  const pool: Pt[] =
    orientation === 'axis'
      ? [{ x: 1, y: 0 }, { x: 0, y: 1 }]
      : orientation === 'tilt'
        ? [DIAG, ...TILT_DIRS, ...TILT_DIRS]
        : [{ x: 1, y: 0 }, { x: 0, y: 1 }, DIAG, ...TILT_DIRS];
  const d = pick(r, pool);
  // random mirror image so figures lean both ways
  return r() < 0.5 ? d : { x: d.x, y: -d.y };
}

const add = (p: Pt, q: Pt): Pt => ({ x: p.x + q.x, y: p.y + q.y });
const scale = (p: Pt, k: number): Pt => ({ x: p.x * k, y: p.y * k });
const quarter = (p: Pt): Pt => ({ x: -p.y, y: p.x });

/** Moves the points so the box starts at 0,0. */
export function normalize(pts: readonly Pt[]): Pt[] {
  const minX = Math.min(...pts.map((p) => p.x));
  const minY = Math.min(...pts.map((p) => p.y));
  return pts.map((p) => ({ x: p.x - minX, y: p.y - minY }));
}

export const extent = (pts: readonly Pt[]): number => Math.max(Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x)), Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y)));

/** Starts the cycle at a random vertex and maybe reverses it (the figure is the same). */
function relabel(r: Rand, pts: Pt[]): Pt[] {
  const start = ri(r, 0, 3);
  const turned = [0, 1, 2, 3].map((i) => pts[(start + i) % 4]);
  return r() < 0.5 ? turned : [turned[0], turned[3], turned[2], turned[1]];
}

/** A figure is legible when no corner is a sliver and every corner that is not exactly right is visibly different from a right angle. */
export function isLegible(pts: readonly Pt[]): boolean {
  if (!pts.every((_, i) => cornerDegrees(pts, i) >= MIN_CORNER_DEGREES)) return false;
  if (minNonRightDeviation(pts) < MIN_VISIBLE_DEVIATION) return false;
  // Opposite sides that are not exactly parallel must visibly lean apart.
  for (const i of [0, 1]) {
    const u = { x: pts[(i + 1) % 4].x - pts[i].x, y: pts[(i + 1) % 4].y - pts[i].y };
    const v = { x: pts[(i + 3) % 4].x - pts[(i + 2) % 4].x, y: pts[(i + 3) % 4].y - pts[(i + 2) % 4].y };
    const c = u.x * v.y - u.y * v.x;
    if (c !== 0 && (Math.atan2(Math.abs(c), Math.abs(u.x * v.x + u.y * v.y)) * 180) / Math.PI < MIN_LEAN_DEGREES) return false;
  }
  return true;
}

export interface LatticeQuad {
  kind: LatticeKind;
  pts: Pt[];
  facts: QuadFacts;
}

export interface MakeOptions {
  orientation?: Orientation;
  /** Rectangle: one side at least three times the other. */
  thin?: boolean;
  /** Parallelogram / rhombus / trapezoid corners that are close to (but visibly not) right angles. */
  near?: boolean;
  /** Largest allowed size of the bounding box. */
  maxExtent?: number;
}

function lengthPairs(maxComp: number): { u: Pt; v: Pt }[] {
  const vecs: Pt[] = [];
  for (let x = -maxComp; x <= maxComp; x += 1) for (let y = -maxComp; y <= maxComp; y += 1) if (x !== 0 || y !== 0) vecs.push({ x, y });
  return vecs.flatMap((u) => vecs.map((v) => ({ u, v })));
}

let pairCache: { u: Pt; v: Pt }[] | null = null;
const sq = (p: Pt): number => p.x * p.x + p.y * p.y;
const dotp = (p: Pt, q: Pt): number => p.x * q.x + p.y * q.y;
const crossp = (p: Pt, q: Pt): number => p.x * q.y - p.y * q.x;

function allPairs(): { u: Pt; v: Pt }[] {
  if (!pairCache) pairCache = lengthPairs(5).filter(({ u }) => u.x > 0 || (u.x === 0 && u.y > 0)).filter(({ u, v }) => crossp(u, v) > 0);
  return pairCache;
}

const sideAngle = (u: Pt, v: Pt): number => (Math.atan2(Math.abs(crossp(u, v)), dotp(u, v)) * 180) / Math.PI;

/** Builds one figure of the kind; throws if the options cannot be met after many tries (never returns a wrong figure). */
export function makeLatticeQuad(r: Rand, kind: LatticeKind, opts: MakeOptions = {}): LatticeQuad {
  const { orientation = 'any', thin = false, near = false, maxExtent = 8 } = opts;
  for (let tries = 0; tries < 600; tries += 1) {
    let pts: Pt[];
    if (kind === 'square' || kind === 'rectangle') {
      const d = direction(r, orientation);
      const n = quarter(d);
      let p = ri(r, 1, kind === 'square' ? 3 : 2);
      let q = p;
      if (kind === 'rectangle') {
        if (thin) {
          p = ri(r, 1, 2);
          q = p * ri(r, 3, 4);
        } else {
          q = p + 1;
        }
        if (r() < 0.5) [p, q] = [q, p];
      }
      pts = [{ x: 0, y: 0 }, scale(d, p), add(scale(d, p), scale(n, q)), scale(n, q)];
    } else if (kind === 'rhombus' || kind === 'parallelogram') {
      const candidates = allPairs().filter(({ u, v }) => {
        const same = sq(u) === sq(v);
        if (same !== (kind === 'rhombus')) return false;
        if (!same && Math.max(sq(u), sq(v)) < MIN_SQUARED_RATIO * Math.min(sq(u), sq(v))) return false;
        const angle = sideAngle(u, v);
        const dev = Math.abs(angle - 90);
        if (dev < MIN_VISIBLE_DEVIATION || angle < 28 || angle > 152) return false;
        if (near && dev > 32) return false;
        if (orientation === 'axis' && !(u.x === 0 || u.y === 0)) return false;
        return true;
      });
      if (candidates.length === 0) throw new Error(`no lattice ${kind}`);
      const { u, v } = pick(r, candidates);
      pts = [{ x: 0, y: 0 }, u, add(u, v), v];
      if (r() < 0.5) pts = pts.map((p) => ({ x: p.x, y: -p.y }));
    } else if (kind === 'trapezoid' || kind === 'rightTrapezoid') {
      const d = direction(r, orientation);
      const m = ri(r, 1, 3);
      let nn = ri(r, 1, 3);
      if (nn === m) nn = m + ri(r, 1, 2);
      const h = ri(r, 1, 3);
      const w = kind === 'rightTrapezoid' ? scale(quarter(d), h) : add(scale(quarter(d), h), scale(d, ri(r, -2, 2)));
      pts = [{ x: 0, y: 0 }, scale(d, m), add(w, scale(d, nn)), w];
    } else if (kind === 'kite') {
      const diag = r() < 0.5;
      const rr = ri(r, 3, 5);
      if (diag) {
        const a = ri(r, 2, 2 * rr);
        const b = ri(r, 0, a - 1);
        pts = [{ x: 0, y: 0 }, { x: a, y: b }, { x: rr, y: rr }, { x: b, y: a }];
      } else {
        const a = ri(r, 1, rr - 1);
        const b = ri(r, 1, 3);
        pts = [{ x: 0, y: 0 }, { x: a, y: b }, { x: rr, y: 0 }, { x: a, y: -b }];
        if (r() < 0.5) pts = pts.map((p) => ({ x: p.y, y: p.x }));
      }
    } else if (kind === 'oneRight') {
      // Two sides meet at a right angle; the fourth vertex is anywhere that keeps the other three corners from being right.
      const d = direction(r, orientation);
      const a = scale(d, ri(r, 1, 3));
      const c = scale(quarter(d), ri(r, 1, 3));
      pts = [a, { x: 0, y: 0 }, c, { x: ri(r, -5, 5), y: ri(r, -5, 5) }];
    } else {
      pts = [0, 1, 2, 3].map(() => ({ x: ri(r, 0, maxExtent), y: ri(r, 0, maxExtent) }));
    }
    const moved = relabel(r, normalize(pts));
    const facts = quadFacts(moved);
    if (!facts) continue;
    if (kind === 'oneRight') {
      if (facts.rightCorners.length !== 1 || facts.parallelPairCount !== 0) continue;
    } else if (facts.name !== KIND_NAME[kind]) continue;
    if (kind === 'rightTrapezoid' && facts.rightCorners.length !== 2) continue;
    if (kind === 'trapezoid' && facts.rightCorners.length !== 0) continue;
    if (kind === 'other' && (facts.parallelPairCount !== 0 || facts.adjacentPairsEqual)) continue;
    if (extent(moved) > maxExtent || extent(moved) < 2) continue;
    if (!isLegible(moved)) continue;
    return { kind, pts: moved, facts };
  }
  throw new Error(`could not generate a ${kind} (${JSON.stringify(opts)})`);
}
