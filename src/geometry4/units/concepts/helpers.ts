import {
  centroidOf,
  dist,
  dot,
  fitToStage,
  len,
  reflexVertices,
  segmentKey,
  sub,
  validatePolygon,
  cross,
  type Pt,
} from '../../math';
import type { GeoScene, ScenePoint } from '../../scene';

export type Rand = () => number;
export const STAGE = 320;

export const between = (r: Rand, a: number, b: number): number => a + r() * (b - a);
export const intIn = (r: Rand, a: number, b: number): number => a + Math.floor(r() * (b - a + 1));
export const pick = <T,>(r: Rand, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
export const chance = (r: Rand, p = 0.5): boolean => r() < p;

export function shuffle<T>(r: Rand, xs: readonly T[]): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const rad = (deg: number): number => (deg * Math.PI) / 180;
export const deg = (radians: number): number => (radians * 180) / Math.PI;
/** Unit vector for a screen angle in degrees (0 = right, 90 = down). */
export const unit = (degrees: number): Pt => ({ x: Math.cos(rad(degrees)), y: Math.sin(rad(degrees)) });
export const plus = (p: Pt, v: Pt, k = 1): Pt => ({ x: p.x + v.x * k, y: p.y + v.y * k });
export const inStage = (p: Pt, margin = 28): boolean => p.x >= margin && p.x <= STAGE - margin && p.y >= margin && p.y <= STAGE - margin;

/** Runs `fn` until it returns a value (generators reject unlucky random figures this way). */
export function retry<T>(tries: number, fn: () => T | null | undefined, what = 'figure'): T {
  for (let i = 0; i < tries; i += 1) {
    try {
      const value = fn();
      if (value !== null && value !== undefined) return value;
    } catch (error) {
      if (!(error instanceof Error) || !error.message.startsWith('labels')) throw error;
    }
  }
  throw new Error(`could not generate a valid ${what}`);
}

/** Vertex letters in alphabetical order starting at a random place (skips I and O, which look like 1 and 0). */
const LETTER_POOL = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W'];
export function letters(r: Rand, n: number): string[] {
  const start = r() < 0.5 ? 0 : intIn(r, 0, LETTER_POOL.length - n);
  return LETTER_POOL.slice(start, start + n);
}
/** Letters not in `used`, for extra points. */
export function otherLetters(r: Rand, used: readonly string[], n: number): string[] {
  return shuffle(r, LETTER_POOL.filter((l) => !used.includes(l))).slice(0, n);
}

// ------------------------------------------------------------------ labels

const LABEL_R = 20;
const LABEL_CLEAR = 13;
const DOT_CLEAR = 15;
const LABEL_GAP = 20;

const segDist = (p: Pt, a: Pt, b: Pt): number => {
  const d = sub(b, a);
  const l2 = dot(d, d);
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), d) / l2));
  return dist(p, { x: a.x + d.x * t, y: a.y + d.y * t });
};
const lineDist = (p: Pt, a: Pt, b: Pt): number => Math.abs(cross(sub(b, a), sub(p, a))) / (len(sub(b, a)) || 1);
const rayDist = (p: Pt, from: Pt, through: Pt): number => {
  const d = sub(through, from);
  return dot(sub(p, from), d) <= 0 ? dist(p, from) : lineDist(p, from, through);
};

function distanceFns(scene: GeoScene): ((p: Pt) => number)[] {
  const at = (id: string): Pt => {
    const p = scene.points.find((q) => q.id === id);
    if (!p) throw new Error(`unknown point ${id}`);
    return p;
  };
  const fns: ((p: Pt) => number)[] = [];
  for (const s of scene.segments ?? []) fns.push((p) => segDist(p, at(s.a), at(s.b)));
  for (const l of scene.lines ?? []) fns.push((p) => lineDist(p, at(l.a), at(l.b)));
  for (const ray of scene.rays ?? []) fns.push((p) => rayDist(p, at(ray.from), at(ray.through)));
  for (const poly of scene.polygons ?? []) {
    const n = poly.vertices.length;
    const edges = poly.open ? n - 1 : n;
    for (let i = 0; i < edges; i += 1) fns.push((p) => segDist(p, at(poly.vertices[i]), at(poly.vertices[(i + 1) % n])));
  }
  for (const c of scene.circles ?? []) fns.push((p) => Math.abs(dist(p, { x: c.cx, y: c.cy }) - c.r));
  return fns;
}

/** Centres of the length labels GeoCanvas draws beside segments. */
function segmentLabelCentres(scene: GeoScene): Pt[] {
  const out: Pt[] = [];
  for (const s of scene.segments ?? []) {
    if (!s.label) continue;
    const a = scene.points.find((p) => p.id === s.a)!;
    const b = scene.points.find((p) => p.id === s.b)!;
    const d = sub(b, a);
    const l = len(d) || 1;
    out.push({ x: (a.x + b.x) / 2 - (d.y / l) * 16, y: (a.y + b.y) / 2 + (d.x / l) * 16 });
  }
  return out;
}

const centreOf = (scene: GeoScene, p: ScenePoint, angle?: number): Pt => {
  const c = centroidOf(scene.points);
  const a = angle !== undefined ? rad(angle) : p.labelAngle !== undefined ? rad(p.labelAngle) : Math.atan2(p.y - c.y, p.x - c.x);
  return { x: p.x + Math.cos(a) * LABEL_R, y: p.y + Math.sin(a) * LABEL_R };
};

function labelFits(scene: GeoScene, fns: ((p: Pt) => number)[], c: Pt, owner: ScenePoint, others: readonly Pt[]): string | null {
  if (c.x < 12 || c.x > STAGE - 12 || c.y < 14 || c.y > STAGE - 14) return 'outside the stage';
  if (fns.some((f) => f(c) < LABEL_CLEAR)) return 'touches a line';
  for (const q of scene.points) if (q.id !== owner.id && q.dot !== false && dist(c, q) < DOT_CLEAR) return 'touches a point';
  if (others.some((o) => dist(c, o) < LABEL_GAP)) return 'overlaps another label';
  return null;
}

/** Problems with the point labels of a scene (empty when every label is readable and clear of lines and other labels). */
export function labelProblems(scene: GeoScene): string[] {
  const fns = distanceFns(scene);
  const placed: { id: string; c: Pt }[] = segmentLabelCentres(scene).map((c, i) => ({ id: `segment-label-${i}`, c }));
  const problems: string[] = [];
  for (const p of scene.points) {
    if (!p.label) continue;
    const c = centreOf(scene, p);
    const bad = labelFits(scene, fns, c, p, placed.map((x) => x.c));
    if (bad) problems.push(`${p.label}: ${bad}`);
    placed.push({ id: p.id, c });
  }
  return problems;
}

/** Chooses a `labelAngle` for each labelled point so labels never sit on a line or on each other; throws `labels…` if impossible. */
export function placeLabels(scene: GeoScene): GeoScene {
  const points = scene.points.map((p) => ({ ...p }));
  const next: GeoScene = { ...scene, points };
  const fns = distanceFns(next);
  const c0 = centroidOf(points);
  const placed: Pt[] = segmentLabelCentres(next);
  for (const p of points) {
    if (!p.label) continue;
    const away = deg(Math.atan2(p.y - c0.y, p.x - c0.x));
    let done = false;
    for (const offset of [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180]) {
      const angle = away + offset;
      const c = centreOf(next, p, angle);
      if (labelFits(next, fns, c, p, placed) === null) {
        p.labelAngle = angle;
        placed.push(c);
        done = true;
        break;
      }
    }
    if (!done) throw new Error(`labels: no clear spot for ${p.label}`);
  }
  return next;
}

// ---------------------------------------------------------------- polygons

/** Interior angle at vertex i in degrees, 0–360 (reflex vertices exceed 180). */
export function interiorAngle(pts: readonly Pt[], i: number): number {
  const n = pts.length;
  const p = pts[i];
  const u = sub(pts[(i + n - 1) % n], p);
  const v = sub(pts[(i + 1) % n], p);
  const a = deg(Math.acos(Math.max(-1, Math.min(1, dot(u, v) / (len(u) * len(v))))));
  return reflexVertices(pts).includes(i) ? 360 - a : a;
}

export type AngleKind = 'acute' | 'right' | 'obtuse';
/** Kind of the angle between two arms, from the vectors (exact for integer or rotated-exact figures). */
export function kindOfArms(u: Pt, v: Pt): AngleKind {
  const c = dot(u, v) / (len(u) * len(v));
  if (Math.abs(c) <= 1e-9) return 'right';
  return c > 0 ? 'acute' : 'obtuse';
}
export const angleKindAt = (pts: readonly Pt[], i: number): AngleKind | 'reflex' => {
  if (reflexVertices(pts).includes(i)) return 'reflex';
  const n = pts.length;
  return kindOfArms(sub(pts[(i + n - 1) % n], pts[i]), sub(pts[(i + 1) % n], pts[i]));
};

/** Smallest distance from a vertex to a side that does not touch it (a near-touch makes a figure hard to read). */
export function minVertexToSideGap(pts: readonly Pt[]): number {
  const n = pts.length;
  let gap = Infinity;
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      if (j === i || (j + 1) % n === i) continue;
      gap = Math.min(gap, segDist(pts[i], pts[j], pts[(j + 1) % n]));
    }
  }
  return gap;
}
export const minSideLength = (pts: readonly Pt[]): number => Math.min(...pts.map((p, i) => dist(p, pts[(i + 1) % pts.length])));

export interface PolygonOptions {
  /** Stage size and margin the figure is fitted to (composite figures use a smaller size). */
  size?: number;
  margin?: number;
  minSide?: number;
  /** Reject a figure when this returns false for any (angle degrees, isReflex). Default: every angle between 28 and 332 degrees. */
  angleOk?: (degrees: number, reflex: boolean) => boolean;
  rotation?: number;
  /** Wider variation of side lengths and corner sizes (used when many angle constraints must hold). */
  irregular?: boolean;
}

/** A random simple polygon: vertices around a centre with random radii, fitted to the stage. */
export function randomPolygon(r: Rand, n: number, mode: 'convex' | 'concave', options: PolygonOptions = {}): Pt[] {
  const { size = STAGE, margin = 56, minSide = 58, angleOk, rotation, irregular = false } = options;
  const scale = size / STAGE;
  return retry(1500, () => {
    const spin = r() * Math.PI * 2;
    const sx = irregular ? between(r, 0.55, 1.5) : between(r, 0.7, 1.3);
    const jitter = irregular ? 0.42 : 0.3;
    const raw: Pt[] = [];
    if (mode === 'concave' && n === 4) {
      // An arrowhead ("dart"): the last corner is pushed in past the line joining its neighbours.
      const w = between(r, 0.8, 1.1);
      const h2 = between(r, 0.7, 1.0);
      raw.push(
        { x: between(r, -0.15, 0.15), y: -between(r, 1.0, 1.4) },
        { x: w, y: h2 + between(r, -0.2, 0.2) },
        { x: between(r, -0.2, 0.2), y: h2 - between(r, 0.4, 0.65) },
        { x: -w, y: h2 + between(r, -0.2, 0.2) },
      );
    } else
    for (let i = 0; i < n; i += 1) {
      const t = spin + ((i + between(r, -jitter, jitter)) * 2 * Math.PI) / n;
      const rho = mode === 'convex' ? (irregular ? between(r, 0.55, 1.2) : between(r, 0.8, 1.15)) : between(r, 0.3, 1.15);
      raw.push({ x: Math.cos(t) * rho * sx, y: Math.sin(t) * rho });
    }
    const pts = fitToStage(raw, { rotation: rotation ?? r() * 360, size, margin });
    const check = validatePolygon(pts);
    if (!check.ok) return null;
    if (mode === 'convex' ? !check.convex : check.convex) return null;
    const reflex = reflexVertices(pts);
    if (mode === 'concave' && (reflex.length === 0 || reflex.length > 2)) return null;
    if (minSideLength(pts) < minSide * scale) return null;
    if (minVertexToSideGap(pts) < 20 * scale) return null;
    for (let i = 0; i < n; i += 1) {
      const a = interiorAngle(pts, i);
      const isReflex = reflex.includes(i);
      if (angleOk ? !angleOk(a, isReflex) : a < 28 || a > 332) return null;
    }
    return pts;
  }, `${mode} polygon`);
}

export const sideId = segmentKey;

/** Polygon drawn as named sides: points get the labels, segments are `A-B` style ids. */
export function polygonSegments(pts: readonly Pt[], names: readonly string[], opts: { dots?: boolean; labels?: boolean } = {}): GeoScene {
  const { dots = true, labels = true } = opts;
  return {
    points: pts.map((p, i) => ({ id: names[i], x: p.x, y: p.y, label: labels ? names[i] : undefined, dot: dots })),
    segments: pts.map((_, i) => {
      const a = names[i];
      const b = names[(i + 1) % pts.length];
      return { id: sideId(a, b), a, b };
    }),
  };
}

/** Polygon as one closed (or open) outline object, for thumbnails and selectable shapes. */
export function polygonOutline(pts: readonly Pt[], id = 'poly', opts: { open?: boolean; fill?: boolean; names?: readonly string[]; dots?: boolean; labels?: boolean } = {}): GeoScene {
  const names = opts.names ?? pts.map((_, i) => `${id}-${i}`);
  const { dots = false, labels = false } = opts;
  return {
    points: pts.map((p, i) => ({ id: names[i], x: p.x, y: p.y, label: labels ? names[i] : undefined, dot: dots })),
    polygons: [{ id, vertices: [...names], open: opts.open, fill: opts.fill }],
  };
}

/** Moves a figure's points into the cell at (ox, oy). */
export const shiftPts = (pts: readonly Pt[], ox: number, oy: number): Pt[] => pts.map((p) => ({ x: p.x + ox, y: p.y + oy }));

/** Point at fraction t along a→b. */
export const midPointOf = (a: Pt, b: Pt, t = 0.5): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** Distance from p to the nearest side of the polygon. */
export function distToBoundary(p: Pt, pts: readonly Pt[]): number {
  return Math.min(...pts.map((a, i) => segDist(p, a, pts[(i + 1) % pts.length])));
}

/** Every marked point must sit well away from lines it is not on (a dot on a crossing looks like it belongs to both). */
export function dotsClearOfOtherLines(scene: GeoScene, clearance = 16): boolean {
  for (const line of scene.lines ?? []) {
    const a = scene.points.find((p) => p.id === line.a)!;
    const b = scene.points.find((p) => p.id === line.b)!;
    for (const p of scene.points) {
      if (p.id === line.a || p.id === line.b || p.dot === false) continue;
      if (lineDist(p, a, b) < clearance) return false;
    }
  }
  return true;
}
