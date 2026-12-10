/**
 * Composing shapes from congruent right isosceles triangles (exact, integer).
 *
 * The piece is half of a grid cell: a right isosceles triangle whose legs are
 * the cell's sides. Its right-angle corner is one of the four corners of the
 * cell (orientation 0 = top-left, 1 = top-right, 2 = bottom-right,
 * 3 = bottom-left), so turning a piece is just changing the orientation and
 * "snapping" is built in: every corner is a grid point.
 *
 * Overlap is decided exactly with quarter masks (each cell is cut into four
 * quarters by its diagonals; a piece covers two of them). The outline of an
 * assembly is found by cancelling the shared edges of the pieces, so ANY
 * non-overlapping arrangement is judged by what it is, never against a stored
 * picture. The engine is shape-neutral: it knows no colours and no grade.
 */
import type { Pt } from './math';
import { quadFacts, type QuadFacts, type QuadName } from './exact';

export interface Piece {
  x: number;
  y: number;
  /** Corner of the cell that holds the right angle: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left. */
  o: 0 | 1 | 2 | 3;
}

export interface Board {
  cols: number;
  rows: number;
}

export const ORIENTATIONS = [0, 1, 2, 3] as const;

/** The corners of a cell, in orientation order: top-left, top-right, bottom-right, bottom-left. */
export function cellCorner(x: number, y: number, o: number): Pt {
  const k = ((o % 4) + 4) % 4;
  return { x: x + (k === 1 || k === 2 ? 1 : 0), y: y + (k >= 2 ? 1 : 0) };
}

/** The three corners of a piece: the right angle first, then the two acute corners. */
export function pieceCorners(p: Piece): [Pt, Pt, Pt] {
  return [cellCorner(p.x, p.y, p.o), cellCorner(p.x, p.y, p.o + 1), cellCorner(p.x, p.y, p.o + 3)];
}

/** Quarter mask: bit 0 top, 1 right, 2 bottom, 3 left quarter of the cell. */
export function pieceMask(o: number): number {
  const k = ((o % 4) + 4) % 4;
  return (1 << k) | (1 << ((k + 3) % 4));
}

/** The piece that completes this one to a whole cell (same diagonal). */
export const complementaryOrientation = (o: number): 0 | 1 | 2 | 3 => (((o + 2) % 4) as 0 | 1 | 2 | 3);

export const pieceKey = (p: Piece): string => `${p.x},${p.y},${p.o}`;

export function parsePieces(value: string, board: Board): Piece[] | null {
  if (value === '') return [];
  const out: Piece[] = [];
  for (const part of value.split(';')) {
    const bits = part.split(',');
    if (bits.length !== 3 || bits.some((b) => !/^\d+$/.test(b))) return null;
    const [x, y, o] = bits.map(Number);
    if (x >= board.cols || y >= board.rows || o > 3) return null;
    out.push({ x, y, o: o as Piece['o'] });
  }
  return out;
}

export const encodePieces = (pieces: readonly Piece[]): string =>
  [...pieces].map(pieceKey).sort().join(';');

/** Directed edges of a piece in a consistent turning direction. */
function pieceEdges(p: Piece): [Pt, Pt][] {
  const corners = pieceCorners(p);
  const a = corners[0];
  let b = corners[1];
  let c = corners[2];
  const turn = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (turn < 0) [b, c] = [c, b];
  return [
    [a, b],
    [b, c],
    [c, a],
  ];
}

const vkey = (p: Pt): string => `${p.x},${p.y}`;
const ekey = (a: Pt, b: Pt): string => `${vkey(a)}>${vkey(b)}`;

export type AssemblyStatus = 'ok' | 'empty' | 'badPiece' | 'overlap' | 'separate' | 'touching';

export interface Assembly {
  status: AssemblyStatus;
  pieceCount: number;
  /** Outline corners (collinear points merged) when the pieces make one simple shape. */
  corners: Pt[] | null;
  cornerCount: number;
  facts: QuadFacts | null;
  /** Name of the outline when it is a quadrilateral. */
  name: QuadName | null;
  /** First piece that overlaps another, when status is `overlap`. */
  overlapAt?: Piece;
}

/** What the pieces make. Exact: shared edges cancel, and the remaining edges must form exactly one simple loop. */
export function analyzePieces(pieces: readonly Piece[], board: Board): Assembly {
  const base = { pieceCount: pieces.length, corners: null, cornerCount: 0, facts: null, name: null } as const;
  if (pieces.length === 0) return { status: 'empty', ...base };
  const masks = new Map<string, number>();
  for (const p of pieces) {
    const inside = Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 && p.x < board.cols && p.y < board.rows && [0, 1, 2, 3].includes(p.o);
    if (!inside) return { status: 'badPiece', ...base };
    const cell = `${p.x},${p.y}`;
    const have = masks.get(cell) ?? 0;
    const mine = pieceMask(p.o);
    if ((have & mine) !== 0) return { status: 'overlap', ...base, overlapAt: p };
    masks.set(cell, have | mine);
  }
  const edges = new Map<string, [Pt, Pt]>();
  for (const p of pieces) {
    for (const [a, b] of pieceEdges(p)) {
      const back = ekey(b, a);
      if (edges.has(back)) edges.delete(back);
      else edges.set(ekey(a, b), [a, b]);
    }
  }
  const next = new Map<string, Pt>();
  for (const [a, b] of edges.values()) {
    if (next.has(vkey(a))) return { status: 'touching', ...base };
    next.set(vkey(a), b);
  }
  const first = edges.values().next().value as [Pt, Pt];
  const loop: Pt[] = [];
  let cursor = first[0];
  do {
    loop.push(cursor);
    cursor = next.get(vkey(cursor))!;
  } while (vkey(cursor) !== vkey(first[0]) && loop.length <= edges.size);
  if (loop.length !== edges.size) return { status: 'separate', ...base };
  const corners = loop.filter((p, i) => {
    const prev = loop[(i + loop.length - 1) % loop.length];
    const after = loop[(i + 1) % loop.length];
    return (p.x - prev.x) * (after.y - p.y) - (p.y - prev.y) * (after.x - p.x) !== 0;
  });
  const facts = corners.length === 4 ? quadFacts(corners) : null;
  return { status: 'ok', pieceCount: pieces.length, corners, cornerCount: corners.length, facts, name: facts ? facts.name : null };
}

// ----------------------------------------------------------------------- goals

export type ComposeGoal = 'anyQuad' | 'square' | 'rectangle' | 'rectangleNotSquare' | 'parallelogramNotRectangle' | 'trapezoid';

export function goalHolds(goal: ComposeGoal, facts: QuadFacts): boolean {
  switch (goal) {
    case 'anyQuad':
      return true;
    case 'square':
      return facts.isSquare;
    case 'rectangle':
      return facts.isRectangle;
    case 'rectangleNotSquare':
      return facts.isRectangle && !facts.isSquare;
    case 'parallelogramNotRectangle':
      return facts.isParallelogram && !facts.isRectangle;
    case 'trapezoid':
      return facts.isTrapezoid;
  }
}

// -------------------------------------------------------------------- catalogue

export interface CatalogEntry {
  pieces: Piece[];
  corners: Pt[];
  facts: QuadFacts;
  /** Same up to turning/flipping the grid. */
  canonical: string;
}

const SYMMETRIES: ((p: Pt) => Pt)[] = [
  (p) => ({ x: p.x, y: p.y }),
  (p) => ({ x: -p.y, y: p.x }),
  (p) => ({ x: -p.x, y: -p.y }),
  (p) => ({ x: p.y, y: -p.x }),
  (p) => ({ x: -p.x, y: p.y }),
  (p) => ({ x: p.x, y: -p.y }),
  (p) => ({ x: p.y, y: p.x }),
  (p) => ({ x: -p.y, y: -p.x }),
];

/** One string for a shape up to translation, turning and flipping the grid. */
export function canonicalOutline(corners: readonly Pt[]): string {
  const forms = SYMMETRIES.map((f) => {
    const moved = corners.map(f);
    const minX = Math.min(...moved.map((p) => p.x));
    const minY = Math.min(...moved.map((p) => p.y));
    return moved.map((p) => `${p.x - minX},${p.y - minY}`).sort().join('|');
  });
  return forms.sort()[0];
}

export function allPieces(board: Board): Piece[] {
  const out: Piece[] = [];
  for (let y = 0; y < board.rows; y += 1) for (let x = 0; x < board.cols; x += 1) for (const o of ORIENTATIONS) out.push({ x, y, o });
  return out;
}

/**
 * Every arrangement of `count` non-overlapping pieces on the board that makes
 * ONE simple shape whose outline has four corners. Grown piece by piece
 * through shared edges (a valid arrangement is always edge-connected).
 */
export function enumerateQuadAssemblies(count: number, board: Board): CatalogEntry[] {
  const universe = allPieces(board);
  const edgeKeys = (p: Piece) => pieceEdges(p).flatMap(([a, b]) => [ekey(a, b), ekey(b, a)]);
  const adjacency = new Map<string, Piece[]>();
  for (const p of universe) for (const key of new Set(edgeKeys(p))) adjacency.set(key, [...(adjacency.get(key) ?? []), p]);
  const neighbours = (p: Piece): Piece[] => [...new Set(edgeKeys(p).flatMap((key) => adjacency.get(key) ?? []))].filter((q) => pieceKey(q) !== pieceKey(p));
  const nbCache = new Map<string, Piece[]>();
  const nb = (p: Piece): Piece[] => {
    const key = pieceKey(p);
    if (!nbCache.has(key)) nbCache.set(key, neighbours(p));
    return nbCache.get(key)!;
  };
  let level = new Map<string, Piece[]>(universe.map((p) => [pieceKey(p), [p]]));
  for (let size = 2; size <= count; size += 1) {
    const grown = new Map<string, Piece[]>();
    for (const set of level.values()) {
      const masks = new Map<string, number>();
      for (const p of set) masks.set(`${p.x},${p.y}`, (masks.get(`${p.x},${p.y}`) ?? 0) | pieceMask(p.o));
      for (const p of set) {
        for (const q of nb(p)) {
          if ((masks.get(`${q.x},${q.y}`) ?? 0) & pieceMask(q.o)) continue;
          const merged = [...set, q].sort((a, b) => (pieceKey(a) < pieceKey(b) ? -1 : 1));
          grown.set(merged.map(pieceKey).join(';'), merged);
        }
      }
    }
    level = grown;
  }
  const out: CatalogEntry[] = [];
  for (const set of level.values()) {
    const result = analyzePieces(set, board);
    if (result.status === 'ok' && result.facts) out.push({ pieces: set, corners: result.corners!, facts: result.facts, canonical: canonicalOutline(result.corners!) });
  }
  return out;
}

const catalogCache = new Map<string, CatalogEntry[]>();

/** One entry per different shape (up to turning/flipping) that `count` pieces can make on the board. */
export function quadShapeCatalog(count: number, board: Board): CatalogEntry[] {
  const key = `${count}/${board.cols}x${board.rows}`;
  const cached = catalogCache.get(key);
  if (cached) return cached;
  const seen = new Map<string, CatalogEntry>();
  for (const entry of enumerateQuadAssemblies(count, board)) if (!seen.has(entry.canonical)) seen.set(entry.canonical, entry);
  const list = [...seen.values()].sort((a, b) => (a.canonical < b.canonical ? -1 : 1));
  catalogCache.set(key, list);
  return list;
}

/** One valid arrangement for the goal, or null when the pieces cannot make it on this board. */
export function solveGoal(count: number, goal: ComposeGoal, board: Board): Piece[] | null {
  const hit = quadShapeCatalog(count, board).find((entry) => goalHolds(goal, entry.facts));
  return hit ? hit.pieces : null;
}

// ------------------------------------------------------------------- perimeter

/** Perimeter of an outline made of unit legs and unit-cell diagonals, as whole legs + whole diagonals (the diagonal is the "long side"). */
export function outlineEdgeCounts(corners: readonly Pt[]): { legs: number; diagonals: number } {
  let legs = 0;
  let diagonals = 0;
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];
    const dx = Math.abs(q.x - p.x);
    const dy = Math.abs(q.y - p.y);
    // Each side is a straight run of unit legs (axis-parallel) or of cell diagonals (45 degrees).
    if (dx === 0 || dy === 0) legs += dx + dy;
    else diagonals += dx;
  });
  return { legs, diagonals };
}

/** -1, 0 or 1: is perimeter A (a legs + b diagonals) shorter than, equal to, or longer than B? Exact: the diagonal is the square root of 2 legs. */
export function comparePerimeters(a: { legs: number; diagonals: number }, b: { legs: number; diagonals: number }): -1 | 0 | 1 {
  const dl = a.legs - b.legs; // difference in legs
  const dd = a.diagonals - b.diagonals; // difference in diagonals, each worth sqrt(2) legs
  // sign of dl + dd*sqrt(2)
  if (dd === 0) return Math.sign(dl) as -1 | 0 | 1;
  if (dl === 0) return Math.sign(dd) as -1 | 0 | 1;
  if (Math.sign(dl) === Math.sign(dd)) return Math.sign(dl) as -1 | 1;
  // opposite signs: compare dl^2 with 2*dd^2 (dl and dd are integers, so never equal)
  const bigger = dl * dl > 2 * dd * dd ? Math.sign(dl) : Math.sign(dd);
  return bigger as -1 | 1;
}
