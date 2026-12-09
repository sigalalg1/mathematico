/**
 * Shared helpers of the Perimeter unit (G4G-04). Question builders (count, choice, rectangles) and
 * figure helpers come from the Area unit (G4G-03); every number comes from the grid engine
 * (`src/geometry/grid`), never from what a generator intended.
 */
import type { Evaluation, RectSlot } from '../../question';
import {
  boundingBox,
  cellKey,
  decodePlan,
  holesOf,
  parseCellKey,
  rectArea,
  translateCells,
  unionOfRects,
  type Rect,
} from '../../../geometry/grid';
import type { FigureText, GridFigure } from '../../../geometry/grid/figure';
import { countQuestion, figureChoice, int, makeFigure, pick, rectDims, rectLayer, shuffled, rectsQuestion, unitText, type Rand, type UnitId } from '../area/common';

export const P = 'geometry4.perimeter';
export const k = (suffix: string): string => `${P}.${suffix}`;
export { countQuestion, figureChoice, int, makeFigure, pick, rectDims, rectLayer, shuffled, rectsQuestion, unitText };
export type { Rand, UnitId };

export const lengthUnit = (r: Rand): { len: UnitId; area: UnitId } => (r() < 0.5 ? { len: 'cm', area: 'cm2' } : { len: 'm', area: 'm2' });

/** A random connected shape of `n` squares inside a `w` x `h` box (never with a hole), at the box's origin. */
export function randomShape(r: Rand, n: number, w: number, h: number): Set<string> {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const cells = new Set<string>([cellKey(int(r, 0, w - 1), int(r, 0, h - 1))]);
    let guard = 0;
    while (cells.size < n && guard < 400) {
      guard += 1;
      const from = parseCellKey(pick(r, [...cells]));
      const [dc, dr] = pick(r, [[1, 0], [-1, 0], [0, 1], [0, -1]] as const);
      const c = from.c + dc;
      const row = from.r + dr;
      if (c >= 0 && row >= 0 && c < w && row < h) cells.add(cellKey(c, row));
    }
    if (cells.size === n && holesOf(cells).size === 0) {
      const box = boundingBox(cells)!;
      return translateCells(cells, -box.c, -box.r);
    }
  }
  // Deterministic fallback: a bar with one square sticking out.
  const bar = unionOfRects([{ c: 0, r: 0, w: Math.max(1, n - 1), h: 1 }]);
  if (n >= 2) bar.add(cellKey(0, 1));
  return bar;
}

/** A rectangle with a hole: the outer w x h rectangle minus `holeW` x `holeH` squares that touch no side. */
export function rectWithHole(r: Rand, w: number, h: number, holeW: number, holeH: number): { cells: Set<string>; hole: Rect } {
  const c = int(r, 1, w - 1 - holeW);
  const row = int(r, 1, h - 1 - holeH);
  const hole: Rect = { c, r: row, w: holeW, h: holeH };
  const cells = unionOfRects([{ c: 0, r: 0, w, h }]);
  for (let y = row; y < row + holeH; y += 1) for (let x = c; x < c + holeW; x += 1) cells.delete(cellKey(x, y));
  return { cells, hole };
}

/** Two shapes side by side in one picture (A on the left, B on the right), labelled A and B. */
export function pairFigure(a: ReadonlySet<string>, b: ReadonlySet<string>, units = true): GridFigure {
  const boxA = boundingBox(a)!;
  const boxB = boundingBox(b)!;
  const shiftB = boxA.w + 1;
  const placedA = translateCells(a, -boxA.c, -boxA.r);
  const placedB = translateCells(b, shiftB - boxB.c, -boxB.r);
  const texts: FigureText[] = [
    { x: boxA.w / 2, y: -0.45, text: 'A', tone: 'label' },
    { x: shiftB + boxB.w / 2, y: -0.45, text: 'B', tone: 'label' },
  ];
  return makeFigure([{ tone: 'a', cells: [...placedA], units }, { tone: 'b', cells: [...placedB], units }], texts);
}

/** The picture of one shape (unit squares drawn), with extra texts. */
export const shapeFigure = (cells: ReadonlySet<string>, texts: FigureText[] = [], units = true): GridFigure => makeFigure([{ tone: 'shape', cells: [...cells], units }], texts);

export function isUnique<T>(values: readonly T[]): boolean {
  return new Set(values).size === values.length;
}

/** A draw-rectangles question evaluator: every rectangle must follow `accept`; the rectangles in `distinct` slots must differ as shapes. */
export function rectsEvaluator(
  slotIds: readonly string[],
  accept: (rect: Rect) => { ok: boolean; reason?: string },
  options: { distinct?: boolean; okKey: string; params: (rects: Rect[]) => Record<string, string | number>; wrongParams?: (rect: Rect) => Record<string, string | number> },
) {
  return (value: string): Evaluation => {
    const plan = decodePlan(value, slotIds);
    const rects = slotIds.map((id) => plan[id]).filter((rect): rect is Rect => rect !== undefined);
    if (rects.length < slotIds.length) return { correct: false, messageKey: k('fb.draw.missing'), messageParams: { n: slotIds.length } };
    const marks: Record<string, 'correct' | 'wrong'> = {};
    for (const id of slotIds) {
      const verdict = accept(plan[id]!);
      marks[id] = verdict.ok ? 'correct' : 'wrong';
      if (!verdict.ok) {
        const rect = plan[id]!;
        return {
          correct: false,
          messageKey: k(`fb.draw.${verdict.reason ?? 'wrong'}`),
          messageParams: { w: rect.w, h: rect.h, area: rectArea(rect), p: 2 * (rect.w + rect.h), ...(options.wrongParams?.(rect) ?? {}) },
          marks,
        };
      }
    }
    if (options.distinct) {
      const shapes = rects.map((rect) => `${Math.min(rect.w, rect.h)}x${Math.max(rect.w, rect.h)}`);
      if (!isUnique(shapes)) return { correct: false, messageKey: k('fb.draw.same'), messageParams: { w: rects[0].w, h: rects[0].h }, marks: Object.fromEntries(slotIds.map((id) => [id, 'wrong'])) };
    }
    return { correct: true, messageKey: options.okKey, messageParams: options.params(rects), marks };
  };
}

export const slotsWithRules = (count: number, rules: RectSlot['rules']): RectSlot[] => Array.from({ length: count }, (_, i) => ({ id: `p${i + 1}`, rules }));
