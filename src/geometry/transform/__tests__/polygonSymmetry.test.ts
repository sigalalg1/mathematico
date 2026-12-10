import { describe, expect, it } from 'vitest';
import { createSeededRandom } from '../../../utils/seededRandom';
import {
  DESIGNS,
  DESIGN_FACTS,
  FAMILIAR_FACTS,
  FAMILIAR_KINDS,
  LETTERS,
  LETTER_FACTS,
  approximate,
  familiarShape,
  orient,
  pebble,
  randomlyOriented,
  type DesignId,
  type LetterId,
} from '../figures';
import { analyzeLatticePolygon, analyzePolygon, centroidOf, distance, reflectPoint, reflectionMatches, rotatePoint, rotationMatches, symmetryClass, type Vec } from '../polygonSymmetry';
import { pt } from '../../../signedNumbers/plane/planeModel';

/**
 * Independent oracle: no centroid trick and no cyclic-shift comparison. Candidate mirror lines are every line through two
 * "points of interest" (corners, edge middles, centroid) and every perpendicular bisector of two corners; a candidate is an
 * axis when the mirrored EDGE SET equals the edge set. Candidate turns are every angle between two corners seen from the
 * centroid; a candidate is a turn when the turned edge set equals the edge set.
 */
const EPS = 1e-6;
type Edge = [Vec, Vec];
const edgesOf = (poly: Vec[]): Edge[] => poly.map((p, i) => [p, poly[(i + 1) % poly.length]]);
const near = (a: Vec, b: Vec) => distance(a, b) < EPS;
const sameEdges = (a: Vec[], b: Vec[]) => {
  const ea = edgesOf(a);
  const eb = edgesOf(b);
  return ea.every(([p, q]) => eb.some(([r, s]) => (near(p, r) && near(q, s)) || (near(p, s) && near(q, r))));
};
const bruteForce = (poly: Vec[]) => {
  const c = centroidOf(poly);
  const mids = edgesOf(poly).map(([p, q]) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }));
  const interest = [...poly, ...mids, c];
  const lines: { through: Vec; deg: number }[] = [];
  for (let i = 0; i < interest.length; i += 1) {
    for (let j = i + 1; j < interest.length; j += 1) {
      if (near(interest[i], interest[j])) continue;
      lines.push({ through: interest[i], deg: (Math.atan2(interest[j].y - interest[i].y, interest[j].x - interest[i].x) * 180) / Math.PI });
    }
  }
  for (let i = 0; i < poly.length; i += 1) {
    for (let j = i + 1; j < poly.length; j += 1) {
      const m = { x: (poly[i].x + poly[j].x) / 2, y: (poly[i].y + poly[j].y) / 2 };
      lines.push({ through: m, deg: (Math.atan2(poly[j].y - poly[i].y, poly[j].x - poly[i].x) * 180) / Math.PI + 90 });
    }
  }
  const axes: { through: Vec; deg: number }[] = [];
  for (const line of lines) {
    if (!sameEdges(poly.map((p) => reflectPoint(p, line.through, line.deg)), poly)) continue;
    // The same line may be found many times: keep one per direction and offset.
    const d = ((line.deg % 180) + 180) % 180;
    const normal = { x: -Math.sin((d * Math.PI) / 180), y: Math.cos((d * Math.PI) / 180) };
    const offset = line.through.x * normal.x + line.through.y * normal.y;
    const wrapped = (a: number, b: number) => Math.min(Math.abs(a - b), 180 - Math.abs(a - b));
    // A line and its opposite offset can wrap with the direction (the normal flips at 180 degrees): compare the signed offset too.
    const same = axes.some((a) => wrapped(a.deg, d) < 1e-4 && (Math.abs(a.through.x - offset) < 1e-4 || Math.abs(a.through.x + offset) < 1e-4));
    if (!same) axes.push({ deg: d, through: { x: offset, y: 0 } });
  }
  const turns = new Set<number>();
  for (const p of poly) {
    for (const q of poly) {
      if (distance(p, c) < EPS || distance(q, c) < EPS) continue;
      const deg = (((Math.atan2(q.y - c.y, q.x - c.x) - Math.atan2(p.y - c.y, p.x - c.x)) * 180) / Math.PI + 720) % 360;
      if (deg < 1e-4 || deg > 360 - 1e-4) continue;
      if (sameEdges(poly.map((v) => rotatePoint(v, c, deg)), poly)) turns.add(Math.round(deg * 1e4));
    }
  }
  return { axisCount: axes.length, order: 1 + turns.size };
};

const FAMILIAR_RUNS = 12;

describe('polygon symmetry (tolerance based)', () => {
  it('familiar shapes: the engine matches the facts known by construction, for many sizes and orientations', () => {
    const random = createSeededRandom(5);
    for (const kind of FAMILIAR_KINDS) {
      for (let run = 0; run < FAMILIAR_RUNS; run += 1) {
        const poly = randomlyOriented(random, familiarShape(kind, random));
        const result = analyzePolygon(poly);
        expect({ kind, axes: result.axisCount, order: result.order }, `${kind} #${run}`).toEqual({ kind, axes: FAMILIAR_FACTS[kind].axes, order: FAMILIAR_FACTS[kind].order });
      }
    }
  });

  it('agrees with the brute-force oracle on familiar shapes, letters and designs', () => {
    const random = createSeededRandom(9);
    const cases: [string, Vec[]][] = [
      ...FAMILIAR_KINDS.map((kind): [string, Vec[]] => [kind, randomlyOriented(random, familiarShape(kind, random))]),
      ...(Object.keys(LETTERS) as LetterId[]).map((id): [string, Vec[]] => [`letter ${id}`, LETTERS[id]]),
      ...(Object.keys(DESIGNS) as DesignId[]).map((id): [string, Vec[]] => [`design ${id}`, DESIGNS[id]()]),
      ['pebble', pebble(random)],
    ];
    for (const [name, poly] of cases) {
      const fast = analyzePolygon(poly);
      const slow = bruteForce(poly);
      expect({ name, axes: fast.axisCount, order: fast.order }).toEqual({ name, axes: slow.axisCount, order: slow.order });
    }
  });

  it('letters and designs have the symmetry known by construction', () => {
    for (const id of Object.keys(LETTERS) as LetterId[]) expect(analyzePolygon(LETTERS[id])).toMatchObject({ axisCount: LETTER_FACTS[id].axes, order: LETTER_FACTS[id].order });
    for (const id of Object.keys(DESIGNS) as DesignId[]) expect(analyzePolygon(DESIGNS[id]())).toMatchObject({ axisCount: DESIGN_FACTS[id].axes, order: DESIGN_FACTS[id].order });
  });

  it('covers all four symmetry classes', () => {
    expect(analyzePolygon(DESIGNS.snowflake6()).symmetryClass).toBe('both');
    expect(analyzePolygon(DESIGNS.butterfly()).symmetryClass).toBe('reflection');
    expect(analyzePolygon(DESIGNS.pinwheel4()).symmetryClass).toBe('rotation');
    expect(analyzePolygon(LETTERS.F).symmetryClass).toBe('neither');
    expect(symmetryClass(0, 1)).toBe('neither');
    expect(symmetryClass(2, 1)).toBe('reflection');
    expect(symmetryClass(0, 2)).toBe('rotation');
    expect(symmetryClass(1, 2)).toBe('both');
  });

  it('the result does not depend on the starting corner, the direction, the position or the size', () => {
    const base = DESIGNS.flower5();
    const expected = analyzePolygon(base);
    for (let start = 0; start < base.length; start += 7) {
      for (const reversed of [false, true]) {
        const moved = orient(base, 33 * start, start, reversed).map((p) => ({ x: p.x * 3.7 + 12, y: p.y * 3.7 - 5 }));
        const got = analyzePolygon(moved);
        expect([got.axisCount, got.order]).toEqual([expected.axisCount, expected.order]);
      }
    }
  });

  it('asymmetric near-misses: moving corners visibly destroys the symmetry, a tiny numeric error does not', () => {
    const random = createSeededRandom(21);
    for (const id of ['snowflake6', 'flower5', 'butterfly', 'pinwheel4', 'snowflake8'] as DesignId[]) {
      const ideal = DESIGNS[id]();
      const idealResult = analyzePolygon(ideal);
      for (let run = 0; run < 6; run += 1) {
        const rough = analyzePolygon(approximate(ideal, random, 0.09));
        expect(rough.axisCount <= idealResult.axisCount && rough.order <= idealResult.order, id).toBe(true);
        expect(rough.axisCount + rough.order, `${id} #${run}`).toBeLessThan(idealResult.axisCount + idealResult.order);
      }
      // Rounding noise of 1e-12 is still the same symmetry.
      const noisy = ideal.map((p, i) => ({ x: p.x + (i % 2 ? 1e-12 : -1e-12), y: p.y }));
      expect(analyzePolygon(noisy)).toMatchObject({ axisCount: idealResult.axisCount, order: idealResult.order });
    }
  });

  it('near-miss shapes: a nearly isosceles triangle and a nearly square rectangle are not symmetric like the ideal', () => {
    const nearly = [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0.12, y: 1.6 }];
    expect(analyzePolygon(nearly).axisCount).toBe(0);
    const rect = [{ x: -1, y: -1 }, { x: 1, y: -1 }, { x: 1, y: 1.05 }, { x: -1, y: 1.05 }];
    expect(analyzePolygon(rect)).toMatchObject({ axisCount: 2, order: 2 });
  });

  it('checks a stated turn or flip directly, about a chosen centre', () => {
    const square = familiarShape('square', createSeededRandom(1));
    const c = centroidOf(square);
    expect(rotationMatches(square, c, 90)).toBe(true);
    expect(rotationMatches(square, c, 45)).toBe(false);
    expect(rotationMatches(square, c, 360)).toBe(true);
    expect(rotationMatches(square, { x: c.x + 0.4, y: c.y }, 180)).toBe(false);
    const rect = [{ x: -2, y: -1 }, { x: 2, y: -1 }, { x: 2, y: 1 }, { x: -2, y: 1 }];
    expect(reflectionMatches(rect, { x: 0, y: 0 }, 0)).toBe(true);
    expect(reflectionMatches(rect, { x: 0, y: 0 }, 90)).toBe(true);
    expect(reflectionMatches(rect, { x: 0, y: 0 }, 45)).toBe(false); // a diagonal is not an axis of a rectangle
  });

  it('the exact lattice analysis (shared Grade 7 model) agrees with the tolerance analysis on whole-number shapes', () => {
    for (const id of Object.keys(LETTERS) as LetterId[]) {
      const exact = analyzeLatticePolygon(LETTERS[id].map((p) => pt(p.x, p.y)));
      const float = analyzePolygon(LETTERS[id]);
      expect([exact.axisCount, exact.order, exact.symmetryClass]).toEqual([float.axisCount, float.order, float.symmetryClass]);
    }
    const grid = [
      [[0, 0], [4, 0], [4, 2], [0, 2]],
      [[0, 0], [3, 0], [4, 2], [1, 2]],
      [[0, 0], [4, 0], [3, 2], [1, 2]],
      [[0, 0], [2, 0], [1, 3]],
      [[0, 0], [3, 0], [3, 3], [0, 3]],
      [[0, 0], [4, 0], [1, 2]],
    ];
    for (const coords of grid) {
      const exact = analyzeLatticePolygon(coords.map(([x, y]) => pt(x, y)));
      const float = analyzePolygon(coords.map(([x, y]) => ({ x, y })));
      expect([exact.axisCount, exact.order]).toEqual([float.axisCount, float.order]);
    }
  });
});
