/**
 * Exact reflections and turns of square-grid patterns (G4G-05), built on the shared Grade 7 motion
 * model (`applyMotion`: reflections in horizontal, vertical and diagonal grid lines, quarter turns
 * about a rational centre). A cell is moved by moving its centre, in exact rational arithmetic, so
 * a pattern is symmetric exactly when the moved cells are exactly the same cells. Nothing is
 * compared by pixels or floating point.
 *
 * Cells use the grid engine's `{c, r}` keys ("c,r", row 0 at the top). The motion model works with
 * y pointing up, so the centre of cell (c, r) is the point (c + 1/2, -(r + 1/2)); mirror lines and
 * turn centres are stated in those coordinates, and the same coordinates are used to draw them.
 */
import { applyMotion, type MirrorLine, type Motion, type Turns } from '../../signedNumbers/transform/motionModel';
import { add, rat, type Rational } from '../../signedNumbers/rational';
import { pt, type Pt } from '../../signedNumbers/plane/planeModel';
import { cellKey, inBounds, parseCellKey, type CellSet, type GridSpec } from '../grid/cells';
import { symmetryClass, type SymmetryClass } from './polygonSymmetry';

/** The centre of a cell as a point of the motion model (y up). */
export const cellCenter = (c: number, r: number): Pt => pt(rat(2 * c + 1, 2), rat(-(2 * r + 1), 2));

/** The cell whose centre is `p`, or `null` when `p` is not the centre of a cell. */
export function cellAt(p: Pt): { c: number; r: number } | null {
  if (p.x.d !== 2 || p.y.d !== 2) return null;
  return { c: (p.x.n - 1) / 2, r: (-p.y.n - 1) / 2 };
}

/** The cells a motion sends the pattern to, or `null` when some cell does not land on a cell (the motion is not a symmetry of the grid). */
export function mapCells(cells: CellSet, motion: Motion): Set<string> | null {
  const out = new Set<string>();
  for (const key of cells) {
    const { c, r } = parseCellKey(key);
    const image = cellAt(applyMotion(motion, cellCenter(c, r)));
    if (!image) return null;
    out.add(cellKey(image.c, image.r));
  }
  return out;
}

const sameSet = (a: CellSet, b: CellSet): boolean => a.size === b.size && [...a].every((k) => b.has(k));

/** Does the motion carry the pattern exactly onto itself? */
export function preserves(cells: CellSet, motion: Motion): boolean {
  const image = mapCells(cells, motion);
  return image !== null && sameSet(image, cells);
}

/** `{kind:'v', c}`: the mirror line x = c; the same for the other kinds (see the motion model). Helpers keep call sites short. */
export const mirror = (line: MirrorLine): Motion => ({ kind: 'reflect', line });
export const turn = (center: Pt, turns: Turns): Motion => ({ kind: 'rotate', center, turns });

/** The centre of a pattern: the mean of its cell centres, exact. Only this point can be the centre of a turn symmetry. */
export function patternCenter(cells: CellSet): Pt {
  let sx: Rational = rat(0);
  let sy: Rational = rat(0);
  for (const key of cells) {
    const { c, r } = parseCellKey(key);
    const p = cellCenter(c, r);
    sx = add(sx, p.x);
    sy = add(sy, p.y);
  }
  return pt(rat(sx.n, sx.d * cells.size), rat(sy.n, sy.d * cells.size));
}

/** Every mirror line (horizontal, vertical or a diagonal of the grid) that is a symmetry of the pattern, by trying every candidate line. */
export function patternAxes(cells: CellSet): MirrorLine[] {
  if (cells.size === 0) return [];
  const pts = [...cells].map(parseCellKey).map(({ c, r }) => cellCenter(c, r));
  const xs = pts.map((p) => p.x.n / p.x.d);
  const ys = pts.map((p) => p.y.n / p.y.d);
  const found: MirrorLine[] = [];
  const consider = (line: MirrorLine) => {
    if (preserves(cells, mirror(line))) found.push(line);
  };
  // Halves of whole numbers for straight lines; whole numbers for diagonals (a half-step diagonal never lands a centre on a centre).
  for (let x2 = Math.round(Math.min(...xs) * 2); x2 <= Math.round(Math.max(...xs) * 2); x2 += 1) consider({ kind: 'v', c: rat(x2, 2) });
  for (let y2 = Math.round(Math.min(...ys) * 2); y2 <= Math.round(Math.max(...ys) * 2); y2 += 1) consider({ kind: 'h', c: rat(y2, 2) });
  const ups = pts.map((p) => (p.y.n / p.y.d) - p.x.n / p.x.d);
  const downs = pts.map((p) => (p.y.n / p.y.d) + p.x.n / p.x.d);
  for (let k = Math.round(Math.min(...ups)); k <= Math.round(Math.max(...ups)); k += 1) consider({ kind: 'up', c: rat(k) });
  for (let k = Math.round(Math.min(...downs)); k <= Math.round(Math.max(...downs)); k += 1) consider({ kind: 'down', c: rat(k) });
  return found;
}

/** The quarter turns (1, 2, 3 counterclockwise) about `center` that carry the pattern onto itself (the full turn is not listed). */
export function patternTurns(cells: CellSet, center: Pt = patternCenter(cells)): Turns[] {
  if (cells.size === 0) return [];
  return ([1, 2, 3] as const).filter((turns) => preserves(cells, turn(center, turns)));
}

export interface CellSymmetry {
  axes: MirrorLine[];
  turns: Turns[];
  axisCount: number;
  /** 1, 2 or 4: the full turn counted once. */
  order: number;
  symmetryClass: SymmetryClass;
}

export function analyzeCells(cells: CellSet): CellSymmetry {
  const axes = patternAxes(cells);
  const turns = patternTurns(cells);
  return { axes, turns, axisCount: axes.length, order: 1 + turns.length, symmetryClass: symmetryClass(axes.length, 1 + turns.length) };
}

/**
 * The smallest pattern that contains `cells` and is unchanged by every motion: add the images, and the
 * images of the images, until nothing new appears. `null` when an image falls outside the grid or off
 * the cells (then the pattern cannot be completed with these motions).
 */
export function closeUnder(cells: CellSet, motions: readonly Motion[], grid?: GridSpec): Set<string> | null {
  const all = new Set(cells);
  let frontier = [...cells];
  for (let round = 0; round < 12 && frontier.length > 0; round += 1) {
    const next: string[] = [];
    for (const motion of motions) {
      const image = mapCells(new Set(frontier), motion);
      if (!image) return null;
      for (const key of image) {
        if (grid) {
          const { c, r } = parseCellKey(key);
          if (!inBounds(grid, c, r)) return null;
        }
        if (!all.has(key)) {
          all.add(key);
          next.push(key);
        }
      }
    }
    frontier = next;
  }
  return all;
}

/** Is the pattern unchanged by every motion? (Closed under the motions.) */
export const isClosed = (cells: CellSet, motions: readonly Motion[]): boolean => motions.every((m) => preserves(cells, m));

/** The motions of a symmetry layout, by name, for a grid of `cols` x `rows` cells (their lines and centre pass through the middle of the grid). */
export type Layout = 'v' | 'h' | 'vh' | 'up' | 'down' | 'diagonals' | 'turn2' | 'turn4';

export function layoutMotions(layout: Layout, grid: GridSpec, offset = 0): Motion[] {
  const cx = rat(grid.cols, 2);
  const cy = rat(-grid.rows, 2);
  const centre = pt(add(cx, rat(offset, 2)), cy);
  const vertical = mirror({ kind: 'v', c: add(cx, rat(offset, 2)) });
  const horizontal = mirror({ kind: 'h', c: cy });
  const up = mirror({ kind: 'up', c: rat(-(grid.rows + grid.cols) / 2) });
  const down = mirror({ kind: 'down', c: rat((grid.cols - grid.rows) / 2) });
  switch (layout) {
    case 'v':
      return [vertical];
    case 'h':
      return [horizontal];
    case 'vh':
      return [vertical, horizontal];
    case 'up':
      return [up];
    case 'down':
      return [down];
    case 'diagonals':
      return [up, down];
    case 'turn2':
      return [turn(centre, 2)];
    case 'turn4':
      return [turn(centre, 1)];
  }
}
