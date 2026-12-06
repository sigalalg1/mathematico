/**
 * Grid construction tasks. A student taps points on an 8×8 point grid; the
 * shape closes automatically. Every answer is judged from its coordinates with
 * validatePolygon plus the task's own properties — never against a template.
 */
import {
  areDistinctParallel,
  areParallel,
  arePerpendicular,
  centroidOf,
  reflexVertices,
  cross,
  dist,
  sub,
  validatePolygon,
  type Pt,
} from '../../math';
import type { GeoScene } from '../../scene';
import { ri, type Rand } from './shapes';
import { classifyQuad } from './shapes';

export const GRID = { cols: 7, rows: 7, spacing: 40, originX: 20, originY: 20 } as const;

export const gridScene = (extra: Partial<GeoScene> = {}): GeoScene => ({ points: [], grid: { ...GRID }, ...extra });
export const gridToStage = (g: Pt): Pt => ({ x: GRID.originX + g.x * GRID.spacing, y: GRID.originY + g.y * GRID.spacing });

/** Parses "x,y;x,y;…" and rejects anything that is not whole grid points on the grid. */
export function parseGridAnswer(value: string): Pt[] | null {
  if (value === '') return [];
  const points: Pt[] = [];
  for (const pair of value.split(';')) {
    const parts = pair.split(',');
    if (parts.length !== 2) return null;
    const [x, y] = parts.map(Number);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x > GRID.cols || y > GRID.rows) return null;
    points.push({ x, y });
  }
  return points;
}

export interface Problem {
  key: string;
  params?: Record<string, number | string>;
}

/** 1-based number of the first corner that is not a real turn (straight through, or a hairpin). */
function flatCorner(pts: readonly Pt[]): number | null {
  const n = pts.length;
  for (let i = 0; i < n; i += 1) {
    const turn = cross(sub(pts[i], pts[(i + n - 1) % n]), sub(pts[(i + 1) % n], pts[i]));
    if (turn === 0) return i + 1;
  }
  return null;
}

/** Why these points are not a polygon, as a feedback key; null when they are one. */
export function shapeProblem(pts: readonly Pt[]): Problem | null {
  const check = validatePolygon(pts);
  if (check.ok) return null;
  switch (check.problem) {
    case 'tooFewVertices':
      return { key: 'geometry4.polygons.fb.grid.tooFew' };
    case 'zeroLengthSide':
    case 'duplicateVertex':
      return { key: 'geometry4.polygons.fb.grid.zero' };
    case 'redundantCollinearVertex':
      return { key: 'geometry4.polygons.fb.grid.collinear', params: { k: flatCorner(pts) ?? 1 } };
    case 'selfIntersection':
      return { key: 'geometry4.polygons.fb.grid.cross' };
    default:
      return { key: 'geometry4.polygons.fb.grid.overlap' };
  }
}

// ------------------------------------------------------------------ properties

export type Cond = 'parallel' | 'twoParallel' | 'right' | 'noRight' | 'dent' | 'notRectangle';

const sideOf = (pts: readonly Pt[], i: number): [Pt, Pt] => [pts[i % pts.length], pts[(i + 1) % pts.length]];

export function hasRightAngle(pts: readonly Pt[]): boolean {
  return pts.some((_, i) => arePerpendicular(...sideOf(pts, i + pts.length - 1), ...sideOf(pts, i)));
}
export function hasParallelPair(pts: readonly Pt[]): boolean {
  for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) if (areDistinctParallel(...sideOf(pts, i), ...sideOf(pts, j))) return true;
  return false;
}
export function hasTwoParallelPairs(pts: readonly Pt[]): boolean {
  return pts.length === 4 && areParallel(...sideOf(pts, 0), ...sideOf(pts, 2)) && areParallel(...sideOf(pts, 1), ...sideOf(pts, 3));
}

export const COND_TEST: Record<Cond, (pts: readonly Pt[]) => boolean> = {
  parallel: hasParallelPair,
  twoParallel: hasTwoParallelPairs,
  right: hasRightAngle,
  noRight: (pts) => !hasRightAngle(pts),
  dent: (pts) => reflexVertices(pts).length > 0,
  notRectangle: (pts) => {
    const kind = classifyQuad(pts);
    return kind !== 'rectangle' && kind !== 'square';
  },
};

export interface ConstructSpec {
  id: string;
  n: number;
  conds: Cond[];
  /** A valid answer, used when random search is unlucky and by the tests. */
  example: Pt[];
}

const P = (...c: number[]): Pt[] => Array.from({ length: c.length / 2 }, (_, i) => ({ x: c[2 * i], y: c[2 * i + 1] }));

export const CONSTRUCT_SPECS: ConstructSpec[] = [
  { id: 'parQuad', n: 4, conds: ['parallel'], example: P(0, 0, 4, 0, 3, 2, 1, 2) },
  { id: 'parNoRight', n: 4, conds: ['parallel', 'noRight'], example: P(0, 0, 4, 0, 3, 2, 1, 2) },
  { id: 'twoParQuad', n: 4, conds: ['twoParallel', 'noRight'], example: P(0, 0, 3, 0, 4, 2, 1, 2) },
  { id: 'rightQuadNotRect', n: 4, conds: ['right', 'notRectangle'], example: P(0, 0, 4, 0, 4, 2, 1, 2) },
  { id: 'rightPent', n: 5, conds: ['right'], example: P(0, 0, 3, 0, 3, 2, 1, 3, 0, 2) },
  { id: 'rightHex', n: 6, conds: ['right'], example: P(0, 0, 3, 0, 3, 1, 2, 3, 1, 3, 0, 2) },
  { id: 'dentQuad', n: 4, conds: ['dent'], example: P(0, 0, 4, 0, 1, 1, 0, 4) },
  { id: 'dentPent', n: 5, conds: ['dent'], example: P(0, 0, 4, 0, 4, 3, 2, 1, 0, 3) },
  { id: 'dentHex', n: 6, conds: ['dent'], example: P(0, 0, 2, 1, 4, 0, 4, 4, 2, 3, 0, 4) },
  { id: 'rightDentPent', n: 5, conds: ['right', 'dent'], example: P(0, 0, 4, 0, 4, 4, 2, 2, 0, 4) },
];

/** The first unmet condition for these (already valid, n-sided) points, or null when all hold. */
export function unmetCondition(pts: readonly Pt[], conds: readonly Cond[]): Cond | null {
  return conds.find((c) => !COND_TEST[c](pts)) ?? null;
}

// ------------------------------------------------------------------ sampling

/** A random valid polygon on the grid, found by sorting random points around their centre; null if unlucky. */
export function sampleGridPolygon(random: Rand, n: number, accept: (pts: Pt[]) => boolean = () => true, tries = 4000): Pt[] | null {
  for (let t = 0; t < tries; t += 1) {
    const w = ri(random, 2, GRID.cols);
    const h = ri(random, 2, GRID.rows);
    const ox = ri(random, 0, GRID.cols - w);
    const oy = ri(random, 0, GRID.rows - h);
    const seen = new Set<string>();
    const pts: Pt[] = [];
    let guard = 0;
    while (pts.length < n && guard < 60) {
      guard += 1;
      const p = { x: ox + ri(random, 0, w), y: oy + ri(random, 0, h) };
      const key = `${p.x},${p.y}`;
      if (seen.has(key)) continue;
      seen.add(key);
      pts.push(p);
    }
    if (pts.length < n) continue;
    const c = centroidOf(pts);
    pts.sort((a, b) => Math.atan2(a.y - c.y, a.x - c.x) - Math.atan2(b.y - c.y, b.x - c.x));
    const check = validatePolygon(pts);
    if (!check.ok || check.area2 < 8 || !accept(pts)) continue;
    // Keep every side at least one grid step long and every vertex a real corner (validatePolygon already ensures this).
    if (pts.some((p, i) => dist(p, pts[(i + 1) % n]) < 1)) continue;
    return pts;
  }
  return null;
}

/** Rotates/flips a grid polygon by a symmetry of the square grid, then shifts it so it stays on the grid. */
export function symmetric(random: Rand, pts: readonly Pt[]): Pt[] {
  const flip = random() < 0.5;
  const turns = ri(random, 0, 3);
  let out = pts.map((p) => ({ ...p }));
  if (flip) out = out.map((p) => ({ x: -p.x, y: p.y }));
  for (let i = 0; i < turns; i += 1) out = out.map((p) => ({ x: -p.y, y: p.x }));
  const minX = Math.min(...out.map((p) => p.x));
  const minY = Math.min(...out.map((p) => p.y));
  const maxX = Math.max(...out.map((p) => p.x)) - minX;
  const maxY = Math.max(...out.map((p) => p.y)) - minY;
  const dx = ri(random, 0, Math.max(0, GRID.cols - maxX)) - minX;
  const dy = ri(random, 0, Math.max(0, GRID.rows - maxY)) - minY;
  return out.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}
