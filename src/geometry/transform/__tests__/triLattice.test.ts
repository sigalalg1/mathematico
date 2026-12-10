import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../../../utils/seededRandom';
import {
  centerPosition,
  closeTri,
  edgeCenter,
  latticePosition,
  parseTriKey,
  triAll,
  triCorners,
  triFromCorners,
  triKey,
  triOrder,
  triPatternCenter,
  triPolygon,
  triTurnSteps,
  triangleCenter,
  turnPoint,
  turnTri,
  turnTriCells,
  vertexCenter,
  type TriCell,
} from '../triLattice';

const around = (a: number, b: number): Set<string> => {
  // the six small triangles that share the lattice point (a, b)
  const cells: TriCell[] = [
    { a, b, up: true },
    { a: a - 1, b, up: false },
    { a: a - 1, b, up: true },
    { a: a - 1, b: b - 1, up: false },
    { a, b: b - 1, up: true },
    { a, b: b - 1, up: false },
  ];
  return new Set(cells.map(triKey));
};

/** Float oracle: turn the drawing positions with sines and cosines and compare. */
const turnFloat = (p: { x: number; y: number }, c: { x: number; y: number }, steps: number) => {
  const t = (steps * Math.PI) / 3;
  return { x: c.x + (p.x - c.x) * Math.cos(t) - (p.y - c.y) * Math.sin(t), y: c.y + (p.x - c.x) * Math.sin(t) + (p.y - c.y) * Math.cos(t) };
};
const centroidPos = (t: TriCell) => {
  const ps = triPolygon(t);
  return { x: (ps[0].x + ps[1].x + ps[2].x) / 3, y: (ps[0].y + ps[1].y + ps[2].y) / 3 };
};

describe('triangular-grid turns (exact 60 degree lattice maps)', () => {
  it('a triangle is its three corners, and the corners identify it', () => {
    for (let a = -2; a <= 2; a += 1) {
      for (let b = -2; b <= 2; b += 1) {
        for (const up of [true, false]) {
          const cell = { a, b, up };
          expect(triFromCorners(triCorners(cell))).toEqual(cell);
          expect(parseTriKey(triKey(cell))).toEqual(cell);
        }
      }
    }
    expect(triFromCorners([[0, 0], [2, 0], [0, 1]])).toBeNull();
    expect(triFromCorners([[0, 0], [0, 0], [1, 0]])).toBeNull();
  });

  it('six turns of 60 degrees about any centre are the identity, and a turn keeps lattice points on lattice points', () => {
    const centers = [vertexCenter([0, 0]), vertexCenter([1, 2]), triangleCenter({ a: 0, b: 0, up: true }), triangleCenter({ a: 1, b: 0, up: false }), edgeCenter([0, 0], [1, 0]), edgeCenter([0, 0], [0, 1]), edgeCenter([1, 0], [0, 1])];
    for (const center of centers) {
      for (let a = -3; a <= 3; a += 1) {
        for (let b = -3; b <= 3; b += 1) {
          let p: readonly [number, number] | null = [a, b];
          for (let i = 0; i < 6; i += 1) {
            p = p && turnPoint(p, center, 1);
            if (p) expect(Number.isInteger(p[0]) && Number.isInteger(p[1])).toBe(true);
          }
          expect(turnPoint([a, b], center, 6)).toEqual([a, b]);
          expect(turnPoint([a, b], center, 0)).toEqual([a, b]);
        }
      }
    }
  });

  it('matches a floating-point oracle for every lattice point, centre kind and step count', () => {
    const centers = [vertexCenter([0, 0]), triangleCenter({ a: 0, b: 0, up: true }), triangleCenter({ a: 0, b: 0, up: false }), edgeCenter([0, 0], [1, 0]), edgeCenter([1, 0], [0, 1])];
    for (const center of centers) {
      const cp = centerPosition(center);
      for (let a = -3; a <= 3; a += 1) {
        for (let b = -3; b <= 3; b += 1) {
          for (let steps = 1; steps <= 5; steps += 1) {
            const image = turnPoint([a, b], center, steps);
            const expected = turnFloat(latticePosition([a, b]), cp, steps);
            if (image === null) {
              // not a lattice point: the oracle's image must not be one either
              const onLattice = Array.from({ length: 21 }, (_, i) => i - 10).some((x) => Array.from({ length: 21 }, (_, j) => j - 10).some((y) => Math.hypot(latticePosition([x, y]).x - expected.x, latticePosition([x, y]).y - expected.y) < 1e-6));
              expect(onLattice).toBe(false);
            } else {
              const got = latticePosition(image);
              expect(Math.hypot(got.x - expected.x, got.y - expected.y)).toBeLessThan(1e-9);
            }
          }
        }
      }
    }
  });

  it('turns of triangles agree with the float oracle (centroids move to centroids)', () => {
    const center = vertexCenter([1, 1]);
    const cp = centerPosition(center);
    for (const cell of triAll(-2, 3, -2, 3)) {
      for (let steps = 1; steps <= 5; steps += 1) {
        const image = turnTri(cell, center, steps);
        expect(image).not.toBeNull(); // about a lattice point every triangle lands on a triangle
        const want = turnFloat(centroidPos(cell), cp, steps);
        const got = centroidPos(image!);
        expect(Math.hypot(got.x - want.x, got.y - want.y)).toBeLessThan(1e-9);
      }
    }
  });

  it('the hexagon of six triangles has order 6; three alternate triangles have order 3; a pair of neighbours, order 2 about the edge middle', () => {
    const hexagon = around(0, 0);
    expect(triOrder(hexagon)).toBe(6);
    expect(triTurnSteps(hexagon, vertexCenter([0, 0]))).toEqual([1, 2, 3, 4, 5]);
    const alternate = new Set([...hexagon].filter((_, i) => i % 2 === 0));
    expect(triOrder(alternate)).toBe(3);
    expect(triTurnSteps(alternate, vertexCenter([0, 0]))).toEqual([2, 4]);
    const rhombus = new Set([triKey({ a: 0, b: 0, up: true }), triKey({ a: 0, b: 0, up: false })]);
    expect(triOrder(rhombus)).toBe(2);
    expect(triOrder(new Set([triKey({ a: 0, b: 0, up: true })]))).toBe(3); // one triangle: a 120 degree turn about its centre
  });

  it('a lopsided pattern has order 1; every symmetric pattern of the closure has the order it was built for', () => {
    const lopsided = new Set([triKey({ a: 0, b: 0, up: true }), triKey({ a: 1, b: 0, up: true }), triKey({ a: 1, b: 0, up: false })]);
    expect(triOrder(lopsided)).toBe(1);
    const random = createSeededRandom(11);
    const region = new Set(triAll(-8, 8, -8, 8).map(triKey));
    for (const [steps, order] of [[[2, 4], 3], [[1, 2, 3, 4, 5], 6], [[3], 2]] as [number[], number][]) {
      for (let run = 0; run < 25; run += 1) {
        const seed = new Set<string>();
        for (let i = 0; i < 2; i += 1) seed.add(triKey({ a: Math.floor(random() * 5) - 2, b: Math.floor(random() * 5) - 2, up: random() < 0.5 }));
        const closed = closeTri(seed, vertexCenter([0, 0]), steps, region);
        expect(closed).not.toBeNull();
        // closed under the turn, contains the seed
        for (const s of steps) {
          const image = turnTriCells(closed!, vertexCenter([0, 0]), s);
          expect([...image!].sort()).toEqual([...closed!].sort());
        }
        for (const k of seed) expect(closed!.has(k)).toBe(true);
        expect(triOrder(closed!) % order).toBe(0); // at least the built-in symmetry (a pattern may have more)
        expect(triTurnSteps(closed!, vertexCenter([0, 0])).length + 1).toBeGreaterThanOrEqual(order);
      }
    }
  });

  it('closure is minimal and fails when an image leaves the region', () => {
    const seed = new Set([triKey({ a: 0, b: 0, up: true })]);
    const closed = closeTri(seed, vertexCenter([0, 0]), [1])!;
    expect(closed.size).toBe(6);
    expect(closeTri(seed, vertexCenter([0, 0]), [1], new Set([triKey({ a: 0, b: 0, up: true })]))).toBeNull();
    expect(closeTri(seed, edgeCenter([0, 0], [1, 0]), [1])).toBeNull(); // a 60 degree turn about an edge middle is not a symmetry of the grid
    expect(closeTri(seed, edgeCenter([0, 0], [1, 0]), [3])!.size).toBe(2);
  });

  it('the pattern centre is exact (mean of triangle centres)', () => {
    const hexagon = around(2, -1);
    const c = triPatternCenter(hexagon);
    const pos = centerPosition(c);
    const want = latticePosition([2, -1]);
    expect(Math.hypot(pos.x - want.x, pos.y - want.y)).toBeLessThan(1e-9);
  });
});
