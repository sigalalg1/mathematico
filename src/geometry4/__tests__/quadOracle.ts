/**
 * Independent oracles for the G4G-02 tests. They deliberately use different
 * formulations from src/geometry4/exact.ts (vector equality instead of cross
 * products for parallelograms, orientation tests for simplicity) so a shared
 * mistake cannot hide.
 */
export interface P {
  x: number;
  y: number;
}

const vec = (a: P, b: P): P => ({ x: b.x - a.x, y: b.y - a.y });
const dotv = (u: P, v: P): number => u.x * v.x + u.y * v.y;
const crossv = (u: P, v: P): number => u.x * v.y - u.y * v.x;
const len2 = (u: P): number => u.x * u.x + u.y * u.y;
const orient = (a: P, b: P, c: P): number => Math.sign(crossv(vec(a, b), vec(a, c)));
const onSeg = (a: P, b: P, p: P): boolean => orient(a, b, p) === 0 && Math.min(a.x, b.x) <= p.x && p.x <= Math.max(a.x, b.x) && Math.min(a.y, b.y) <= p.y && p.y <= Math.max(a.y, b.y);

/** Do the closed segments ab and cd share at least one point? */
export function segmentsTouch(a: P, b: P, c: P, d: P): boolean {
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  if (o1 !== o2 && o3 !== o4) return true;
  return onSeg(a, b, c) || onSeg(a, b, d) || onSeg(c, d, a) || onSeg(c, d, b);
}

/** A proper quadrilateral: four distinct points, no three consecutive collinear, no side touching a non-neighbouring side. */
export function oracleSimpleQuad(p: readonly P[]): boolean {
  if (p.length !== 4) return false;
  for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) if (p[i].x === p[j].x && p[i].y === p[j].y) return false;
  for (let i = 0; i < 4; i += 1) if (orient(p[i], p[(i + 1) % 4], p[(i + 2) % 4]) === 0) return false;
  // opposite sides must not touch
  if (segmentsTouch(p[0], p[1], p[2], p[3])) return false;
  if (segmentsTouch(p[1], p[2], p[3], p[0])) return false;
  return true;
}

export type OracleName = 'square' | 'rectangle' | 'rhombus' | 'parallelogram' | 'trapezoid' | 'kite' | 'other';

export interface OracleFacts {
  name: OracleName;
  rights: number;
  /** Number of pairs of opposite parallel sides. */
  parallelPairs: number;
  isSquare: boolean;
  isRectangle: boolean;
  isRhombus: boolean;
  isParallelogram: boolean;
  isTrapezoid: boolean;
  convex: boolean;
}

export function oracleQuad(p: readonly P[]): OracleFacts | null {
  if (!oracleSimpleQuad(p)) return null;
  const e = [0, 1, 2, 3].map((i) => vec(p[i], p[(i + 1) % 4]));
  const rights = [0, 1, 2, 3].filter((i) => dotv(e[i], e[(i + 1) % 4]) === 0).length;
  const isParallelogram = e[0].x + e[2].x === 0 && e[0].y + e[2].y === 0 && e[1].x + e[3].x === 0 && e[1].y + e[3].y === 0;
  const turns = [0, 1, 2, 3].map((i) => Math.sign(crossv(e[i], e[(i + 1) % 4])));
  const convex = turns.every((t) => t === turns[0]);
  const parallelPairs = (crossv(e[0], e[2]) === 0 ? 1 : 0) + (crossv(e[1], e[3]) === 0 ? 1 : 0);
  const isRectangle = rights === 4;
  const isRhombus = convex && len2(e[0]) === len2(e[1]) && len2(e[1]) === len2(e[2]) && len2(e[2]) === len2(e[3]);
  const isSquare = isRectangle && isRhombus;
  const isTrapezoid = convex && parallelPairs === 1;
  const kite = convex && ((len2(e[0]) === len2(e[1]) && len2(e[2]) === len2(e[3])) || (len2(e[1]) === len2(e[2]) && len2(e[3]) === len2(e[0])));
  const name: OracleName = isSquare ? 'square' : isRectangle ? 'rectangle' : isRhombus ? 'rhombus' : isParallelogram ? 'parallelogram' : isTrapezoid ? 'trapezoid' : kite ? 'kite' : 'other';
  return { name, rights, parallelPairs, isSquare, isRectangle, isRhombus, isParallelogram, isTrapezoid, convex };
}

/** All ordered 4-tuples of distinct points of an n x n lattice. */
export function* latticeTuples(n: number): Generator<P[]> {
  const pts: P[] = [];
  for (let x = 0; x < n; x += 1) for (let y = 0; y < n; y += 1) pts.push({ x, y });
  for (const a of pts) for (const b of pts) {
    if (b === a) continue;
    for (const c of pts) {
      if (c === a || c === b) continue;
      for (const d of pts) {
        if (d === a || d === b || d === c) continue;
        yield [a, b, c, d];
      }
    }
  }
}

// ------------------------------------------------------------------ pieces

/** Twice the area of a polygon (absolute). */
export function area2(p: readonly P[]): number {
  let s = 0;
  for (let i = 0; i < p.length; i += 1) s += p[i].x * p[(i + 1) % p.length].y - p[(i + 1) % p.length].x * p[i].y;
  return Math.abs(s);
}

/** Convex hull (monotone chain) without collinear points. */
export function hull(points: readonly P[]): P[] {
  const pts = [...new Map(points.map((p) => [`${p.x},${p.y}`, p])).values()].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const build = (list: P[]): P[] => {
    const out: P[] = [];
    for (const p of list) {
      while (out.length >= 2 && crossv(vec(out[out.length - 2], out[out.length - 1]), vec(out[out.length - 2], p)) <= 0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...build(pts), ...build([...pts].reverse())];
}

export interface OPiece {
  x: number;
  y: number;
  o: number;
}

/** Corners of a piece, in sixths of a cell so sample points stay integers. */
function pieceCornersSixths(p: OPiece): P[] {
  const corner = (k: number): P => {
    const m = ((k % 4) + 4) % 4;
    return { x: (p.x + (m === 1 || m === 2 ? 1 : 0)) * 6, y: (p.y + (m >= 2 ? 1 : 0)) * 6 };
  };
  return [corner(p.o), corner(p.o + 1), corner(p.o + 3)];
}

const inside = (tri: P[], q: P): boolean => {
  const s = [0, 1, 2].map((i) => Math.sign(crossv(vec(tri[i], tri[(i + 1) % 3]), vec(tri[i], q))));
  return s.every((v) => v === s[0] && v !== 0);
};

/** Do any two of the pieces cover a common area? Sampled at the centre of each cell quarter (an exact test for these pieces). */
export function oracleOverlap(pieces: readonly OPiece[]): boolean {
  const cells = new Set(pieces.map((p) => `${p.x},${p.y}`));
  for (const cell of cells) {
    const [x, y] = cell.split(',').map(Number);
    for (const [sx, sy] of [[3, 1], [5, 3], [3, 5], [1, 3]]) {
      const q = { x: x * 6 + sx, y: y * 6 + sy };
      const hits = pieces.filter((p) => inside(pieceCornersSixths(p), q)).length;
      if (hits > 1) return true;
    }
  }
  return false;
}

export function oraclePieceCorners(p: OPiece): P[] {
  return pieceCornersSixths(p).map((c) => ({ x: c.x / 6, y: c.y / 6 }));
}
