/**
 * Shapes for the congruence and transformation questions: random shapes with no
 * symmetry (so every corner has one unambiguous image), shapes with known
 * symmetry for the symmetry questions, and unit-square shapes (polyominoes)
 * that are cut into two pieces for the "congruent pieces" questions. Integer
 * coordinates only; every check is exact.
 */
import { rat } from '../rational';
import { pt, type Pt } from '../plane/planeModel';
import { applyMotion, isSimplePolygon, symmetryAxes, turnSymmetries } from './motionModel';

export type Random = () => number;
const ri = (random: Random, min: number, max: number): number => min + Math.floor(random() * (max - min + 1));
const pickOne = <T>(random: Random, items: readonly T[]): T => items[Math.floor(random() * items.length)];

export const polyOf = (coords: readonly (readonly [number, number])[]): Pt[] => coords.map(([x, y]) => pt(x, y));

/** No axis of symmetry and no turn symmetry: each corner has exactly one image under a given motion. */
export const isAsymmetric = (poly: Pt[]): boolean => symmetryAxes(poly).length === 0 && turnSymmetries(poly).length === 0;

const bounds = (poly: Pt[]) => {
  const xs = poly.map((p) => p.x.n / p.x.d);
  const ys = poly.map((p) => p.y.n / p.y.d);
  return { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
};

/** No three consecutive corners on one line (every corner is a real corner). */
function hasStraightCorner(poly: Pt[]): boolean {
  const n = poly.length;
  return poly.some((b, i) => {
    const a = poly[(i + n - 1) % n];
    const c = poly[(i + 1) % n];
    const cross = (b.x.n / b.x.d - a.x.n / a.x.d) * (c.y.n / c.y.d - a.y.n / a.y.d) - (b.y.n / b.y.d - a.y.n / a.y.d) * (c.x.n / c.x.d - a.x.n / a.x.d);
    return Math.abs(cross) < 1e-9;
  });
}

/** An L-shaped hexagon with different arm lengths: no symmetry. */
function lShape(random: Random): Pt[] {
  const w = ri(random, 3, 5);
  const h = ri(random, 2, 4);
  const t = 1;
  const tw = ri(random, 1, 2);
  const arms: [number, number][] = [[0, 0], [w, 0], [w, t], [tw, t], [tw, h], [0, h]];
  return polyOf(arms);
}

/**
 * A random polygon with no symmetry (a triangle, a quadrilateral or an L), at the origin corner of a
 * box about 5 wide. Rejected until it is simple, has only real corners and is asymmetric.
 */
export function asymmetricShape(random: Random, kinds: ('triangle' | 'quad' | 'L' | 'rightTriangle')[] = ['triangle', 'quad', 'L', 'rightTriangle'], maxSpan = 4): Pt[] {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const kind = pickOne(random, kinds);
    let poly: Pt[];
    if (kind === 'L') poly = lShape(random);
    else if (kind === 'rightTriangle') poly = polyOf([[0, 0], [ri(random, 2, 4), 0], [0, ri(random, 2, 4)]]);
    else {
      const count = kind === 'triangle' ? 3 : 4;
      poly = Array.from({ length: count }, () => pt(ri(random, 0, 4), ri(random, 0, 4)));
    }
    if (!isSimplePolygon(poly) || hasStraightCorner(poly) || !isAsymmetric(poly)) continue;
    const b = bounds(poly);
    if (b.x2 - b.x1 < 2 || b.y2 - b.y1 < 2 || b.x2 - b.x1 > maxSpan || b.y2 - b.y1 > maxSpan) continue;
    return poly;
  }
  throw new Error('no asymmetric shape found');
}

/** A shape with its bounding box moved so it sits in [-limit, limit] at a random place; `null` when it cannot fit. */
export function placeAnywhere(random: Random, poly: Pt[], limit: number): Pt[] {
  const b = bounds(poly);
  const lowX = Math.ceil(-limit - b.x1);
  const highX = Math.floor(limit - b.x2);
  const lowY = Math.ceil(-limit - b.y1);
  const highY = Math.floor(limit - b.y2);
  if (lowX > highX || lowY > highY) throw new Error('shape too large');
  const dx = ri(random, lowX, highX);
  const dy = ri(random, lowY, highY);
  return poly.map((p) => pt(rat(p.x.n / p.x.d + dx), rat(p.y.n / p.y.d + dy)));
}

/** The same shape turned by a random number of quarter turns about the origin and maybe flipped: still asymmetric. */
export function orientedRandomly(random: Random, poly: Pt[]): Pt[] {
  const turns = ri(random, 0, 3);
  let out = poly;
  if (turns > 0) out = out.map((p) => applyMotion({ kind: 'rotate', center: pt(0, 0), turns: turns as 1 | 2 | 3 }, p));
  if (random() < 0.5) out = out.map((p) => applyMotion({ kind: 'reflect', line: { kind: 'v', c: rat(0) } }, p));
  return out;
}

export interface SymmetricShape {
  name: 'rectangle' | 'square' | 'isosceles' | 'rhombus' | 'kite' | 'parallelogram' | 'trapezoid' | 'scalene' | 'house' | 'rightIsosceles';
  poly: Pt[];
  /** The number of axes of symmetry (known by construction; the model recomputes it independently). */
  axes: number;
  /** The number of turns that map it to itself, 360 degrees excluded (known by construction). */
  turns: number;
}

/** A shape with known symmetry, at a random size, turned by a random number of quarter turns. */
export function symmetricShape(random: Random, name?: SymmetricShape['name']): SymmetricShape {
  // Some sizes accidentally have more symmetry than the name promises (a skew parallelogram that is a rhombus): try again.
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const shape = buildSymmetric(random, name);
    if (symmetryAxes(shape.poly).length === shape.axes && turnSymmetries(shape.poly).length === shape.turns) return shape;
  }
  throw new Error('no symmetric shape found');
}

function buildSymmetric(random: Random, name?: SymmetricShape['name']): SymmetricShape {
  const kind = name ?? pickOne(random, ['rectangle', 'square', 'isosceles', 'rhombus', 'kite', 'parallelogram', 'trapezoid', 'scalene', 'house', 'rightIsosceles'] as const);
  const a = ri(random, 1, 3);
  const b = ri(random, 1, 3);
  let poly: Pt[];
  let axes = 0;
  let turns = 0;
  switch (kind) {
    case 'rectangle': {
      const w = 2 * a;
      const h = w === 2 * b ? 2 * b + 2 : 2 * b;
      poly = polyOf([[0, 0], [w, 0], [w, h], [0, h]]);
      axes = 2;
      turns = 1;
      break;
    }
    case 'square':
      poly = polyOf([[0, 0], [2 * a, 0], [2 * a, 2 * a], [0, 2 * a]]);
      axes = 4;
      turns = 3;
      break;
    case 'isosceles':
      poly = polyOf([[0, 0], [2 * a, 0], [a, b + 1]]);
      axes = 1;
      break;
    case 'rhombus':
      poly = polyOf([[a + b, 0], [2 * (a + b), a], [a + b, 2 * a], [0, a]]);
      // Diagonals 2(a + b) and 2a: a square when b = 0, so b >= 1 keeps them different.
      axes = 2;
      turns = 1;
      break;
    case 'kite':
      poly = polyOf([[a + 1, 0], [2 * (a + 1), a + 1], [a + 1, 2 * (a + 1) + b], [0, a + 1]]);
      axes = 1;
      break;
    case 'parallelogram':
      poly = polyOf([[0, 0], [a + 2, 0], [a + 2 + b, a + 1], [b, a + 1]]);
      axes = 0;
      turns = 1;
      break;
    case 'trapezoid':
      poly = polyOf([[0, 0], [2 * a + 2 + b, 0], [a + 1 + b, a + 1], [a + 1, a + 1]]);
      axes = 1;
      break;
    case 'scalene':
      poly = polyOf([[0, 0], [a + 3, 0], [b, a + 2]]);
      axes = 0;
      break;
    case 'house':
      poly = polyOf([[0, 0], [2 * a, 0], [2 * a, a + b], [a, 2 * a + b], [0, a + b]]);
      axes = 1;
      break;
    case 'rightIsosceles':
      poly = polyOf([[0, 0], [a + 1, 0], [0, a + 1]]);
      axes = 1;
      break;
  }
  const quarter = ri(random, 0, 3);
  if (quarter > 0) poly = poly.map((p) => applyMotion({ kind: 'rotate', center: pt(0, 0), turns: quarter as 1 | 2 | 3 }, p));
  return { name: kind, poly, axes, turns };
}

// --- unit-square shapes (polyominoes) -----------------------------------------------------------------------------------------

export type Cell = [number, number];

const cellKey = ([x, y]: Cell): string => `${x},${y}`;

/** The eight ways a square grid can be turned or flipped, applied to a cell's coordinates. */
const DIHEDRAL: ((c: Cell) => Cell)[] = [
  ([x, y]) => [x, y],
  ([x, y]) => [-y, x],
  ([x, y]) => [-x, -y],
  ([x, y]) => [y, -x],
  ([x, y]) => [-x, y],
  ([x, y]) => [x, -y],
  ([x, y]) => [y, x],
  ([x, y]) => [-y, -x],
];

/** A cell set moved so its smallest x and y are 0, as a sorted key: the same shape wherever it lies. */
export function normalKey(cells: Cell[]): string {
  const minX = Math.min(...cells.map((c) => c[0]));
  const minY = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([x, y]): Cell => [x - minX, y - minY])
    .map(cellKey)
    .sort()
    .join(';');
}

/** Two sets of unit squares are congruent when some turn or flip, then a slide, makes them the same set. */
export function cellsCongruent(a: Cell[], b: Cell[]): boolean {
  if (a.length !== b.length) return false;
  const target = normalKey(b);
  return DIHEDRAL.some((map) => normalKey(a.map(map)) === target);
}

export function cellsConnected(cells: Cell[]): boolean {
  if (cells.length === 0) return false;
  const keys = new Set(cells.map(cellKey));
  const seen = new Set<string>([cellKey(cells[0])]);
  const queue: Cell[] = [cells[0]];
  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    for (const next of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as Cell[]) {
      const k = cellKey(next);
      if (keys.has(k) && !seen.has(k)) {
        seen.add(k);
        queue.push(next);
      }
    }
  }
  return seen.size === cells.length;
}

/** A random connected set of n unit squares inside a w by h box. */
export function randomCells(random: Random, n: number, w: number, h: number): Cell[] {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const cells: Cell[] = [[ri(random, 0, w - 1), ri(random, 0, h - 1)]];
    while (cells.length < n) {
      const [x, y] = pickOne(random, cells);
      const [dx, dy] = pickOne(random, [[1, 0], [-1, 0], [0, 1], [0, -1]] as const);
      const next: Cell = [x + dx, y + dy];
      if (next[0] < 0 || next[1] < 0 || next[0] >= w || next[1] >= h) continue;
      if (!cells.some((c) => cellKey(c) === cellKey(next))) cells.push(next);
    }
    return cells;
  }
  throw new Error('no cells');
}

export interface Split {
  a: Cell[];
  b: Cell[];
  congruent: boolean;
}

/** Every way to cut a shape of an even number of squares into two connected halves of equal size. */
export function halvings(cells: Cell[]): Split[] {
  const n = cells.length;
  if (n % 2 !== 0) return [];
  const out: Split[] = [];
  for (let mask = 0; mask < 1 << n; mask += 1) {
    if (!(mask & 1)) continue; // the first cell always belongs to piece a: each cut is counted once
    let count = 0;
    for (let i = 0; i < n; i += 1) if (mask & (1 << i)) count += 1;
    if (count !== n / 2) continue;
    const a = cells.filter((_, i) => mask & (1 << i));
    const b = cells.filter((_, i) => !(mask & (1 << i)));
    if (cellsConnected(a) && cellsConnected(b)) out.push({ a, b, congruent: cellsCongruent(a, b) });
  }
  return out;
}

/** The unit square of a cell as four corners, shifted by an offset. */
export const squareAt = ([x, y]: Cell, dx = 0, dy = 0): Pt[] => [pt(x + dx, y + dy), pt(x + dx + 1, y + dy), pt(x + dx + 1, y + dy + 1), pt(x + dx, y + dy + 1)];
