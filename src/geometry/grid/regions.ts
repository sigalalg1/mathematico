/**
 * Regions made of cells: connected components, exposed boundary edges,
 * holes, bounding box, outline vertices and rasterising a rectilinear
 * polygon. The outline and the polygon helpers use the same whole-number
 * `[x, y]` vertices as the Grade 7 composite-shape model
 * (`src/signedNumbers/area/areaModel.ts`), so both grades agree on one shape.
 */
import { cellKey, parseCellKey, rectArea, type Cell, type CellSet, type Rect } from './cells';

const NEIGHBOURS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Connected components (cells that share a side), each a set, in reading order of their first cell. */
export function connectedComponents(cells: CellSet): Set<string>[] {
  const seen = new Set<string>();
  const out: Set<string>[] = [];
  const ordered = [...cells].map(parseCellKey).sort((a, b) => a.r - b.r || a.c - b.c);
  for (const start of ordered) {
    const startKey = cellKey(start.c, start.r);
    if (seen.has(startKey)) continue;
    const part = new Set<string>();
    const stack: Cell[] = [start];
    seen.add(startKey);
    while (stack.length > 0) {
      const cell = stack.pop()!;
      part.add(cellKey(cell.c, cell.r));
      for (const [dc, dr] of NEIGHBOURS) {
        const key = cellKey(cell.c + dc, cell.r + dr);
        if (cells.has(key) && !seen.has(key)) {
          seen.add(key);
          stack.push({ c: cell.c + dc, r: cell.r + dr });
        }
      }
    }
    out.push(part);
  }
  return out;
}

export type Side = 'N' | 'E' | 'S' | 'W';

export interface ExposedEdge {
  c: number;
  r: number;
  side: Side;
}

const SIDE_STEP: Record<Side, readonly [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };

/** Unit sides of cells that touch no other cell of the set: the boundary of the region (perimeter in unit lengths). */
export function exposedEdges(cells: CellSet): ExposedEdge[] {
  const out: ExposedEdge[] = [];
  for (const cell of [...cells].map(parseCellKey).sort((a, b) => a.r - b.r || a.c - b.c)) {
    for (const side of ['N', 'E', 'S', 'W'] as const) {
      const [dc, dr] = SIDE_STEP[side];
      if (!cells.has(cellKey(cell.c + dc, cell.r + dr))) out.push({ c: cell.c, r: cell.r, side });
    }
  }
  return out;
}

export const boundaryLength = (cells: CellSet): number => exposedEdges(cells).length;

export function boundingBox(cells: CellSet): Rect | null {
  if (cells.size === 0) return null;
  const all = [...cells].map(parseCellKey);
  const c = Math.min(...all.map((p) => p.c));
  const r = Math.min(...all.map((p) => p.r));
  return { c, r, w: Math.max(...all.map((p) => p.c)) - c + 1, h: Math.max(...all.map((p) => p.r)) - r + 1 };
}

/** True when the cells exactly fill their bounding box (so the region is one rectangle, without holes or notches). */
export function isRectangleRegion(cells: CellSet): boolean {
  const box = boundingBox(cells);
  return box !== null && rectArea(box) === cells.size;
}

/** Empty cells enclosed by the region: not reachable from outside its bounding box through empty cells. */
export function holesOf(cells: CellSet): Set<string> {
  const box = boundingBox(cells);
  const holes = new Set<string>();
  if (!box) return holes;
  const outside = new Set<string>();
  const stack: Cell[] = [{ c: box.c - 1, r: box.r - 1 }];
  outside.add(cellKey(box.c - 1, box.r - 1));
  while (stack.length > 0) {
    const cell = stack.pop()!;
    for (const [dc, dr] of NEIGHBOURS) {
      const next = { c: cell.c + dc, r: cell.r + dr };
      const key = cellKey(next.c, next.r);
      if (next.c < box.c - 1 || next.r < box.r - 1 || next.c > box.c + box.w || next.r > box.r + box.h) continue;
      if (cells.has(key) || outside.has(key)) continue;
      outside.add(key);
      stack.push(next);
    }
  }
  for (let r = box.r; r < box.r + box.h; r += 1) {
    for (let c = box.c; c < box.c + box.w; c += 1) {
      const key = cellKey(c, r);
      if (!cells.has(key) && !outside.has(key)) holes.add(key);
    }
  }
  return holes;
}

export interface BoundarySegment {
  /** Grid-vertex coordinates (not cells): the segment runs from (x1, y1) to (x2, y2), left to right or top to bottom. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  length: number;
  /** Unit vector pointing away from the region. */
  nx: number;
  ny: number;
}

/** Maximal straight boundary segments (consecutive exposed edges on one line and one side joined). */
export function boundarySegments(cells: CellSet): BoundarySegment[] {
  const edges = exposedEdges(cells);
  const horizontal = new Map<string, number[]>();
  const vertical = new Map<string, number[]>();
  for (const e of edges) {
    if (e.side === 'N' || e.side === 'S') {
      const y = e.side === 'N' ? e.r : e.r + 1;
      const key = `${e.side}${y}`;
      horizontal.set(key, [...(horizontal.get(key) ?? []), e.c]);
    } else {
      const x = e.side === 'W' ? e.c : e.c + 1;
      const key = `${e.side}${x}`;
      vertical.set(key, [...(vertical.get(key) ?? []), e.r]);
    }
  }
  const out: BoundarySegment[] = [];
  const runs = (positions: number[]): [number, number][] => {
    const sorted = [...positions].sort((a, b) => a - b);
    const res: [number, number][] = [];
    for (const p of sorted) {
      const last = res[res.length - 1];
      if (last && last[1] === p) last[1] = p + 1;
      else res.push([p, p + 1]);
    }
    return res;
  };
  for (const [key, cols] of horizontal) {
    const side = key[0];
    const y = Number(key.slice(1));
    for (const [a, b] of runs(cols)) out.push({ x1: a, y1: y, x2: b, y2: y, length: b - a, nx: 0, ny: side === 'N' ? -1 : 1 });
  }
  for (const [key, rows] of vertical) {
    const side = key[0];
    const x = Number(key.slice(1));
    for (const [a, b] of runs(rows)) out.push({ x1: x, y1: a, x2: x, y2: b, length: b - a, nx: side === 'W' ? -1 : 1, ny: 0 });
  }
  return out.sort((p, q) => p.y1 - q.y1 || p.x1 - q.x1 || p.y2 - q.y2 || p.x2 - q.x2);
}

export type XY = [number, number];

/**
 * The outline of a region without holes, as the corner vertices of its
 * outer boundary, walked with the interior on the right (clockwise on a
 * screen whose y axis points down). Returns `null` for an empty region.
 * Where two cells touch only at a corner, the walk turns away from the
 * interior, so the region is read as two parts joined at a point; call it on
 * one connected component.
 */
export function outlineOf(cells: CellSet): XY[] | null {
  if (cells.size === 0) return null;
  // Directed unit edges with the interior on the right-hand side.
  const next = new Map<string, XY[]>();
  const add = (from: XY, to: XY) => {
    const key = `${from[0]},${from[1]}`;
    next.set(key, [...(next.get(key) ?? []), to]);
  };
  for (const cell of cells) {
    const { c, r } = parseCellKey(cell);
    if (!cells.has(cellKey(c, r - 1))) add([c, r], [c + 1, r]);
    if (!cells.has(cellKey(c + 1, r))) add([c + 1, r], [c + 1, r + 1]);
    if (!cells.has(cellKey(c, r + 1))) add([c + 1, r + 1], [c, r + 1]);
    if (!cells.has(cellKey(c - 1, r))) add([c, r + 1], [c, r]);
  }
  // Start at the top-left vertex of the first boundary edge in reading order.
  const starts = [...next.keys()].map((key) => key.split(',').map(Number) as XY).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const start = starts[0];
  const path: XY[] = [start];
  let current = start;
  let heading: XY = [1, 0];
  for (let guard = 0; guard < 100000; guard += 1) {
    const options = next.get(`${current[0]},${current[1]}`) ?? [];
    if (options.length === 0) break;
    // Prefer the right-most turn so pinch points stay separate parts.
    const turn = (to: XY): number => {
      const d: XY = [to[0] - current[0], to[1] - current[1]];
      const cross = heading[0] * d[1] - heading[1] * d[0];
      return cross; // y points down: positive cross = right turn on screen
    };
    const chosen = [...options].sort((a, b) => turn(b) - turn(a))[0];
    next.set(
      `${current[0]},${current[1]}`,
      options.filter((o) => o !== chosen),
    );
    heading = [chosen[0] - current[0], chosen[1] - current[1]];
    current = chosen;
    if (current[0] === start[0] && current[1] === start[1]) break;
    path.push(current);
  }
  // Keep corners only.
  const corners: XY[] = [];
  for (let i = 0; i < path.length; i += 1) {
    const prev = path[(i + path.length - 1) % path.length];
    const here = path[i];
    const after = path[(i + 1) % path.length];
    if ((here[0] - prev[0]) * (after[1] - here[1]) - (here[1] - prev[1]) * (after[0] - here[0]) !== 0) corners.push(here);
  }
  return corners;
}

/**
 * The cells whose centre lies inside a whole-number rectilinear polygon (even-odd rule).
 * Lets the Grade 7 composite shapes (`compositeShape`) be used on the grid.
 */
export function cellsOfPolygon(pts: readonly XY[]): Set<string> {
  const out = new Set<string>();
  if (pts.length < 3) return out;
  const maxX = Math.max(...pts.map((p) => p[0]));
  const maxY = Math.max(...pts.map((p) => p[1]));
  for (let r = 0; r < maxY; r += 1) {
    for (let c = 0; c < maxX; c += 1) {
      const px = c + 0.5;
      const py = r + 0.5;
      let inside = false;
      for (let i = 0; i < pts.length; i += 1) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        if (x1 === x2 && (y1 > py) !== (y2 > py) && px < x1) inside = !inside;
      }
      if (inside) out.add(cellKey(c, r));
    }
  }
  return out;
}

/** Moves a region so its bounding box starts at (dc, dr); the shape is unchanged. */
export function translateCells(cells: CellSet, dc: number, dr: number): Set<string> {
  return new Set([...cells].map((key) => {
    const { c, r } = parseCellKey(key);
    return cellKey(c + dc, r + dr);
  }));
}

export function normalizeCells(cells: CellSet): Set<string> {
  const box = boundingBox(cells);
  return box ? translateCells(cells, -box.c, -box.r) : new Set();
}
