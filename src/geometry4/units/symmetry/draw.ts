/**
 * Builders from geometry to `SymFig` (plain drawing data) for the symmetry units. Only coordinates and tones:
 * the look is decided by the presentation layer.
 */
import { centroidOf, lineEnds, parseTriKey, triPolygon, type MirrorLine, type Vec } from '../../../geometry/transform';
import { toNumber } from '../../../signedNumbers/rational';
import { parseCellKey } from '../../../geometry/grid/cells';
import type { LineTone, PolyTone, SymFig, SymLine, SymPoint, SymPoly, V2 } from '../../symFigure';

export const v2 = (p: Vec): V2 => [p.x, p.y];

export const polyOf = (vecs: readonly Vec[], tone: PolyTone = 'shape', extra: Partial<SymPoly> = {}): SymPoly => ({ pts: vecs.map(v2), tone, ...extra });

type Parts = Omit<SymFig, 'box'> & { box?: SymFig['box']; pad?: number };

/**
 * Assembles a figure and works out its drawing area: everything drawn plus a margin; and when a turning outline has a
 * centre, a square around the centre that holds the outline at every angle.
 */
export function makeFig(parts: Parts): SymFig {
  const { box: given, pad = 0.14, ...rest } = parts;
  const xs: number[] = [];
  const ys: number[] = [];
  const add = ([x, y]: V2) => {
    xs.push(x);
    ys.push(y);
  };
  for (const poly of rest.polys) poly.pts.forEach(add);
  for (const line of rest.lines ?? []) [line.a, line.b].forEach(add);
  for (const p of rest.points ?? []) add(p.at);
  for (const c of rest.circles ?? []) {
    add([c.c[0] - c.r, c.c[1] - c.r]);
    add([c.c[0] + c.r, c.c[1] + c.r]);
  }
  // A fold flips part of the figure across the fold line: keep every flipped corner inside the drawing.
  for (const fold of rest.folds ?? []) {
    const dx = fold.b[0] - fold.a[0];
    const dy = fold.b[1] - fold.a[1];
    const len2 = dx * dx + dy * dy;
    for (const poly of rest.polys) {
      for (const [x, y] of poly.pts) {
        const t = ((x - fold.a[0]) * dx + (y - fold.a[1]) * dy) / len2;
        add([2 * (fold.a[0] + t * dx) - x, 2 * (fold.a[1] + t * dy) - y]);
      }
    }
  }
  let box: SymFig['box'] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  if (rest.center && rest.polys.some((p) => p.turns)) {
    const [cx, cy] = rest.center;
    const reach = Math.max(...rest.polys.flatMap((p) => p.pts.map(([x, y]) => Math.hypot(x - cx, y - cy))));
    box = [Math.min(box[0], cx - reach), Math.min(box[1], cy - reach), Math.max(box[2], cx + reach), Math.max(box[3], cy + reach)];
  }
  if (rest.grid) box = [Math.min(box[0], rest.grid[0]), Math.min(box[1], rest.grid[1]), Math.max(box[2], rest.grid[2]), Math.max(box[3], rest.grid[3])];
  const margin = pad * Math.max(box[2] - box[0], box[3] - box[1], 1e-6);
  const padded: SymFig['box'] = [box[0] - margin, box[1] - margin, box[2] + margin, box[3] + margin];
  return { ...rest, box: given ?? padded };
}

/** A line through `through` at `deg` degrees, `half` long on each side. */
export function lineAt(id: string, through: Vec, deg: number, half: number, tone: LineTone, label?: string): SymLine {
  const dx = Math.cos((deg * Math.PI) / 180) * half;
  const dy = Math.sin((deg * Math.PI) / 180) * half;
  return { id, a: [through.x - dx, through.y - dy], b: [through.x + dx, through.y + dy], tone, label };
}

export const pointAt = (id: string, at: Vec, tone: SymPoint['tone'] = 'point', label?: string): SymPoint => ({ id, at: v2(at), tone, label });

/** The four folds through a centre: vertical, horizontal and the two diagonals. */
export function standardFolds(c: Vec, half: number): NonNullable<SymFig['folds']> {
  const s = half / Math.SQRT2;
  return [
    { id: 'v', a: [c.x, c.y - half], b: [c.x, c.y + half] },
    { id: 'h', a: [c.x - half, c.y], b: [c.x + half, c.y] },
    { id: 'u', a: [c.x - s, c.y - s], b: [c.x + s, c.y + s] },
    { id: 'd', a: [c.x - s, c.y + s], b: [c.x + s, c.y - s] },
  ];
}

/** Radius of the smallest circle about the centroid that holds the outline. */
export const radiusOf = (poly: readonly Vec[]): number => {
  const c = centroidOf(poly);
  return Math.max(...poly.map((p) => Math.hypot(p.x - c.x, p.y - c.y)));
};

// --- cells ---------------------------------------------------------------------------------------------------------------

/** The unit square of a cell of the square grid, y up (row 0 is the top row, so row r spans y from -r-1 to -r). */
export const squarePoly = (key: string, tone: PolyTone): SymPoly => {
  const { c, r } = parseCellKey(key);
  return { id: key, pts: [[c, -r - 1], [c + 1, -r - 1], [c + 1, -r], [c, -r]], tone };
};

export const trianglePoly = (key: string, tone: PolyTone): SymPoly => ({ id: key, pts: triPolygon(parseTriKey(key)!).map(v2), tone });

/** A mirror line of the square grid as a drawn line across a box (x1, y1, x2, y2 in grid units, y up). */
export function gridLine(id: string, line: MirrorLine, box: { x1: number; x2: number; y1: number; y2: number }, tone: LineTone, label?: string): SymLine {
  const [a, b] = lineEnds(line, box);
  return { id, a: [toNumber(a.x), toNumber(a.y)], b: [toNumber(b.x), toNumber(b.y)], tone, label };
}
