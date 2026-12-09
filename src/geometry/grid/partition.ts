/**
 * Rectangle partitions of a region of cells: the check that disjoint
 * rectangles cover EXACTLY the target cells (any valid partition passes; no
 * stored answer is compared), and an exhaustive enumerator used to find every
 * partition and to prove a challenge is feasible.
 */
import { cellKey, isValidRect, parseCellKey, rectArea, rectKeys, type CellSet, type Rect } from './cells';

export type PartitionProblem = 'empty' | 'badRect' | 'outside' | 'overlap' | 'gap';

export interface PartitionResult {
  ok: boolean;
  /** The first problem found, in this order: empty, badRect, outside, overlap, gap. */
  problem: PartitionProblem | null;
  /** Cells covered by two or more rectangles. */
  overlapping: string[];
  /** Cells covered by a rectangle but not part of the target. */
  outside: string[];
  /** Target cells no rectangle covers. */
  uncovered: string[];
  areas: number[];
}

/** Do the rectangles tile the target exactly: no overlap, nothing outside it, nothing missing? */
export function verifyPartition(target: CellSet, rects: readonly Rect[]): PartitionResult {
  const areas = rects.map((rect) => (isValidRect(rect) ? rectArea(rect) : 0));
  const result: PartitionResult = { ok: false, problem: null, overlapping: [], outside: [], uncovered: [], areas };
  if (rects.length === 0) return { ...result, problem: 'empty', uncovered: [...target] };
  if (rects.some((rect) => !isValidRect(rect))) return { ...result, problem: 'badRect' };
  const count = new Map<string, number>();
  for (const rect of rects) for (const key of rectKeys(rect)) count.set(key, (count.get(key) ?? 0) + 1);
  for (const [key, n] of count) {
    if (!target.has(key)) result.outside.push(key);
    if (n > 1) result.overlapping.push(key);
  }
  for (const key of target) if (!count.has(key)) result.uncovered.push(key);
  result.problem = result.outside.length > 0 ? 'outside' : result.overlapping.length > 0 ? 'overlap' : result.uncovered.length > 0 ? 'gap' : null;
  result.ok = result.problem === null;
  return result;
}

/**
 * Every way to cut a region into at most `maxParts` rectangles (a partition is a set: order never matters).
 * The first uncovered cell in reading order must be the top-left corner of a rectangle, which makes the search exact.
 * Stops after `limit` partitions.
 */
export function enumeratePartitions(target: CellSet, maxParts: number, limit = 5000): Rect[][] {
  const found: Rect[][] = [];
  const cells = [...target].map(parseCellKey).sort((a, b) => a.r - b.r || a.c - b.c);
  const covered = new Set<string>();
  const current: Rect[] = [];
  const walk = (from: number): void => {
    if (found.length >= limit) return;
    let i = from;
    while (i < cells.length && covered.has(cellKey(cells[i].c, cells[i].r))) i += 1;
    if (i === cells.length) {
      found.push([...current]);
      return;
    }
    if (current.length >= maxParts) return;
    const { c, r } = cells[i];
    for (let w = 1; target.has(cellKey(c + w - 1, r)) && !covered.has(cellKey(c + w - 1, r)); w += 1) {
      for (let h = 1; ; h += 1) {
        const rect = { c, r, w, h };
        const keys = rectKeys(rect);
        if (!keys.every((key) => target.has(key) && !covered.has(key))) break;
        for (const key of keys) covered.add(key);
        current.push(rect);
        walk(i + 1);
        current.pop();
        for (const key of keys) covered.delete(key);
      }
    }
  };
  walk(0);
  return found;
}

/** The fewest rectangles that cover the region exactly (a guaranteed upper bound of `maxParts`; `null` when more are needed). */
export function fewestRectangles(target: CellSet, maxParts = 8): number | null {
  for (let n = 1; n <= maxParts; n += 1) if (enumeratePartitions(target, n, 1).length > 0) return n;
  return null;
}

/** Canonical text of a partition (rectangles sorted), so two partitions can be compared as sets. */
export const partitionSignature = (rects: readonly Rect[]): string =>
  rects
    .map((rect) => `${rect.c},${rect.r},${rect.w},${rect.h}`)
    .sort()
    .join('|');
