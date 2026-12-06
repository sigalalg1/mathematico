import { describe, expect, it } from 'vitest';
import {
  areAdjacent,
  areDistinctParallel,
  areParallel,
  arePerpendicular,
  classifyConnection,
  classifyTriangle,
  diagonalCount,
  diagonalPlacement,
  diagonalsFromVertex,
  fitToStage,
  isPossibleTriangleCombination,
  isConvexPolygon,
  pointInPolygon,
  polygonDiagonals,
  reflexVertices,
  segmentKey,
  supportingLinesIntersection,
  validatePolygon,
  type Pt,
} from '../math';

const p = (x: number, y: number): Pt => ({ x, y });

describe('parallel and perpendicular', () => {
  it('handles horizontal, vertical and rotated lines', () => {
    expect(areParallel(p(0, 0), p(4, 0), p(1, 3), p(9, 3))).toBe(true);
    expect(areParallel(p(0, 0), p(0, 4), p(5, -2), p(5, 7))).toBe(true);
    expect(areParallel(p(0, 0), p(2, 1), p(1, 5), p(5, 7))).toBe(true);
    expect(arePerpendicular(p(0, 0), p(2, 1), p(0, 0), p(-1, 2))).toBe(true);
    expect(arePerpendicular(p(0, 0), p(4, 0), p(7, 1), p(7, 9))).toBe(true);
  });
  it('accepts opposite directions and unequal or offset segments', () => {
    expect(areParallel(p(0, 0), p(4, 2), p(10, 6), p(8, 5))).toBe(true);
    expect(areParallel(p(0, 0), p(1, 0), p(50, 2), p(90, 2))).toBe(true);
  });
  it('rejects non-parallel intersecting pairs and non-perpendicular ones', () => {
    expect(areParallel(p(0, 0), p(4, 0), p(0, 0), p(4, 1))).toBe(false);
    expect(arePerpendicular(p(0, 0), p(4, 0), p(0, 0), p(4, 1))).toBe(false);
  });
  it('rejects zero-length segments for both relations', () => {
    expect(areParallel(p(1, 1), p(1, 1), p(0, 0), p(4, 0))).toBe(false);
    expect(arePerpendicular(p(0, 0), p(4, 0), p(2, 2), p(2, 2))).toBe(false);
  });
  it('tells distinct parallel lines from the same line', () => {
    expect(areDistinctParallel(p(0, 0), p(4, 0), p(0, 3), p(4, 3))).toBe(true);
    expect(areDistinctParallel(p(0, 0), p(4, 0), p(6, 0), p(9, 0))).toBe(false);
  });
  it('finds where the supporting lines of short segments meet', () => {
    const x = supportingLinesIntersection(p(0, 0), p(1, 0), p(5, 3), p(5, 4));
    expect(x).toEqual({ x: 5, y: 0 });
    expect(supportingLinesIntersection(p(0, 0), p(1, 0), p(0, 1), p(1, 1))).toBeNull();
  });
});

describe('polygon validation', () => {
  it('accepts convex and concave simple polygons', () => {
    expect(validatePolygon([p(0, 0), p(4, 0), p(4, 3), p(0, 3)])).toMatchObject({ ok: true, convex: true, sides: 4 });
    expect(validatePolygon([p(0, 0), p(4, 0), p(2, 1), p(4, 4), p(0, 4)])).toMatchObject({ ok: true, convex: false });
    expect(reflexVertices([p(0, 0), p(4, 0), p(2, 1), p(4, 4), p(0, 4)])).toEqual([2]);
  });
  it('rejects bow-ties, duplicates, zero-length sides and redundant vertices', () => {
    expect(validatePolygon([p(0, 0), p(4, 4), p(4, 0), p(0, 4)])).toEqual({ ok: false, problem: 'selfIntersection' });
    expect(validatePolygon([p(0, 0), p(4, 0), p(4, 0), p(4, 4)])).toMatchObject({ ok: false });
    expect(validatePolygon([p(0, 0), p(2, 0), p(4, 0), p(4, 4)])).toEqual({ ok: false, problem: 'redundantCollinearVertex' });
    expect(validatePolygon([p(0, 0), p(4, 0)])).toEqual({ ok: false, problem: 'tooFewVertices' });
  });
  it('rejects overlapping and touching sides', () => {
    expect(validatePolygon([p(0, 0), p(4, 0), p(2, 0), p(2, 3)]).ok).toBe(false);
    expect(validatePolygon([p(0, 0), p(6, 0), p(6, 4), p(3, 0), p(0, 4)]).ok).toBe(false);
  });
  it('detects convexity and points inside', () => {
    expect(isConvexPolygon([p(0, 0), p(4, 0), p(4, 4), p(0, 4)])).toBe(true);
    expect(pointInPolygon(p(2, 2), [p(0, 0), p(4, 0), p(4, 4), p(0, 4)])).toBe(true);
    expect(pointInPolygon(p(4, 2), [p(0, 0), p(4, 0), p(4, 4), p(0, 4)])).toBe(false);
  });
});

describe('diagonals', () => {
  const ids = (n: number) => 'ABCDEFGHIJ'.slice(0, n).split('');
  it('counts n(n-3)/2 diagonals and n-3 from each vertex', () => {
    expect([3, 4, 5, 6, 7, 8].map((n) => polygonDiagonals(ids(n)).length)).toEqual([0, 2, 5, 9, 14, 20]);
    expect([3, 4, 5, 6, 7, 8].map(diagonalCount)).toEqual([0, 2, 5, 9, 14, 20]);
    expect(diagonalsFromVertex(ids(6), 'A')).toHaveLength(3);
    expect(diagonalsFromVertex(ids(3), 'A')).toEqual([]);
  });
  it('treats the first and last vertex as adjacent', () => {
    expect(areAdjacent(5, 0, 4)).toBe(true);
    expect(classifyConnection(ids(5), 'A', 'E')).toBe('side');
    expect(classifyConnection(ids(5), 'A', 'C')).toBe('diagonal');
    expect(classifyConnection(ids(5), 'C', 'A')).toBe('diagonal');
    expect(classifyConnection(ids(5), 'B', 'B')).toBe('same');
    expect(() => classifyConnection(ids(5), 'A', 'Z')).toThrow();
  });
  it('treats AC and CA as the same segment', () => {
    expect(segmentKey('C', 'A')).toBe(segmentKey('A', 'C'));
  });
  it('places diagonals of a concave polygon outside the figure', () => {
    const dart = [p(0, 0), p(8, 0), p(4, 2), p(8, 8), p(0, 8)];
    expect(diagonalPlacement(dart, 0, 2)).toBe('inside');
    expect(diagonalPlacement(dart, 1, 3)).toBe('outside');
    expect(diagonalPlacement([p(0, 0), p(4, 0), p(4, 4), p(0, 4)], 0, 2)).toBe('inside');
  });
});

describe('triangles', () => {
  const s3 = Math.sqrt(3);
  it('classifies all seven possible double classifications', () => {
    expect(classifyTriangle(p(0, 0), p(2, 0), p(1, s3))).toMatchObject({ sides: 'equilateral', angles: 'acute' });
    expect(classifyTriangle(p(0, 0), p(4, 0), p(2, 5))).toMatchObject({ sides: 'isosceles', angles: 'acute' });
    expect(classifyTriangle(p(0, 0), p(4, 0), p(0, 4))).toMatchObject({ sides: 'isosceles', angles: 'right' });
    expect(classifyTriangle(p(0, 0), p(6, 0), p(3, 1))).toMatchObject({ sides: 'isosceles', angles: 'obtuse' });
    expect(classifyTriangle(p(0, 0), p(4, 0), p(1, 3))).toMatchObject({ sides: 'scalene', angles: 'acute' });
    expect(classifyTriangle(p(0, 0), p(4, 0), p(0, 3))).toMatchObject({ sides: 'scalene', angles: 'right' });
    expect(classifyTriangle(p(0, 0), p(5, 0), p(-2, 1))).toMatchObject({ sides: 'scalene', angles: 'obtuse' });
  });
  it('marks equilateral as also "at least two equal"', () => {
    expect(classifyTriangle(p(0, 0), p(2, 0), p(1, s3)).atLeastTwoEqual).toBe(true);
    expect(classifyTriangle(p(0, 0), p(4, 0), p(1, 3)).atLeastTwoEqual).toBe(false);
  });
  it('finds the apex of an isosceles triangle', () => {
    expect(classifyTriangle(p(0, 0), p(4, 0), p(2, 5)).apex).toBe(2);
  });
  it('flags a degenerate (collinear) triple as invalid', () => {
    expect(classifyTriangle(p(0, 0), p(2, 2), p(4, 4)).valid).toBe(false);
  });
  it('knows which combinations are impossible', () => {
    expect(isPossibleTriangleCombination('equilateral', 'right')).toBe(false);
    expect(isPossibleTriangleCombination('equilateral', 'obtuse')).toBe(false);
    expect(isPossibleTriangleCombination('equilateral', 'acute')).toBe(true);
    expect(isPossibleTriangleCombination('scalene', 'obtuse')).toBe(true);
  });
  it('keeps the classification under rotation and scaling', () => {
    const tri = [p(0, 0), p(4, 0), p(0, 3)];
    for (const rotation of [0, 17, 90, 133, 271]) {
      const [a, b, c] = fitToStage(tri, { rotation });
      expect(classifyTriangle(a, b, c)).toMatchObject({ sides: 'scalene', angles: 'right', valid: true });
    }
  });
});
