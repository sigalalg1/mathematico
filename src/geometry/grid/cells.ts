/**
 * Shared 2D grid engine: integer cells and rectangles. Pure maths, no
 * rendering and no grade-specific wording, so Grade 4 area (G4G-03), Grade 4
 * perimeter (G4G-04) and the Grade 7 composite-shape work can all use it.
 *
 * A cell is `{ c, r }`: column and row counted from 0, row 0 at the top. A
 * cell set is a `Set` of keys `"c,r"`. A rectangle is `{ c, r, w, h }`: the
 * top-left cell and the size in whole cells.
 */
export interface Cell {
  c: number;
  r: number;
}

export interface GridSpec {
  cols: number;
  rows: number;
}

export interface Rect {
  c: number;
  r: number;
  w: number;
  h: number;
}

export type CellSet = ReadonlySet<string>;

export const cellKey = (c: number, r: number): string => `${c},${r}`;

export function parseCellKey(key: string): Cell {
  const [c, r] = key.split(',').map(Number);
  return { c, r };
}

export const inBounds = (grid: GridSpec, c: number, r: number): boolean =>
  Number.isInteger(c) && Number.isInteger(r) && c >= 0 && r >= 0 && c < grid.cols && r < grid.rows;

export const rectArea = (rect: Rect): number => rect.w * rect.h;

export const isSquareRect = (rect: Rect): boolean => rect.w === rect.h;

/** A rectangle is valid when its corner and size are whole numbers and it has at least one cell. */
export const isValidRect = (rect: Rect): boolean => [rect.c, rect.r, rect.w, rect.h].every(Number.isInteger) && rect.w >= 1 && rect.h >= 1;

export const rectInGrid = (grid: GridSpec, rect: Rect): boolean =>
  isValidRect(rect) && rect.c >= 0 && rect.r >= 0 && rect.c + rect.w <= grid.cols && rect.r + rect.h <= grid.rows;

export function rectKeys(rect: Rect): string[] {
  const keys: string[] = [];
  for (let r = rect.r; r < rect.r + rect.h; r += 1) for (let c = rect.c; c < rect.c + rect.w; c += 1) keys.push(cellKey(c, r));
  return keys;
}

export const rectCells = (rect: Rect): Cell[] => rectKeys(rect).map(parseCellKey);

export const rectsOverlap = (a: Rect, b: Rect): boolean => a.c < b.c + b.w && b.c < a.c + a.w && a.r < b.r + b.h && b.r < a.r + a.h;

/** The rectangle spanned by two corner cells (in any order), both included. */
export function rectFromCorners(a: Cell, b: Cell): Rect {
  const c = Math.min(a.c, b.c);
  const r = Math.min(a.r, b.r);
  return { c, r, w: Math.abs(a.c - b.c) + 1, h: Math.abs(a.r - b.r) + 1 };
}

export const unionOfRects = (rects: readonly Rect[]): Set<string> => new Set(rects.flatMap(rectKeys));

export function allCells(grid: GridSpec): Set<string> {
  return unionOfRects([{ c: 0, r: 0, w: grid.cols, h: grid.rows }]);
}

export const encodeRect = (rect: Rect): string => `${rect.c},${rect.r},${rect.w},${rect.h}`;

export function decodeRect(text: string): Rect | null {
  if (!/^\d+,\d+,\d+,\d+$/.test(text)) return null;
  const [c, r, w, h] = text.split(',').map(Number);
  const rect = { c, r, w, h };
  return isValidRect(rect) ? rect : null;
}

export const sameCells = (a: CellSet, b: CellSet): boolean => a.size === b.size && [...a].every((key) => b.has(key));
