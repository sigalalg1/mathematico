import { describe, expect, it } from 'vitest';
import {
  GRAND_PLAN,
  GRAND_WITNESS,
  allCells,
  boundaryLength,
  boundarySegments,
  boundingBox,
  cellKey,
  cellsOfPolygon,
  connectedComponents,
  decodePlan,
  decodeRect,
  emptyDraw,
  emptySelection,
  encodePlan,
  encodeRect,
  enumeratePartitions,
  exposedEdges,
  fewestRectangles,
  generateChallenge,
  guillotinePartition,
  holesOf,
  isFeasible,
  isRectangleRegion,
  makeModel,
  normalizeCells,
  outlineOf,
  parseCellKey,
  partitionSignature,
  rectArea,
  rectFromCorners,
  rectInGrid,
  rectKeys,
  rectsOverlap,
  removeRect,
  resetDraw,
  resetSelection,
  selectRect,
  solveChallenge,
  tapToDraw,
  toggleCell,
  translateCells,
  undoDraw,
  undoSelection,
  unionOfRects,
  validatePlan,
  verifyPartition,
  type ChallengeSpec,
  type Rect,
} from '..';
import { compositeShape, perimeterOf, polygonArea, shoelace2, type CompositeKind } from '../../../signedNumbers/area/areaModel';
import { createSeededRandom } from '../../../utils/seededRandom';

const set = (...rects: Rect[]) => unionOfRects(rects);
const L = set({ c: 0, r: 0, w: 4, h: 2 }, { c: 0, r: 2, w: 2, h: 2 });

/** Independent oracle: area by counting points on a fine lattice inside a rectangle list (no engine code). */
const bruteArea = (rects: Rect[]): number => {
  let n = 0;
  for (let r = 0; r < 20; r += 1) for (let c = 0; c < 20; c += 1) if (rects.some((q) => c >= q.c && c < q.c + q.w && r >= q.r && r < q.r + q.h)) n += 1;
  return n;
};

describe('cells and rectangles', () => {
  it('areas, corners and bounds', () => {
    expect(rectArea({ c: 1, r: 1, w: 3, h: 4 })).toBe(12);
    expect(rectFromCorners({ c: 4, r: 3 }, { c: 1, r: 1 })).toEqual({ c: 1, r: 1, w: 4, h: 3 });
    expect(rectFromCorners({ c: 2, r: 2 }, { c: 2, r: 2 })).toEqual({ c: 2, r: 2, w: 1, h: 1 });
    expect(rectInGrid({ cols: 5, rows: 4 }, { c: 2, r: 1, w: 3, h: 3 })).toBe(true);
    expect(rectInGrid({ cols: 5, rows: 4 }, { c: 3, r: 1, w: 3, h: 3 })).toBe(false);
    expect(rectInGrid({ cols: 5, rows: 4 }, { c: -1, r: 0, w: 2, h: 2 })).toBe(false);
    expect(rectInGrid({ cols: 5, rows: 4 }, { c: 0, r: 0, w: 0, h: 2 })).toBe(false);
    expect(rectInGrid({ cols: 5, rows: 4 }, { c: 0, r: 0, w: 1.5, h: 2 })).toBe(false);
    expect(allCells({ cols: 5, rows: 4 }).size).toBe(20);
  });

  it('keys and rect text round trip; bad text is refused', () => {
    expect(parseCellKey(cellKey(3, 7))).toEqual({ c: 3, r: 7 });
    expect(decodeRect(encodeRect({ c: 1, r: 2, w: 3, h: 4 }))).toEqual({ c: 1, r: 2, w: 3, h: 4 });
    for (const bad of ['', '1,2,3', '1,2,0,4', 'a,b,c,d', '1,2,3,4,5', '-1,0,2,2']) expect(decodeRect(bad), bad).toBeNull();
  });

  it('overlap is symmetric and agrees with a cell-by-cell oracle (500 random pairs)', () => {
    const r = createSeededRandom(5);
    const rect = (): Rect => ({ c: Math.floor(r() * 6), r: Math.floor(r() * 6), w: 1 + Math.floor(r() * 4), h: 1 + Math.floor(r() * 4) });
    for (let i = 0; i < 500; i += 1) {
      const a = rect();
      const b = rect();
      const oracle = rectKeys(a).some((key) => rectKeys(b).includes(key));
      expect(rectsOverlap(a, b)).toBe(oracle);
      expect(rectsOverlap(b, a)).toBe(oracle);
    }
  });
});

describe('regions: components, boundary, holes, outline', () => {
  it('area invariance: moving, mirroring and turning a region keeps its area, boundary and component count', () => {
    const r = createSeededRandom(9);
    for (let i = 0; i < 300; i += 1) {
      const rects: Rect[] = [
        { c: 0, r: 0, w: 2 + Math.floor(r() * 4), h: 1 + Math.floor(r() * 3) },
        { c: 0, r: 0, w: 1 + Math.floor(r() * 3), h: 2 + Math.floor(r() * 4) },
      ];
      const shape = unionOfRects(rects);
      const moved = translateCells(shape, 5, 3);
      const turned = new Set([...shape].map((key) => cellKey(parseCellKey(key).r, parseCellKey(key).c)));
      for (const other of [moved, turned, normalizeCells(moved)]) {
        expect(other.size).toBe(shape.size);
        expect(boundaryLength(other)).toBe(boundaryLength(shape));
        expect(connectedComponents(other).length).toBe(connectedComponents(shape).length);
      }
      expect(shape.size).toBe(bruteArea(rects));
    }
  });

  it('connected components share a side (corner contact is not enough); oracle: union-find', () => {
    const diagonal = new Set([cellKey(0, 0), cellKey(1, 1)]);
    expect(connectedComponents(diagonal)).toHaveLength(2);
    expect(connectedComponents(L)).toHaveLength(1);
    const r = createSeededRandom(21);
    for (let trial = 0; trial < 200; trial += 1) {
      const cells = new Set<string>();
      for (let i = 0; i < 10; i += 1) cells.add(cellKey(Math.floor(r() * 5), Math.floor(r() * 5)));
      const parent = new Map([...cells].map((key) => [key, key]));
      const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
      for (const a of cells) for (const b of cells) if (Math.abs(parseCellKey(a).c - parseCellKey(b).c) + Math.abs(parseCellKey(a).r - parseCellKey(b).r) === 1) parent.set(find(a), find(b));
      const roots = new Set([...cells].map(find));
      expect(connectedComponents(cells).length).toBe(roots.size);
      expect(connectedComponents(cells).reduce((n, part) => n + part.size, 0)).toBe(cells.size);
    }
  });

  it('exposed edges: 4n minus 2 per touching pair; rectangle w x h has 2(w+h)', () => {
    for (let w = 1; w <= 6; w += 1) for (let h = 1; h <= 6; h += 1) expect(boundaryLength(set({ c: 0, r: 0, w, h }))).toBe(2 * (w + h));
    const cells = [...L];
    let touching = 0;
    for (const a of cells) for (const b of cells) if (a < b && Math.abs(parseCellKey(a).c - parseCellKey(b).c) + Math.abs(parseCellKey(a).r - parseCellKey(b).r) === 1) touching += 1;
    expect(exposedEdges(L).length).toBe(4 * L.size - 2 * touching);
    expect(boundarySegments(L).reduce((sum, s) => sum + s.length, 0)).toBe(exposedEdges(L).length);
  });

  it('holes: a ring has one; a U shape has none; the hole cells are exactly the enclosed ones', () => {
    const ring = new Set(rectKeys({ c: 0, r: 0, w: 4, h: 4 }));
    ring.delete(cellKey(1, 1));
    ring.delete(cellKey(2, 1));
    expect([...holesOf(ring)].sort()).toEqual([cellKey(1, 1), cellKey(2, 1)]);
    const u = set({ c: 0, r: 0, w: 4, h: 1 }, { c: 0, r: 1, w: 1, h: 2 }, { c: 3, r: 1, w: 1, h: 2 });
    expect(holesOf(u).size).toBe(0);
    expect(holesOf(new Set()).size).toBe(0);
    expect(isRectangleRegion(ring)).toBe(false);
    expect(isRectangleRegion(set({ c: 2, r: 2, w: 3, h: 2 }))).toBe(true);
  });

  it('outline and polygon rasterising agree with the Grade 7 composite model (every kind, 200 seeds each)', () => {
    for (const kind of ['L', 'T', 'U', 'step'] as CompositeKind[]) {
      for (let seed = 1; seed <= 200; seed += 1) {
        const shape = compositeShape(createSeededRandom(seed * 13 + kind.length), kind);
        const cells = cellsOfPolygon(shape.pts);
        expect(cells.size, `${kind}#${seed} area`).toBe(shape.area);
        expect(connectedComponents(cells)).toHaveLength(1);
        expect(boundaryLength(cells), `${kind}#${seed} perimeter`).toBe(shape.perimeter);
        const outline = outlineOf(cells)!;
        expect(Math.abs(shoelace2(outline)) / 2).toBe(polygonArea(shape.pts));
        expect(perimeterOf(outline)).toBe(shape.perimeter);
        expect(outline.length).toBe(shape.pts.length);
        expect(boundingBox(cells)).toMatchObject({ w: shape.width, h: shape.height });
      }
    }
  });
});

describe('partitions: any disjoint rectangles that cover exactly the target are accepted', () => {
  it('accepts both L cuts and rejects overlap, gaps and rectangles outside the shape', () => {
    const horizontal: Rect[] = [{ c: 0, r: 0, w: 4, h: 2 }, { c: 0, r: 2, w: 2, h: 2 }];
    const vertical: Rect[] = [{ c: 0, r: 0, w: 2, h: 4 }, { c: 2, r: 0, w: 2, h: 2 }];
    expect(verifyPartition(L, horizontal).ok).toBe(true);
    expect(verifyPartition(L, vertical).ok).toBe(true);
    expect(verifyPartition(L, [...horizontal].reverse()).ok).toBe(true);
    expect(verifyPartition(L, [{ c: 0, r: 0, w: 4, h: 2 }, { c: 0, r: 1, w: 2, h: 3 }]).problem).toBe('overlap');
    expect(verifyPartition(L, [{ c: 0, r: 0, w: 4, h: 2 }]).problem).toBe('gap');
    expect(verifyPartition(L, [{ c: 0, r: 0, w: 4, h: 4 }]).problem).toBe('outside');
    expect(verifyPartition(L, []).problem).toBe('empty');
    expect(verifyPartition(L, [{ c: 0, r: 0, w: 0, h: 2 }]).problem).toBe('badRect');
    // a doubled-up cell is an overlap even when everything is covered
    const dup = verifyPartition(L, [...horizontal, { c: 0, r: 0, w: 1, h: 1 }]);
    expect(dup.problem).toBe('overlap');
    expect(dup.overlapping).toEqual([cellKey(0, 0)]);
  });

  it('enumerates every partition: an L has 2 into two rectangles; oracle by subset search', () => {
    expect(enumeratePartitions(L, 2).map(partitionSignature).sort()).toHaveLength(2);
    // brute force: every set of the shape's sub-rectangles that is disjoint and covers it
    const small = set({ c: 0, r: 0, w: 3, h: 1 }, { c: 0, r: 1, w: 1, h: 2 });
    const subRects: Rect[] = [];
    for (const key of small) {
      const { c, r } = parseCellKey(key);
      for (let w = 1; w <= 4; w += 1) for (let h = 1; h <= 4; h += 1) if (rectKeys({ c, r, w, h }).every((k) => small.has(k))) subRects.push({ c, r, w, h });
    }
    expect(subRects.length).toBeLessThan(20);
    let brute = 0;
    for (let mask = 1; mask < 1 << subRects.length; mask += 1) {
      const chosen = subRects.filter((_, i) => mask & (1 << i));
      if (verifyPartition(small, chosen).ok) brute += 1;
    }
    expect(brute).toBeGreaterThan(2);
    expect(enumeratePartitions(small, 99)).toHaveLength(brute);
    expect(fewestRectangles(L)).toBe(2);
    expect(fewestRectangles(set({ c: 0, r: 0, w: 3, h: 3 }))).toBe(1);
    const u = set({ c: 0, r: 0, w: 5, h: 2 }, { c: 0, r: 2, w: 1, h: 2 }, { c: 4, r: 2, w: 1, h: 2 });
    expect(fewestRectangles(u)).toBe(3);
  });
});

describe('selection, locked cells, drawing, undo and reset', () => {
  const model = makeModel({ cols: 4, rows: 3 }, [cellKey(1, 1)]);

  it('toggle, locked and out-of-bounds cells, undo and reset', () => {
    let s = emptySelection();
    s = toggleCell(model, s, { c: 0, r: 0 });
    s = toggleCell(model, s, { c: 2, r: 2 });
    expect([...s.selected].sort()).toEqual([cellKey(0, 0), cellKey(2, 2)]);
    s = toggleCell(model, s, { c: 1, r: 1 });
    expect(s.selected.size).toBe(2);
    s = toggleCell(model, s, { c: 9, r: 0 });
    s = toggleCell(model, s, { c: -1, r: 0 });
    expect(s.selected.size).toBe(2);
    s = toggleCell(model, s, { c: 0, r: 0 });
    expect(s.selected.size).toBe(1);
    s = undoSelection(s);
    expect(s.selected.size).toBe(2);
    s = resetSelection(s);
    expect(s.selected.size).toBe(0);
    s = undoSelection(s);
    expect(s.selected.size).toBe(2);
    expect(undoSelection(emptySelection()).selected.size).toBe(0);
    const filled = selectRect(model, emptySelection(), { c: 0, r: 0, w: 2, h: 2 });
    expect(filled.selected.size).toBe(3);
    expect(selectRect(model, emptySelection(), { c: 3, r: 0, w: 3, h: 1 }).selected.size).toBe(0);
  });

  it('two taps make a rectangle, in any corner order; locked and outside taps are refused', () => {
    let d = emptyDraw();
    let step = tapToDraw(model, d, 'a', { c: 3, r: 2 });
    expect(step.state.anchor).toEqual({ c: 3, r: 2 });
    step = tapToDraw(model, step.state, 'a', { c: 2, r: 0 });
    expect(step.made).toEqual({ c: 2, r: 0, w: 2, h: 3 });
    d = step.state;
    expect(d.rects.a).toEqual({ c: 2, r: 0, w: 2, h: 3 });
    expect(d.anchor).toBeNull();
    // a rectangle over the locked cell is refused
    let refused = tapToDraw(model, d, 'b', { c: 0, r: 0 });
    refused = tapToDraw(model, refused.state, 'b', { c: 2, r: 2 });
    expect(refused.error).toBe('locked');
    expect(refused.state.rects.b).toBeUndefined();
    expect(tapToDraw(model, d, 'b', { c: 1, r: 1 }).error).toBe('locked');
    expect(tapToDraw(model, d, 'b', { c: 4, r: 0 }).error).toBe('outside');
    // a one-cell rectangle: tap the same cell twice
    const one = tapToDraw(model, tapToDraw(model, d, 'b', { c: 0, r: 2 }).state, 'b', { c: 0, r: 2 });
    expect(one.made).toEqual({ c: 0, r: 2, w: 1, h: 1 });
    // redrawing a slot replaces its rectangle; undo restores it; reset empties everything
    const again = tapToDraw(model, tapToDraw(model, d, 'a', { c: 0, r: 0 }).state, 'a', { c: 0, r: 0 }).state;
    expect(again.rects.a).toEqual({ c: 0, r: 0, w: 1, h: 1 });
    expect(undoDraw(again).rects.a).toEqual({ c: 2, r: 0, w: 2, h: 3 });
    expect(Object.keys(resetDraw(again).rects)).toHaveLength(0);
    expect(undoDraw(resetDraw(again)).rects.a).toBeDefined();
    expect(removeRect(again, 'a').rects.a).toBeUndefined();
    // undo drops a pending corner first
    expect(undoDraw(tapToDraw(model, d, 'b', { c: 0, r: 0 }).state).anchor).toBeNull();
  });
});

const spec = (rooms: ChallengeSpec['rooms'], extra: Partial<ChallengeSpec> = {}): ChallengeSpec => ({
  grid: { cols: 6, rows: 4 },
  locked: [],
  fullCoverage: true,
  rooms,
  ...extra,
});

describe('architect constraints', () => {
  const two = spec([{ id: 'a', name: 'hall', area: 12 }, { id: 'b', name: 'shop', area: 12, square: false }]);

  it('accepts any arrangement that satisfies the rules, not just the generating one', () => {
    const left: Record<string, Rect> = { a: { c: 0, r: 0, w: 3, h: 4 }, b: { c: 3, r: 0, w: 3, h: 4 } };
    const swapped: Record<string, Rect> = { b: left.a, a: left.b };
    const rows: Record<string, Rect> = { a: { c: 0, r: 0, w: 6, h: 2 }, b: { c: 0, r: 2, w: 6, h: 2 } };
    for (const plan of [left, swapped, rows]) expect(validatePlan(two, plan).ok).toBe(true);
  });

  it('reports overlap, wrong area, gaps, rooms outside the grid, missing rooms and locked squares', () => {
    expect(validatePlan(two, { a: { c: 0, r: 0, w: 3, h: 4 }, b: { c: 2, r: 0, w: 3, h: 4 } }).issues.a).toContain('overlap');
    expect(validatePlan(two, { a: { c: 0, r: 0, w: 3, h: 4 }, b: { c: 3, r: 0, w: 2, h: 6 } }).issues.b).toContain('outside');
    expect(validatePlan(two, { a: { c: 0, r: 0, w: 2, h: 4 }, b: { c: 3, r: 0, w: 3, h: 4 } }).issues.a).toContain('area');
    const gap = validatePlan(two, { a: { c: 0, r: 0, w: 3, h: 4 }, b: { c: 3, r: 0, w: 4, h: 3 } });
    expect(gap.ok).toBe(false);
    const missing = validatePlan(two, { a: { c: 0, r: 0, w: 3, h: 4 } });
    expect(missing.issues.b).toEqual(['missing']);
    expect(missing.ok).toBe(false);
    const withLock = spec([{ id: 'a', name: 'hall', area: 8 }], { locked: rectKeys({ c: 4, r: 0, w: 2, h: 2 }), fullCoverage: false });
    expect(validatePlan(withLock, { a: { c: 3, r: 0, w: 2, h: 4 } }).issues.a).toContain('onLocked');
    expect(validatePlan(withLock, { a: { c: 0, r: 0, w: 2, h: 4 } }).ok).toBe(true);
  });

  it('full coverage is only required when asked for', () => {
    const lone = spec([{ id: 'a', name: 'hall', area: 6 }], { fullCoverage: false });
    expect(validatePlan(lone, { a: { c: 0, r: 0, w: 3, h: 2 } }).ok).toBe(true);
    expect(validatePlan({ ...lone, fullCoverage: true }, { a: { c: 0, r: 0, w: 3, h: 2 } }).ok).toBe(false);
  });

  it('square, side and same-area constraints', () => {
    const rules = spec(
      [
        { id: 'a', name: 'cinema', area: 16, square: true },
        { id: 'b', name: 'library', side: 4 },
        { id: 'c', name: 'shop', equalTo: 'a' },
      ],
      { grid: { cols: 12, rows: 4 }, fullCoverage: true },
    );
    const good: Record<string, Rect> = { a: { c: 0, r: 0, w: 4, h: 4 }, b: { c: 4, r: 0, w: 4, h: 4 }, c: { c: 8, r: 0, w: 4, h: 4 } };
    expect(validatePlan(rules, good).ok).toBe(true);
    expect(validatePlan(rules, { ...good, a: { c: 0, r: 0, w: 8, h: 2 } }).issues.a).toContain('notSquare');
    expect(validatePlan(rules, { ...good, b: { c: 4, r: 0, w: 3, h: 3 } }).issues.b).toContain('side');
    expect(validatePlan(rules, { ...good, c: { c: 8, r: 0, w: 2, h: 4 } }).issues.c).toContain('notEqual');
    expect(solveChallenge(rules, 1000).every((plan) => validatePlan(rules, plan).ok)).toBe(true);
  });

  it('plans round trip through their encoding and bad text is dropped', () => {
    const plan = { a: { c: 0, r: 0, w: 3, h: 4 }, b: { c: 3, r: 0, w: 3, h: 4 } };
    expect(decodePlan(encodePlan(plan), ['a', 'b'])).toEqual(plan);
    expect(decodePlan('z:0,0,1,1;a:oops;b:1,1,0,3;;::', ['a', 'b'])).toEqual({});
    expect(decodePlan('\u0000', ['a'])).toEqual({});
  });
});

describe('feasibility: the generator and the exhaustive solver', () => {
  it('the 18 x 10 model plan: 180 squares, the stated areas, feasible, and its witness validates', () => {
    expect(GRAND_PLAN.grid.cols * GRAND_PLAN.grid.rows).toBe(180);
    const areas = Object.fromEntries(Object.entries(GRAND_WITNESS).map(([id, rect]) => [id, rectArea(rect)]));
    expect(areas).toMatchObject({ hall: 60, cinema: 36, library: 40, services: 12 });
    expect(areas.studio1 + areas.studio2).toBe(180 - 60 - 36 - 40 - 12);
    expect(validatePlan(GRAND_PLAN, GRAND_WITNESS).ok).toBe(true);
    const solutions = solveChallenge(GRAND_PLAN, 50);
    expect(solutions.length).toBeGreaterThan(1);
    for (const plan of solutions) expect(validatePlan(GRAND_PLAN, plan).ok).toBe(true);
    // the witness is not special: a mirrored plan is accepted too
    const mirrored = Object.fromEntries(Object.entries(GRAND_WITNESS).map(([id, r]) => [id, { ...r, c: 18 - r.c - r.w }]));
    expect(validatePlan(GRAND_PLAN, mirrored).ok).toBe(true);
  });

  it('an infeasible challenge is detected (areas that cannot tile the grid)', () => {
    const impossible = spec([{ id: 'a', name: 'hall', area: 13 }, { id: 'b', name: 'shop', area: 11 }]);
    expect(isFeasible(impossible)).toBe(false);
    const tooBig = spec([{ id: 'a', name: 'hall', area: 20 }, { id: 'b', name: 'shop', area: 4 }]);
    expect(isFeasible(tooBig)).toBe(true);
    const squareFails = spec([{ id: 'a', name: 'hall', area: 12, square: true }, { id: 'b', name: 'shop', area: 12 }]);
    expect(isFeasible(squareFails)).toBe(false);
  });

  it('solver matches a plain brute-force count on small challenges', () => {
    const small = spec([{ id: 'a', name: 'hall', area: 4 }, { id: 'b', name: 'shop', area: 4, square: true }], { grid: { cols: 4, rows: 2 }, fullCoverage: true });
    const all: Rect[] = [];
    for (let w = 1; w <= 4; w += 1) for (let h = 1; h <= 2; h += 1) for (let r = 0; r + h <= 2; r += 1) for (let c = 0; c + w <= 4; c += 1) all.push({ c, r, w, h });
    let brute = 0;
    for (const ra of all) for (const rb of all) if (validatePlan(small, { a: ra, b: rb }).ok) brute += 1;
    expect(solveChallenge(small, 100000)).toHaveLength(brute);
    expect(brute).toBeGreaterThan(0);
  });

  it('guillotine partitions cover the grid exactly with the requested number of pieces', () => {
    const r = createSeededRandom(3);
    for (let i = 0; i < 300; i += 1) {
      const whole: Rect = { c: 0, r: 0, w: 5 + Math.floor(r() * 8), h: 4 + Math.floor(r() * 5) };
      const parts = 2 + Math.floor(r() * 4);
      const pieces = guillotinePartition(r, whole, parts);
      if (!pieces) continue;
      expect(pieces).toHaveLength(parts);
      expect(verifyPartition(unionOfRects([whole]), pieces).ok).toBe(true);
    }
  });

  it('generated challenges over thousands of seeds: feasible by construction, rules satisfied by the witness, tiers get harder', () => {
    const sizes = { basic: [] as number[], intermediate: [] as number[], advanced: [] as number[] };
    for (const tier of ['basic', 'intermediate', 'advanced'] as const) {
      for (let seed = 1; seed <= 1200; seed += 1) {
        const { spec: challenge, witness } = generateChallenge(createSeededRandom(seed), tier);
        const report = validatePlan(challenge, witness);
        expect(report.ok, `${tier}#${seed}`).toBe(true);
        expect(report.uncovered).toHaveLength(0);
        expect(new Set(challenge.rooms.map((room) => room.name)).size).toBe(challenge.rooms.length);
        for (const room of challenge.rooms) expect(room.area !== undefined || room.equalTo !== undefined).toBe(true);
        // rooms and locked squares exactly tile the grid
        const everything = [...Object.values(witness).flatMap(rectKeys), ...challenge.locked];
        expect(new Set(everything).size).toBe(everything.length);
        expect(everything.length).toBe(challenge.grid.cols * challenge.grid.rows);
        if (seed <= 60) expect(isFeasible(challenge), `${tier}#${seed} solver`).toBe(true);
        sizes[tier].push(challenge.rooms.length);
      }
    }
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    expect(mean(sizes.basic)).toBeLessThan(mean(sizes.intermediate));
    expect(mean(sizes.intermediate)).toBeLessThan(mean(sizes.advanced));
    expect(Math.max(...sizes.basic)).toBeLessThanOrEqual(3);
  });
});

describe('unit labels and bounds of figure helpers', () => {
  it('side length labels sit outside every boundary segment and equal the segment length', async () => {
    const { sideLengthTexts } = await import('../figure');
    const texts = sideLengthTexts(L);
    expect(texts.map((t) => t.text).sort()).toEqual(['2', '2', '2', '2', '4', '4'].sort());
    expect(sideLengthTexts(L, ' cm').every((t) => t.text.endsWith(' cm'))).toBe(true);
    expect(allCells({ cols: 3, rows: 3 }).has(cellKey(3, 0))).toBe(false);
  });
});
