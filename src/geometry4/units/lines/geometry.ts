/**
 * Geometry helpers for the Lines unit: integer-coordinate figures (so every
 * relationship is exact), unambiguous direction choices, label-safe rendering.
 *
 * World coordinates are integers; only `renderSegments` rotates/scales them into
 * the 320x320 stage. Rotation and uniform scaling keep parallel/perpendicular
 * relationships, so answers are always computed from the integer figure.
 */
import {
  areParallel,
  areSameLine,
  arePerpendicular,
  dist,
  dot,
  fitToStage,
  len,
  segmentsShareAPoint,
  sqLen,
  sub,
  type Pt,
} from '../../math';
import type { GeoScene } from '../../scene';

export type R = () => number;
export const int = (r: R, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
export const pick = <T>(r: R, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
export const chance = (r: R, p: number): boolean => r() < p;
export function shuffled<T>(r: R, xs: readonly T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export interface Seg {
  a: Pt;
  b: Pt;
}

/** Primitive integer directions. The set is closed under "turn by 90 degrees". */
export const DIRS: readonly Pt[] = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
  { x: 1, y: -1 },
  { x: 2, y: 1 },
  { x: 1, y: 2 },
  { x: 2, y: -1 },
  { x: 1, y: -2 },
  { x: 3, y: 2 },
  { x: 2, y: 3 },
  { x: 3, y: -2 },
  { x: 2, y: -3 },
];
export const perp = (d: Pt): Pt => ({ x: -d.y, y: d.x });
export const dirLen = (d: Pt): number => Math.hypot(d.x, d.y);
export const dirOf = (s: Seg): Pt => sub(s.b, s.a);
export const segLength = (s: Seg): number => dist(s.a, s.b);

export type Relation = 'parallel' | 'perpendicular' | 'oblique';

export function relationOf(s: Seg, t: Seg): Relation {
  if (areParallel(s.a, s.b, t.a, t.b)) return 'parallel';
  if (arePerpendicular(s.a, s.b, t.a, t.b)) return 'perpendicular';
  return 'oblique';
}

/** Angle between two lines (0..90 degrees). */
export function lineAngle(u: Pt, v: Pt): number {
  const c = Math.abs(dot(u, v)) / (len(u) * len(v));
  return (Math.acos(Math.min(1, c)) * 180) / Math.PI;
}

/** Smallest angle (between lines) at which a non-parallel, non-perpendicular pair is allowed. */
export const MIN_OBLIQUE = 25;
export const MAX_OBLIQUE = 65;

/** Exactly parallel, exactly perpendicular, or clearly oblique: never "almost". */
export function isUnambiguous(s: Seg, t: Seg): boolean {
  if (relationOf(s, t) !== 'oblique') return true;
  const a = lineAngle(dirOf(s), dirOf(t));
  return a >= MIN_OBLIQUE && a <= MAX_OBLIQUE;
}

function pointSegDistance(p: Pt, a: Pt, b: Pt): number {
  const u = sub(b, a);
  const t = Math.max(0, Math.min(1, dot(sub(p, a), u) / sqLen(u)));
  return dist(p, { x: a.x + t * u.x, y: a.y + t * u.y });
}

export function segmentGap(s: Seg, t: Seg): number {
  if (segmentsShareAPoint(s.a, s.b, t.a, t.b)) return 0;
  return Math.min(pointSegDistance(s.a, t.a, t.b), pointSegDistance(s.b, t.a, t.b), pointSegDistance(t.a, s.a, s.b), pointSegDistance(t.b, s.a, s.b));
}

export const distanceToSegment = pointSegDistance;

/** How much two parallel segments overlap when projected on their common direction (0..1 of the shorter). */
export function projectionOverlap(s: Seg, t: Seg): number {
  const u = dirOf(s);
  const l = len(u);
  const proj = (p: Pt) => dot(p, u) / l;
  const [s0, s1] = [proj(s.a), proj(s.b)].sort((x, y) => x - y);
  const [t0, t1] = [proj(t.a), proj(t.b)].sort((x, y) => x - y);
  const overlap = Math.max(0, Math.min(s1, t1) - Math.max(s0, t0));
  return overlap / Math.max(1e-9, Math.min(s1 - s0, t1 - t0));
}

export interface SegmentOptions {
  minLen?: number;
  maxLen?: number;
  box?: number;
}

/** A random integer segment along `dir` (either sign) inside [0, box]². */
export function randomSegment(r: R, dir: Pt, { minLen = 4.2, maxLen = 9.5, box = 14 }: SegmentOptions = {}): Seg | null {
  const n = dirLen(dir);
  const ks: number[] = [];
  for (let k = 1; k <= 9; k += 1) if (n * k >= minLen && n * k <= maxLen) ks.push(k);
  if (ks.length === 0) return null;
  const k = pick(r, ks);
  const sign = chance(r, 0.5) ? 1 : -1;
  const v = { x: dir.x * k * sign, y: dir.y * k * sign };
  const xlo = Math.max(0, -v.x);
  const xhi = Math.min(box, box - v.x);
  const ylo = Math.max(0, -v.y);
  const yhi = Math.min(box, box - v.y);
  if (xlo > xhi || ylo > yhi) return null;
  const a = { x: int(r, xlo, xhi), y: int(r, ylo, yhi) };
  return { a, b: { x: a.x + v.x, y: a.y + v.y } };
}

/**
 * Chooses one direction per group so that groups are pairwise: perpendicular where
 * `perpOf` says so, otherwise clearly oblique (never parallel, never nearly anything).
 */
export function pickGroupDirections(r: R, groups: { perpOf?: number }[]): Pt[] {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const dirs: Pt[] = [];
    for (const g of groups) dirs.push(g.perpOf !== undefined ? perp(dirs[g.perpOf]) : pick(r, DIRS));
    let ok = true;
    for (let i = 0; i < dirs.length && ok; i += 1) {
      for (let j = i + 1; j < dirs.length && ok; j += 1) {
        const mustBePerp = groups[j].perpOf === i || groups[i].perpOf === j;
        const a = lineAngle(dirs[i], dirs[j]);
        if (mustBePerp) ok = Math.abs(a - 90) < 1e-9;
        else ok = a >= MIN_OBLIQUE && a <= MAX_OBLIQUE;
      }
    }
    if (ok) return dirs;
  }
  throw new Error('pickGroupDirections: no consistent directions');
}

export interface PlaceOptions extends SegmentOptions {
  /** Minimum distance between any two segments (world units). */
  gap?: number;
  attempts?: number;
  accept?: (segs: Seg[]) => boolean;
}

/** Random non-touching placement of one segment per direction; null when it cannot be done. */
export function placeSegments(r: R, dirs: readonly Pt[], { gap = 2.2, attempts = 120, accept, ...seg }: PlaceOptions = {}): Seg[] | null {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const segs: Seg[] = [];
    let ok = true;
    for (const d of dirs) {
      let placed: Seg | null = null;
      for (let tries = 0; tries < 40 && !placed; tries += 1) {
        const s = randomSegment(r, d, seg);
        if (s && segs.every((o) => segmentGap(s, o) >= gap && !areSameLine(s.a, s.b, o.a, o.b))) placed = s;
      }
      if (!placed) {
        ok = false;
        break;
      }
      segs.push(placed);
    }
    if (ok && (!accept || accept(segs))) return segs;
  }
  return null;
}

// ------------------------------------------------------------------ two-segment figures

export type PairMode = 'cross' | 'tee' | 'touch' | 'apart';

/** The two supporting lines meet at a point that lies on neither segment. */
export function meetOutsideBoth(s: Seg, t: Seg): boolean {
  if (areParallel(s.a, s.b, t.a, t.b)) return false;
  const x = lineMeet(s, t);
  return distanceToSegment(x, s.a, s.b) >= 1.5 && distanceToSegment(x, t.a, t.b) >= 1.5;
}

function lineMeet(s: Seg, t: Seg): Pt {
  const u = dirOf(s);
  const v = dirOf(t);
  const c = u.x * v.y - u.y * v.x;
  const w = sub(t.a, s.a);
  const k = (w.x * v.y - w.y * v.x) / c;
  return { x: s.a.x + k * u.x, y: s.a.y + k * u.y };
}

function secondDirection(r: R, rel: Relation, d1: Pt): Pt {
  if (rel === 'parallel') return d1;
  if (rel === 'perpendicular') return perp(d1);
  const options = DIRS.filter((d) => lineAngle(d, d1) >= MIN_OBLIQUE && lineAngle(d, d1) <= MAX_OBLIQUE && lineAngle(d, d1) > 1e-9);
  return pick(r, options);
}

const signed = (r: R, d: Pt): Pt => (chance(r, 0.5) ? d : { x: -d.x, y: -d.y });
const inBox = (p: Pt, box = 14) => p.x >= 0 && p.y >= 0 && p.x <= box && p.y <= box;

/** A segment through `x` with the crossing at parameter between 0.3 and 0.7. */
function throughPoint(r: R, x: Pt, d: Pt): Seg | null {
  const n = dirLen(d);
  const d1 = signed(r, d);
  const options: [number, number][] = [];
  for (let i = 1; i <= 6; i += 1) {
    for (let j = 1; j <= 6; j += 1) {
      const total = n * (i + j);
      const f = i / (i + j);
      if (total >= 4.5 && total <= 10 && f >= 0.3 && f <= 0.7) options.push([i, j]);
    }
  }
  const [i, j] = pick(r, options);
  const s = { a: { x: x.x - d1.x * i, y: x.y - d1.y * i }, b: { x: x.x + d1.x * j, y: x.y + d1.y * j } };
  return inBox(s.a) && inBox(s.b) ? s : null;
}

/** From `x` outwards along d for 3.5–8 units. */
function fromPoint(r: R, x: Pt, d: Pt): Seg | null {
  const n = dirLen(d);
  const d1 = signed(r, d);
  const ms: number[] = [];
  for (let m = 1; m <= 8; m += 1) if (n * m >= 3.5 && n * m <= 8) ms.push(m);
  const m = pick(r, ms);
  const s = { a: x, b: { x: x.x + d1.x * m, y: x.y + d1.y * m } };
  return inBox(s.b) ? s : null;
}

export interface PairOptions {
  accept?: (s: Seg, t: Seg) => boolean;
  /** Direction of the first segment; random when omitted. */
  dir?: Pt;
}

/** Two segments with an exactly known relation and layout. Parallel pairs are always 'apart'. */
export function makePair(r: R, rel: Relation, mode: PairMode, { accept, dir }: PairOptions = {}): [Seg, Seg] {
  for (let attempt = 0; attempt < 400; attempt += 1) {
    const d1 = dir ?? pick(r, DIRS);
    const d2 = secondDirection(r, rel, d1);
    let pair: [Seg, Seg] | null = null;
    if (mode === 'apart') {
      const segs = placeSegments(r, [d1, d2], {
        gap: 2.4,
        attempts: 60,
        accept: ([s, t]) => (rel === 'parallel' ? true : meetOutsideBoth(s, t)),
      });
      if (segs) pair = [segs[0], segs[1]];
    } else {
      if (rel === 'parallel') throw new Error('parallel pairs never touch');
      const x = { x: int(r, 5, 9), y: int(r, 5, 9) };
      if (mode === 'cross') {
        const s = throughPoint(r, x, d1);
        const t = throughPoint(r, x, d2);
        if (s && t) pair = [s, t];
      } else if (mode === 'tee') {
        const s = throughPoint(r, x, d1);
        const t = fromPoint(r, x, d2);
        if (s && t) pair = [s, t];
      } else {
        const s = fromPoint(r, x, d1);
        const t = fromPoint(r, x, d2);
        if (s && t) pair = [s, t];
      }
    }
    if (pair && relationOf(pair[0], pair[1]) === rel && (!accept || accept(pair[0], pair[1]))) return pair;
  }
  throw new Error(`makePair: could not build ${rel}/${mode}`);
}

// ------------------------------------------------------------------ rendering

export const LETTERS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export interface RenderOptions {
  rotation: number;
  mirror?: boolean;
  /** Draw each segment's letter beside it. */
  labels?: boolean;
  margin?: number;
}

const LABEL_OFFSET = 16;
const labelPosition = (a: Pt, b: Pt): Pt => {
  const d = sub(b, a);
  const l = len(d) || 1;
  return { x: (a.x + b.x) / 2 - (d.y / l) * LABEL_OFFSET, y: (a.y + b.y) / 2 + (d.x / l) * LABEL_OFFSET };
};

const STAGE = 320;
/** Smallest distances that keep a label readable. */
export const LABEL_CLEAR_SEGMENT = 13;
export const LABEL_CLEAR_LABEL = 18;

/** Smallest clearance from a label position to everything it must not touch (negative when out of the stage). */
function clearance(pos: Pt, own: number, segs: readonly { a: Pt; b: Pt }[], placed: readonly Pt[]): number {
  let c = Math.min(pos.x, pos.y, STAGE - pos.x, STAGE - pos.y) - 8;
  segs.forEach((s, i) => {
    if (i !== own) c = Math.min(c, pointSegDistance(pos, s.a, s.b) - LABEL_CLEAR_SEGMENT + 13);
  });
  for (const p of placed) c = Math.min(c, dist(pos, p) - LABEL_CLEAR_LABEL + 13);
  return c;
}

/**
 * Rotates/mirrors/scales integer segments into the stage. With `labels`, each
 * segment is drawn from whichever end puts its letter on the emptier side;
 * returns null when some letter would touch a line or another letter.
 */
export function renderSegments(world: readonly Seg[], { rotation, mirror = false, labels = false, margin = 46 }: RenderOptions): GeoScene | null {
  const fx = mirror ? -1 : 1;
  const raw = world.flatMap((s) => [
    { x: s.a.x * fx, y: s.a.y },
    { x: s.b.x * fx, y: s.b.y },
  ]);
  const fitted = fitToStage(raw, { rotation, margin });
  const segs = world.map((_, i) => ({ a: fitted[2 * i], b: fitted[2 * i + 1] }));
  if (labels) {
    const placed: Pt[] = [];
    for (let i = 0; i < segs.length; i += 1) {
      const normal = labelPosition(segs[i].a, segs[i].b);
      const swapped = labelPosition(segs[i].b, segs[i].a);
      const c1 = clearance(normal, i, segs, placed);
      const c2 = clearance(swapped, i, segs, placed);
      if (c2 > c1) segs[i] = { a: segs[i].b, b: segs[i].a };
      placed.push(c2 > c1 ? swapped : normal);
    }
    for (let i = 0; i < segs.length; i += 1) {
      const others = placed.filter((_, j) => j !== i);
      if (clearance(placed[i], i, segs, others) < 13) return null;
    }
  }
  const points = segs.flatMap((s, i) => [
    { id: `p${2 * i}`, x: s.a.x, y: s.a.y },
    { id: `p${2 * i + 1}`, x: s.b.x, y: s.b.y },
  ]);
  return {
    points,
    segments: segs.map((_, i) => ({ id: LETTERS[i], a: `p${2 * i}`, b: `p${2 * i + 1}`, ...(labels ? { label: LETTERS[i] } : {}) })),
  };
}

/** A rotation for display: often exactly horizontal/vertical, otherwise anything. */
export function pickRotation(r: R): number {
  const x = r();
  if (x < 0.3) return 0;
  if (x < 0.4) return 90;
  return int(r, 1, 35) * 5 + (chance(r, 0.5) ? 0 : 180);
}

export const unit = (a: Pt, b: Pt): Pt => {
  const d = sub(b, a);
  const l = len(d);
  return { x: d.x / l, y: d.y / l };
};
