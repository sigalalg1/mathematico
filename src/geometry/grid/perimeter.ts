/**
 * Perimeter on the shared grid (G4G-04, pure maths, no React, no wording): the length around a
 * region measured from its exposed unit edges (never from its bounding box), the outer boundary
 * apart from the boundary of a hole, edge keys for tracing, shape rules with reasons, exact
 * enumeration of connected cell shapes and of integer rectangles.
 *
 * Grade 4 uses small whole numbers; the same functions apply to any grade that works on cells.
 */
import { cellKey, parseCellKey, type CellSet } from './cells';
import { boundaryLength, boundingBox, connectedComponents, exposedEdges, holesOf, type ExposedEdge } from './regions';

// ------------------------------------------------------------------ outer boundary and holes

const withHoles = (cells: CellSet): CellSet => {
  const holes = holesOf(cells);
  return holes.size === 0 ? cells : new Set([...cells, ...holes]);
};

/** Length of the outer boundary only: the walk around the shape as if every hole were filled. */
export const outerBoundaryLength = (cells: CellSet): number => boundaryLength(withHoles(cells));

/** Length of the boundaries of the holes (empty cells fully enclosed by the shape). */
export const holeBoundaryLength = (cells: CellSet): number => boundaryLength(cells) - outerBoundaryLength(cells);

export type BoundaryScope = 'all' | 'outer' | 'holes';

// ------------------------------------------------------------------ edge keys (for tracing)

/**
 * A unit edge on the grid lines: `h:x,y` runs from vertex (x, y) to (x + 1, y); `v:x,y` runs from (x, y)
 * to (x, y + 1). An edge shared by two cells has one key, whichever cell is asked.
 */
export const edgeKeyOf = (edge: ExposedEdge): string => {
  switch (edge.side) {
    case 'N':
      return `h:${edge.c},${edge.r}`;
    case 'S':
      return `h:${edge.c},${edge.r + 1}`;
    case 'W':
      return `v:${edge.c},${edge.r}`;
    default:
      return `v:${edge.c + 1},${edge.r}`;
  }
};

export function parseEdgeKey(key: string): { horizontal: boolean; x: number; y: number } | null {
  const m = /^([hv]):(\d+),(\d+)$/.exec(key);
  return m ? { horizontal: m[1] === 'h', x: Number(m[2]), y: Number(m[3]) } : null;
}

/** Keys of the unit edges that lie on the boundary of the region (all of it, the outer walk only, or the holes only). */
export function boundaryEdgeKeys(cells: CellSet, scope: BoundaryScope = 'all'): Set<string> {
  const all = new Set(exposedEdges(cells).map(edgeKeyOf));
  if (scope === 'all') return all;
  const outer = new Set(exposedEdges(withHoles(cells)).map(edgeKeyOf));
  if (scope === 'outer') return outer;
  return new Set([...all].filter((key) => !outer.has(key)));
}

/** Every edge on a side of some cell of the region (boundary and shared edges), the edges a student may tap. */
export function incidentEdgeKeys(cells: CellSet): Set<string> {
  const out = new Set<string>();
  for (const key of cells) {
    const { c, r } = parseCellKey(key);
    out.add(`h:${c},${r}`).add(`h:${c},${r + 1}`).add(`v:${c},${r}`).add(`v:${c + 1},${r}`);
  }
  return out;
}

// ------------------------------------------------------------------ encoding

/** Cells as "c,r;c,r" in reading order (the answer of a "build a shape" question). */
export function encodeCells(cells: Iterable<string>): string {
  return [...cells]
    .map(parseCellKey)
    .sort((a, b) => a.r - b.r || a.c - b.c)
    .map((cell) => cellKey(cell.c, cell.r))
    .join(';');
}

/** Decodes "c,r;c,r"; any malformed text gives `null`. */
export function decodeCells(text: string): Set<string> | null {
  if (text === '') return new Set();
  const out = new Set<string>();
  for (const part of text.split(';')) {
    if (!/^\d{1,2},\d{1,2}$/.test(part)) return null;
    out.add(part);
  }
  return out;
}

// ------------------------------------------------------------------ facts and rules about a shape

export interface ShapeFacts {
  area: number;
  /** Every exposed unit edge, holes included. */
  perimeter: number;
  outerPerimeter: number;
  holePerimeter: number;
  components: number;
  holeCells: number;
  /** The wrong shortcut: the perimeter of the bounding box. */
  boundingBoxPerimeter: number;
}

export function shapeFacts(cells: CellSet): ShapeFacts {
  const box = boundingBox(cells);
  const outer = outerBoundaryLength(cells);
  return {
    area: cells.size,
    perimeter: boundaryLength(cells),
    outerPerimeter: outer,
    holePerimeter: boundaryLength(cells) - outer,
    components: connectedComponents(cells).length,
    holeCells: holesOf(cells).size,
    boundingBoxPerimeter: box ? 2 * (box.w + box.h) : 0,
  };
}

export interface ShapeRules {
  area?: number;
  perimeter?: number;
  /** Which boundary the perimeter rule measures. Default: all of it. */
  scope?: 'all' | 'outer';
  /** Default true: the squares must form one piece (squares that share sides). */
  connected?: boolean;
  /** Default false: the shape may not enclose empty squares. */
  allowHoles?: boolean;
}

export type ShapeProblem = 'empty' | 'area' | 'perimeter' | 'disconnected' | 'holes';

/** Every reason a shape breaks the rules (empty list: it satisfies all of them). */
export function checkShape(cells: CellSet, rules: ShapeRules): ShapeProblem[] {
  if (cells.size === 0) return ['empty'];
  const facts = shapeFacts(cells);
  const problems: ShapeProblem[] = [];
  if (rules.area !== undefined && facts.area !== rules.area) problems.push('area');
  const measured = (rules.scope ?? 'all') === 'outer' ? facts.outerPerimeter : facts.perimeter;
  if (rules.perimeter !== undefined && measured !== rules.perimeter) problems.push('perimeter');
  if ((rules.connected ?? true) && facts.components > 1) problems.push('disconnected');
  if (!(rules.allowHoles ?? false) && facts.holeCells > 0) problems.push('holes');
  return problems;
}

// ------------------------------------------------------------------ connected shapes (exact enumeration)

const shapeCache = new Map<number, string[][]>();

const normalizedKeys = (cells: Iterable<string>): string[] => {
  const parsed = [...cells].map(parseCellKey);
  const c0 = Math.min(...parsed.map((p) => p.c));
  const r0 = Math.min(...parsed.map((p) => p.r));
  return parsed
    .map((p) => ({ c: p.c - c0, r: p.r - r0 }))
    .sort((a, b) => a.r - b.r || a.c - b.c)
    .map((p) => cellKey(p.c, p.r));
};

/**
 * Every connected shape (fixed polyomino: turning or mirroring gives another entry) of `n` squares, as sorted
 * cell keys with the bounding box at the origin. Exact: grown from the shapes of n - 1 squares by adding one
 * neighbouring square; 1, 2, 6, 19, 63, 216, 760, 2725, 9910 shapes for n = 1..9.
 */
export function connectedShapes(n: number): string[][] {
  if (!Number.isInteger(n) || n < 1 || n > 10) throw new Error('shapes of 1 to 10 squares only');
  const cached = shapeCache.get(n);
  if (cached) return cached;
  let result: string[][];
  if (n === 1) result = [['0,0']];
  else {
    const seen = new Set<string>();
    result = [];
    for (const shape of connectedShapes(n - 1)) {
      const set = new Set(shape);
      for (const key of shape) {
        const { c, r } = parseCellKey(key);
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const next = cellKey(c + dc, r + dr);
          if (set.has(next)) continue;
          const grown = normalizedKeys([...shape, next]);
          const id = grown.join(';');
          if (seen.has(id)) continue;
          seen.add(id);
          result.push(grown);
        }
      }
    }
  }
  shapeCache.set(n, result);
  return result;
};

/** Shapes of `area` squares (connected) that obey the rules. `area` comes from the rules. */
export function shapesMatching(rules: ShapeRules & { area: number }): string[][] {
  return connectedShapes(rules.area).filter((shape) => checkShape(new Set(shape), rules).length === 0);
}

/** The perimeters a connected shape of n squares (no holes) can have: every even number from the compact minimum to 2n + 2. */
export function possiblePerimeters(n: number): number[] {
  const out: number[] = [];
  for (let p = minPerimeterForArea(n); p <= 2 * n + 2; p += 2) out.push(p);
  return out;
}

/** The fewest unit edges around n squares: the least even p whose best rectangle (as square as possible) holds n squares. */
export function minPerimeterForArea(n: number): number {
  for (let p = 4; ; p += 2) if (maxAreaForPerimeter(p) >= n) return p;
}

/** The largest area of a rectangle with whole-number sides and perimeter p (even); 0 when p is odd or below 4. */
export function maxAreaForPerimeter(p: number): number {
  if (p < 4 || p % 2 !== 0) return 0;
  const half = p / 2;
  return Math.floor(half / 2) * Math.ceil(half / 2);
}

// ------------------------------------------------------------------ rectangles with whole-number sides

export const rectanglePerimeter = (w: number, h: number): number => 2 * (w + h);

export interface Dims {
  /** The shorter side (a rotated rectangle is the same rectangle). */
  a: number;
  b: number;
}

/** Whole-number rectangles of a given area, a <= b, each side at most `maxSide` when given. */
export function rectanglesWithArea(area: number, maxSide = Infinity): Dims[] {
  const out: Dims[] = [];
  for (let a = 1; a * a <= area; a += 1) if (area % a === 0 && area / a <= maxSide) out.push({ a, b: area / a });
  return out;
}

/** Whole-number rectangles of a given perimeter (an even number), a <= b, each side at most `maxSide` when given. */
export function rectanglesWithPerimeter(perimeter: number, maxSide = Infinity): Dims[] {
  if (perimeter < 4 || perimeter % 2 !== 0) return [];
  const half = perimeter / 2;
  const out: Dims[] = [];
  for (let a = 1; a <= half - a; a += 1) if (half - a <= maxSide) out.push({ a, b: half - a });
  return out;
}

export const sameRectangle = (x: Dims, y: Dims): boolean => Math.min(x.a, x.b) === Math.min(y.a, y.b) && Math.max(x.a, x.b) === Math.max(y.a, y.b);
