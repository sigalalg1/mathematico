/**
 * Pattern-completion tasks on a square or triangular grid (G4G-05). The correct answer is always the smallest pattern
 * that contains the given cells and is unchanged by the stated motions (computed by the exact closure of the shared
 * transformation engine); a stated "solution" is only a convenience, the evaluator checks the geometry.
 */
import {
  centerPosition,
  closeTri,
  closeUnder,
  layoutMotions,
  triAll,
  triKey,
  triPatternCenter,
  triTurnSteps,
  vertexCenter,
  type Layout,
  type Motion,
} from '../../../geometry/transform';
import { cellKey, parseCellKey, type GridSpec } from '../../../geometry/grid/cells';
import { encodeCells } from '../../../geometry/grid';
import { toNumber } from '../../../signedNumbers/rational';
import type { Evaluation, Mark } from '../../question';
import type { SymFig } from '../../symFigure';
import { gridLine, makeFig, pointAt, squarePoly, trianglePoly } from './draw';
import { int, pick, type Rand } from './common';

const sameSet = (a: ReadonlySet<string>, b: ReadonlySet<string>): boolean => a.size === b.size && [...a].every((k) => b.has(k));

// ------------------------------------------------------------------ square grid

export interface SquareTask {
  layout: Layout;
  grid: GridSpec;
  motions: Motion[];
  given: Set<string>;
  full: Set<string>;
}

/** Which side of a single mirror line a cell is on: -1, 0 (on the line) or 1. */
function sideOf(layout: Layout, grid: GridSpec, c: number, r: number): -1 | 0 | 1 {
  const value =
    layout === 'v' ? 2 * c + 1 - grid.cols : layout === 'h' ? 2 * r + 1 - grid.rows : layout === 'up' ? grid.rows + grid.cols - 2 * r - 2 * c - 2 : 2 * c - 2 * r - (grid.cols - grid.rows);
  return value < 0 ? -1 : value > 0 ? 1 : 0;
}

export interface SquareOptions {
  layout: Layout;
  cols: number;
  rows: number;
  /** oneSide: only the cells of one side (or one fundamental piece) are given. orbits: cells are missing on BOTH sides. */
  mode: 'oneSide' | 'orbits';
  density?: number;
  minMissing?: number;
  maxMissing?: number;
}

const SINGLE: readonly Layout[] = ['v', 'h', 'up', 'down'];

export function squareCompletion(random: Rand, options: SquareOptions): SquareTask {
  const { layout, cols, rows, mode, density = 0.22, minMissing = 3, maxMissing = 16 } = options;
  const grid = { cols, rows };
  const motions = layoutMotions(layout, grid);
  const single = SINGLE.includes(layout);
  for (let attempt = 0; attempt < 600; attempt += 1) {
    const seed = new Set<string>();
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) if (random() < density) seed.add(cellKey(c, r));
    if (seed.size === 0) continue;
    const full = closeUnder(seed, motions, grid);
    if (!full || full.size < 6 || full.size > cols * rows * 0.6) continue;
    // Orbits of the cells under the motions.
    const orbits: string[][] = [];
    const seen = new Set<string>();
    for (const key of [...full].sort()) {
      if (seen.has(key)) continue;
      const orbit = [...closeUnder(new Set([key]), motions, grid)!].sort();
      orbit.forEach((k) => seen.add(k));
      orbits.push(orbit);
    }
    const given = new Set<string>();
    if (mode === 'oneSide') {
      const sideKeep = random() < 0.5 ? -1 : 1;
      for (const orbit of orbits) {
        const reps = single ? orbit.filter((k) => { const { c, r } = parseCellKey(k); const s = sideOf(layout, grid, c, r); return s === 0 || s === sideKeep; }) : [orbit[0]];
        reps.forEach((k) => given.add(k));
      }
    } else {
      // Keep at least one cell of every orbit, but not always the same side: some orbits keep only one cell, others a few.
      let flip = random() < 0.5;
      for (const orbit of orbits) {
        const keepCount = orbit.length === 1 ? 1 : int(random, 1, Math.max(1, orbit.length - 1));
        let keep: string[];
        if (single && orbit.length === 2) {
          // One cell per side alternately, so the gaps are on both sides.
          keep = [orbit[flip ? 0 : 1]];
          flip = !flip;
        } else {
          keep = [...orbit].sort(() => random() - 0.5).slice(0, keepCount);
        }
        keep.forEach((k) => given.add(k));
      }
    }
    const missing = [...full].filter((k) => !given.has(k));
    if (missing.length < minMissing || missing.length > maxMissing) continue;
    if (mode === 'orbits' && single) {
      const sides = new Set(missing.map((k) => { const { c, r } = parseCellKey(k); return sideOf(layout, grid, c, r); }));
      if (!sides.has(-1) || !sides.has(1)) continue; // missing cells on both sides of the line
    }
    const closed = closeUnder(given, motions, grid);
    if (!closed || !sameSet(closed, full)) continue;
    return { layout, grid, motions, given, full };
  }
  throw new Error(`no ${layout} completion task found`);
}

/** The drawing of a square-grid task: mirror lines and the turn centre. */
export const squareFigure = (task: SquareTask): SymFig => boardFigure(task.grid, task.motions);

/** The drawing of a square board with the given motions: its mirror lines and turn centres. */
export function boardFigure(grid: GridSpec, motions: readonly Motion[]): SymFig {
  const box = { x1: 0, x2: grid.cols, y1: -grid.rows, y2: 0 };
  const lines = motions.flatMap((m, i) => (m.kind === 'reflect' ? [gridLine(`axis-${i}`, m.line, box, 'axis')] : []));
  const centers = motions.flatMap((m, i) => (m.kind === 'rotate' ? [pointAt(`center-${i}`, { x: toNumber(m.center.x), y: toNumber(m.center.y) }, 'center')] : []));
  return makeFig({ polys: [], lines, points: centers, box: [0, -grid.rows, grid.cols, 0], pad: 0.04 });
}

/** The cells of the board that must be filled, as figure polygons. */
export const squarePolys = (keys: Iterable<string>, tone: 'shape' | 'given' | 'cut'): ReturnType<typeof squarePoly>[] => [...keys].map((k) => squarePoly(k, tone));

// ------------------------------------------------------------------ triangular grid

export interface TriTask {
  steps: number[];
  region: Set<string>;
  given: Set<string>;
  full: Set<string>;
  /** Order of the symmetry the task is built on (the pattern may have more). */
  order: number;
}

const RADIUS = 3;
/** Triangles whose three corners are all within `RADIUS` steps of the centre point (a hexagonal board). */
export function triRegion(radius = RADIUS): Set<string> {
  const near = ([a, b]: readonly [number, number]) => Math.max(Math.abs(a), Math.abs(b), Math.abs(a + b)) <= radius;
  return new Set(triAll(-radius - 1, radius, -radius - 1, radius).filter((t) => triCornersNear(t, near)).map(triKey));
}
const triCornersNear = (t: { a: number; b: number; up: boolean }, near: (p: readonly [number, number]) => boolean): boolean =>
  (t.up ? [[t.a, t.b], [t.a + 1, t.b], [t.a, t.b + 1]] : [[t.a + 1, t.b], [t.a, t.b + 1], [t.a + 1, t.b + 1]]).every((p) => near(p as [number, number]));

export function triCompletion(random: Rand, order: 2 | 3 | 6, size: { min: number; max: number } = { min: 6, max: 30 }): TriTask {
  const steps = order === 6 ? [1, 2, 3, 4, 5] : order === 3 ? [2, 4] : [3];
  const region = triRegion();
  const center = vertexCenter([0, 0]);
  const all = [...region];
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const seed = new Set<string>();
    const count = int(random, 1, 3);
    for (let i = 0; i < count; i += 1) seed.add(pick(random, all));
    const full = closeTri(seed, center, steps, region);
    if (!full || full.size < size.min || full.size > size.max) continue;
    // One or two cells per orbit are given (the first of each orbit in a random order).
    const orbits: string[][] = [];
    const seen = new Set<string>();
    for (const key of [...full].sort()) {
      if (seen.has(key)) continue;
      const orbit = [...closeTri(new Set([key]), center, steps, region)!];
      orbit.forEach((k) => seen.add(k));
      orbits.push(orbit);
    }
    const given = new Set<string>();
    for (const orbit of orbits) given.add(orbit.sort(() => random() - 0.5)[0]);
    const closed = closeTri(given, center, steps, region);
    if (!closed || !sameSet(closed, full) || given.size === full.size) continue;
    return { steps, region, given, full, order };
  }
  throw new Error('no triangular completion task found');
}

export function triFigure(task: Pick<TriTask, 'region'>): SymFig {
  const centre = centerPosition(vertexCenter([0, 0]));
  return makeFig({ polys: [...task.region].map((k) => trianglePoly(k, 'shape')), points: [pointAt('center', centre, 'center')] });
}

/** The (single) order the centre-based symmetry of a triangular pattern has, from the engine. */
export const triPatternOrder = (cells: ReadonlySet<string>): number => 1 + triTurnSteps(cells, triPatternCenter(cells)).length;

// ------------------------------------------------------------------ grading

export const encodeKeys = (keys: Iterable<string>, lattice: 'square' | 'tri'): string => (lattice === 'square' ? encodeCells(keys) : [...keys].sort().join(';'));

export function decodeKeys(value: string, lattice: 'square' | 'tri'): Set<string> | null {
  if (value === '') return new Set();
  const parts = value.split(';');
  const pattern = lattice === 'square' ? /^\d{1,2},\d{1,2}$/ : /^-?\d{1,2},-?\d{1,2},[ud]$/;
  if (parts.some((p) => !pattern.test(p))) return null;
  return new Set(parts);
}

export interface CompletionKeys {
  ok: string;
  missing: string;
  extra: string;
  both: string;
  invalid: string;
}

/** Grades a completed pattern: it must be exactly `full` (the smallest closed pattern containing the given cells). */
export function completionEvaluator(lattice: 'square' | 'tri', full: ReadonlySet<string>, given: ReadonlySet<string>, keys: CompletionKeys, region?: ReadonlySet<string>) {
  return (value: string): Evaluation => {
    const cells = decodeKeys(value, lattice);
    if (!cells || (region && [...cells].some((k) => !region.has(k)))) return { correct: false, messageKey: keys.invalid };
    const missing = [...full].filter((k) => !cells.has(k));
    // Cells that were given cannot be removed: a value without them is treated as having them.
    const extra = [...cells].filter((k) => !full.has(k));
    const lost = [...given].filter((k) => !cells.has(k));
    if (missing.length === 0 && extra.length === 0 && lost.length === 0) return { correct: true, messageKey: keys.ok, messageParams: { n: full.size - given.size } };
    const marks: Record<string, Mark> = {};
    for (const k of extra) marks[k] = 'wrong';
    for (const k of missing) marks[k] = 'missing';
    const params = { missing: missing.length, extra: extra.length };
    return { correct: false, messageKey: missing.length > 0 && extra.length > 0 ? keys.both : missing.length > 0 ? keys.missing : keys.extra, messageParams: params, marks };
  };
}
