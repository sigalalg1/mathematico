import { describe, expect, it } from 'vitest';
import {
  boundaryEdgeKeys,
  boundaryLength,
  cellKey,
  checkShape,
  connectedComponents,
  connectedShapes,
  decodeCells,
  encodeCells,
  exposedEdges,
  holeBoundaryLength,
  holesOf,
  incidentEdgeKeys,
  maxAreaForPerimeter,
  minPerimeterForArea,
  outerBoundaryLength,
  parseCellKey,
  parseEdgeKey,
  possiblePerimeters,
  rectKeys,
  rectanglePerimeter,
  rectanglesWithArea,
  rectanglesWithPerimeter,
  shapeFacts,
  shapesMatching,
  translateCells,
  unionOfRects,
  type CellSet,
} from '../index';
import { createSeededRandom } from '../../../utils/seededRandom';

// ------------------------------------------------------------------ independent oracle

/**
 * Perimeter by sweeping every unit grid segment: a segment is on the boundary when exactly one of the two
 * cells it separates is in the shape. No use of `exposedEdges`, so the two methods check each other.
 */
function sweepPerimeter(cells: CellSet): number {
  const pts = [...cells].map(parseCellKey);
  if (pts.length === 0) return 0;
  const minC = Math.min(...pts.map((p) => p.c)) - 1;
  const maxC = Math.max(...pts.map((p) => p.c)) + 1;
  const minR = Math.min(...pts.map((p) => p.r)) - 1;
  const maxR = Math.max(...pts.map((p) => p.r)) + 1;
  let total = 0;
  for (let r = minR; r <= maxR; r += 1) {
    for (let c = minC; c <= maxC; c += 1) {
      const here = cells.has(cellKey(c, r));
      if (here !== cells.has(cellKey(c + 1, r))) total += 1; // vertical segment between (c,r) and (c+1,r)
      if (here !== cells.has(cellKey(c, r + 1))) total += 1; // horizontal segment between (c,r) and (c,r+1)
    }
  }
  return total;
}

/** 4n minus twice the number of touching pairs. */
function pairPerimeter(cells: CellSet): number {
  let touching = 0;
  for (const key of cells) {
    const { c, r } = parseCellKey(key);
    if (cells.has(cellKey(c + 1, r))) touching += 1;
    if (cells.has(cellKey(c, r + 1))) touching += 1;
  }
  return 4 * cells.size - 2 * touching;
}

const cellsOf = (...keys: string[]): Set<string> => new Set(keys);
const transform = (cells: CellSet, f: (c: number, r: number) => [number, number]): Set<string> =>
  new Set([...cells].map(parseCellKey).map(({ c, r }) => cellKey(...f(c, r))));

function randomCells(random: () => number, size: number, box: number): Set<string> {
  const out = new Set<string>();
  while (out.size < size) out.add(cellKey(Math.floor(random() * box), Math.floor(random() * box)));
  return out;
}

describe('perimeter from exposed edges', () => {
  it('single cell, a domino, a bar, a square, a plus', () => {
    expect(boundaryLength(cellsOf('0,0'))).toBe(4);
    expect(boundaryLength(cellsOf('0,0', '1,0'))).toBe(6);
    expect(boundaryLength(unionOfRects([{ c: 0, r: 0, w: 5, h: 1 }]))).toBe(12);
    expect(boundaryLength(unionOfRects([{ c: 0, r: 0, w: 3, h: 3 }]))).toBe(12);
    expect(boundaryLength(cellsOf('1,0', '0,1', '1,1', '2,1', '1,2'))).toBe(12);
  });

  it('a shared edge is not on the boundary: two squares side by side have 6, not 8', () => {
    expect(boundaryLength(cellsOf('0,0', '1,0'))).toBe(2 * 4 - 2);
  });

  it('matches the sweep oracle and the touching-pairs formula on 1,500 random shapes (connected or not)', () => {
    const random = createSeededRandom(2024);
    for (let i = 0; i < 1500; i += 1) {
      const cells = randomCells(random, 1 + Math.floor(random() * 14), 6);
      expect(boundaryLength(cells)).toBe(sweepPerimeter(cells));
      expect(boundaryLength(cells)).toBe(pairPerimeter(cells));
      expect(exposedEdges(cells)).toHaveLength(boundaryLength(cells));
    }
  });

  it('is the same after moving, mirroring and turning', () => {
    const random = createSeededRandom(5);
    for (let i = 0; i < 300; i += 1) {
      const cells = randomCells(random, 2 + Math.floor(random() * 10), 6);
      const p = boundaryLength(cells);
      expect(boundaryLength(translateCells(cells, 3, 7))).toBe(p);
      expect(boundaryLength(transform(cells, (c, r) => [-c, r]))).toBe(p);
      expect(boundaryLength(transform(cells, (c, r) => [r, -c]))).toBe(p);
      expect(boundaryLength(transform(cells, (c, r) => [r, c]))).toBe(p);
    }
  });

  it('rectangles: 2 x (w + h), turned rectangles agree', () => {
    for (let w = 1; w <= 12; w += 1) {
      for (let h = 1; h <= 12; h += 1) {
        const cells = unionOfRects([{ c: 2, r: 3, w, h }]);
        expect(boundaryLength(cells)).toBe(rectanglePerimeter(w, h));
        expect(boundaryLength(cells)).toBe(boundaryLength(unionOfRects([{ c: 0, r: 0, w: h, h: w }])));
      }
    }
  });

  it('concave outlines: the bounding box gives a different (wrong) answer for a U, an S and a comb', () => {
    const u = unionOfRects([{ c: 0, r: 0, w: 5, h: 3 }]);
    for (const key of rectKeys({ c: 1, r: 0, w: 3, h: 2 })) u.delete(key); // a notch cut into the top
    const facts = shapeFacts(u);
    expect(facts.perimeter).toBe(2 * (5 + 3) + 2 * 2); // the notch adds both its walls
    expect(facts.boundingBoxPerimeter).toBe(16);
    expect(facts.perimeter).not.toBe(facts.boundingBoxPerimeter);
    const comb = cellsOf('0,0', '2,0', '4,0', '0,1', '1,1', '2,1', '3,1', '4,1');
    expect(shapeFacts(comb).perimeter).toBe(sweepPerimeter(comb));
    expect(shapeFacts(comb).perimeter).toBeGreaterThan(shapeFacts(comb).boundingBoxPerimeter);
    // an L-shape happens to agree with its bounding box: convex in both directions
    const l = unionOfRects([{ c: 0, r: 0, w: 4, h: 1 }, { c: 0, r: 1, w: 1, h: 3 }]);
    expect(shapeFacts(l).perimeter).toBe(shapeFacts(l).boundingBoxPerimeter);
  });
});

describe('outer boundary, hole boundary, edge keys', () => {
  const ring = unionOfRects([{ c: 0, r: 0, w: 3, h: 3 }]);
  ring.delete('1,1');
  const wide = unionOfRects([{ c: 0, r: 0, w: 5, h: 4 }]);
  wide.delete('1,1');
  wide.delete('2,1');

  it('a 3 x 3 block with its centre removed: 16 edges in all, 12 outside, 4 around the hole', () => {
    expect(holesOf(ring)).toEqual(new Set(['1,1']));
    expect(boundaryLength(ring)).toBe(16);
    expect(outerBoundaryLength(ring)).toBe(12);
    expect(holeBoundaryLength(ring)).toBe(4);
  });

  it('a 2 x 1 hole in a 5 x 4 block', () => {
    expect(outerBoundaryLength(wide)).toBe(18);
    expect(holeBoundaryLength(wide)).toBe(6);
  });

  it('a shape with no hole has no hole boundary, and a notch open to the outside is not a hole', () => {
    expect(holeBoundaryLength(cellsOf('0,0', '1,0', '2,0'))).toBe(0);
    const c = unionOfRects([{ c: 0, r: 0, w: 3, h: 3 }]);
    c.delete('1,1');
    c.delete('2,1');
    expect(holesOf(c).size).toBe(0);
    expect(holeBoundaryLength(c)).toBe(0);
    expect(outerBoundaryLength(c)).toBe(boundaryLength(c));
  });

  it('on random shapes: outer + holes = all, and edge-key sets have the same sizes', () => {
    const random = createSeededRandom(77);
    for (let i = 0; i < 600; i += 1) {
      const cells = randomCells(random, 3 + Math.floor(random() * 14), 5);
      expect(outerBoundaryLength(cells) + holeBoundaryLength(cells)).toBe(boundaryLength(cells));
      expect(boundaryEdgeKeys(cells, 'all').size).toBe(boundaryLength(cells));
      expect(boundaryEdgeKeys(cells, 'outer').size).toBe(outerBoundaryLength(cells));
      expect(boundaryEdgeKeys(cells, 'holes').size).toBe(holeBoundaryLength(cells));
      for (const key of boundaryEdgeKeys(cells, 'all')) expect(incidentEdgeKeys(cells).has(key)).toBe(true);
    }
  });

  it('edge keys: an edge shared by two cells has one key and is not on the boundary', () => {
    const domino = cellsOf('0,0', '1,0');
    const keys = boundaryEdgeKeys(domino);
    expect(keys.size).toBe(6);
    expect(keys.has('v:1,0')).toBe(false); // the shared side
    expect(incidentEdgeKeys(domino).has('v:1,0')).toBe(true);
    expect(parseEdgeKey('h:3,4')).toEqual({ horizontal: true, x: 3, y: 4 });
    expect(parseEdgeKey('x:3,4')).toBeNull();
  });
});

describe('shape rules', () => {
  const ring = unionOfRects([{ c: 0, r: 0, w: 3, h: 3 }]);
  ring.delete('1,1');
  const apart = cellsOf('0,0', '3,3');

  it('reports every reason, and accepts a good shape', () => {
    expect(checkShape(cellsOf('0,0', '1,0', '2,0'), { area: 3, perimeter: 8 })).toEqual([]);
    expect(checkShape(cellsOf('0,0', '1,0', '2,0'), { area: 4, perimeter: 8 })).toEqual(['area']);
    expect(checkShape(cellsOf('0,0', '1,0', '2,0'), { area: 3, perimeter: 10 })).toEqual(['perimeter']);
    expect(checkShape(new Set(), { area: 3 })).toEqual(['empty']);
  });

  it('rejects a disconnected shape and a shape with a hole unless the task allows them', () => {
    expect(checkShape(apart, { area: 2, perimeter: 8 })).toEqual(['disconnected']);
    expect(checkShape(apart, { area: 2, perimeter: 8, connected: false })).toEqual([]);
    expect(checkShape(ring, { area: 8 })).toEqual(['holes']);
    expect(checkShape(ring, { area: 8, allowHoles: true, perimeter: 16 })).toEqual([]);
    expect(checkShape(ring, { area: 8, allowHoles: true, perimeter: 12, scope: 'outer' })).toEqual([]);
    expect(checkShape(ring, { area: 8, allowHoles: true, perimeter: 12 })).toEqual(['perimeter']);
  });

  it('squares touching only at a corner are two pieces', () => {
    expect(connectedComponents(cellsOf('0,0', '1,1'))).toHaveLength(2);
    expect(checkShape(cellsOf('0,0', '1,1'), { area: 2 })).toEqual(['disconnected']);
  });

  it('encodes and decodes cells', () => {
    const cells = cellsOf('2,1', '0,0', '1,0');
    expect(encodeCells(cells)).toBe('0,0;1,0;2,1');
    expect(decodeCells(encodeCells(cells))).toEqual(cells);
    expect(decodeCells('')).toEqual(new Set());
    expect(decodeCells('a,b')).toBeNull();
    expect(decodeCells('1,2;x')).toBeNull();
  });
});

describe('connected shapes: exact enumeration', () => {
  it('fixed polyomino counts 1, 2, 6, 19, 63, 216, 760, 2725', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => connectedShapes(n).length)).toEqual([1, 2, 6, 19, 63, 216, 760, 2725]);
  });

  it('agrees with a brute-force search over every subset of a box (n up to 5)', () => {
    for (let n = 1; n <= 5; n += 1) {
      const side = n;
      const all: string[] = [];
      for (let r = 0; r < side; r += 1) for (let c = 0; c < side; c += 1) all.push(cellKey(c, r));
      const found = new Set<string>();
      const pick = (start: number, chosen: string[]) => {
        if (chosen.length === n) {
          const set = new Set(chosen);
          if (connectedComponents(set).length === 1) {
            const pts = chosen.map(parseCellKey);
            const c0 = Math.min(...pts.map((p) => p.c));
            const r0 = Math.min(...pts.map((p) => p.r));
            found.add(encodeCells(translateCells(set, -c0, -r0)));
          }
          return;
        }
        for (let i = start; i < all.length; i += 1) pick(i + 1, [...chosen, all[i]]);
      };
      pick(0, []);
      expect(new Set(connectedShapes(n).map((shape) => encodeCells(shape)))).toEqual(found);
    }
  });

  it('possible perimeters for n squares (holes excluded) are every even number from the compact minimum to 2n + 2', () => {
    for (let n = 1; n <= 8; n += 1) {
      const seen = new Set<number>();
      for (const shape of connectedShapes(n)) {
        const cells = new Set(shape);
        if (holesOf(cells).size === 0) seen.add(boundaryLength(cells));
      }
      expect([...seen].sort((a, b) => a - b)).toEqual(possiblePerimeters(n));
      expect(Math.max(...seen)).toBe(2 * n + 2);
      expect(Math.min(...seen)).toBe(minPerimeterForArea(n));
    }
  });

  it('every perimeter of a connected shape is even (also with holes)', () => {
    for (let n = 1; n <= 8; n += 1) for (const shape of connectedShapes(n)) expect(boundaryLength(new Set(shape)) % 2).toBe(0);
  });

  it('shapesMatching: of the 19 shapes of 4 squares one (the 2 x 2 square) has perimeter 8, the other 18 have 10, none has 12', () => {
    expect(shapesMatching({ area: 4, perimeter: 8 })).toHaveLength(1);
    expect(shapesMatching({ area: 4, perimeter: 10 })).toHaveLength(18);
    expect(shapesMatching({ area: 4, perimeter: 12 })).toHaveLength(0);
  });

  it('impossible combinations have no shape: odd perimeters, too small, too large', () => {
    expect(shapesMatching({ area: 5, perimeter: 11 })).toHaveLength(0);
    expect(shapesMatching({ area: 6, perimeter: 8 })).toHaveLength(0);
    expect(shapesMatching({ area: 4, perimeter: 14 })).toHaveLength(0);
    expect(shapesMatching({ area: 1, perimeter: 4 })).toHaveLength(1);
  });
});

describe('rectangles with whole-number sides', () => {
  it('area 12 gives 1 x 12, 2 x 6, 3 x 4 with perimeters 26, 16, 14', () => {
    const dims = rectanglesWithArea(12);
    expect(dims).toEqual([{ a: 1, b: 12 }, { a: 2, b: 6 }, { a: 3, b: 4 }]);
    expect(dims.map(({ a, b }) => rectanglePerimeter(a, b))).toEqual([26, 16, 14]);
  });

  it('perimeter 20 gives 1 x 9, 2 x 8, 3 x 7, 4 x 6, 5 x 5', () => {
    expect(rectanglesWithPerimeter(20)).toEqual([{ a: 1, b: 9 }, { a: 2, b: 8 }, { a: 3, b: 7 }, { a: 4, b: 6 }, { a: 5, b: 5 }]);
  });

  it('a square of perimeter 28 has side 7 and area 49', () => {
    const squares = rectanglesWithPerimeter(28).filter(({ a, b }) => a === b);
    expect(squares).toEqual([{ a: 7, b: 7 }]);
    expect(squares[0].a * squares[0].b).toBe(49);
  });

  it('matches a brute-force loop over every pair of sides, for areas and perimeters up to 100', () => {
    for (let n = 1; n <= 100; n += 1) {
      const byArea = new Set<string>();
      for (let w = 1; w <= 100; w += 1) for (let h = 1; h <= 100; h += 1) if (w * h === n) byArea.add(`${Math.min(w, h)}x${Math.max(w, h)}`);
      expect(new Set(rectanglesWithArea(n).map(({ a, b }) => `${a}x${b}`))).toEqual(byArea);
      const byPerimeter = new Set<string>();
      for (let w = 1; w <= 100; w += 1) for (let h = 1; h <= 100; h += 1) if (2 * (w + h) === n) byPerimeter.add(`${Math.min(w, h)}x${Math.max(w, h)}`);
      expect(new Set(rectanglesWithPerimeter(n).map(({ a, b }) => `${a}x${b}`))).toEqual(byPerimeter);
    }
  });

  it('a side bound removes the rectangles that are too long, and keeps turned ones as one', () => {
    expect(rectanglesWithArea(24, 6)).toEqual([{ a: 4, b: 6 }]);
    expect(rectanglesWithArea(24, 8)).toEqual([{ a: 3, b: 8 }, { a: 4, b: 6 }]);
    expect(rectanglesWithPerimeter(20, 7)).toEqual([{ a: 3, b: 7 }, { a: 4, b: 6 }, { a: 5, b: 5 }]);
  });

  it('the largest area for a perimeter is the squarest rectangle (brute force)', () => {
    for (let p = 0; p <= 60; p += 1) {
      const best = Math.max(0, ...rectanglesWithPerimeter(p).map(({ a, b }) => a * b));
      expect(maxAreaForPerimeter(p)).toBe(best);
    }
  });

  it('odd perimeters have no rectangle', () => {
    expect(rectanglesWithPerimeter(13)).toEqual([]);
    expect(rectanglesWithPerimeter(2)).toEqual([]);
  });
});
