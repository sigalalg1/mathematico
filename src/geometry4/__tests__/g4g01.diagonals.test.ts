import { describe, expect, it, vi } from 'vitest';
import { createSeededRandom } from '../../utils/seededRandom';
import { diagonalPlacement, isConvexPolygon, segmentKey, validatePolygon, type Pt } from '../math';
import { decodeIds, encodeIds, type Geo4Difficulty, type Geo4Question } from '../question';
import { FAMILIES } from '../units/diagonals/questions';
import { VERTEX_FAMILIES } from '../units/diagonals/vertexFamilies';
import { drawEvaluator } from '../units/diagonals/grading';
import { sceneProblem } from '../units/diagonals/geometry';

vi.setConfig({ testTimeout: 300_000 });

// ---------------------------------------------------------------------------------------------
// Independent brute-force oracle. It knows nothing about src/geometry4/math.ts: two vertices are
// neighbours when their positions differ by 1 going round the polygon (including last -> first).
// The count n(n-3)/2 is used ONLY here, to check the oracle against the generator, never shown to students.
// ---------------------------------------------------------------------------------------------
const neighbours = (n: number, i: number, j: number): boolean => ((i - j + n) % n === 1) || ((j - i + n) % n === 1);
function oracleDiagonals(ids: readonly string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) if (!neighbours(ids.length, i, j)) out.push([ids[i], ids[j]].sort().join('-'));
  }
  return out.sort();
}
const oracleFrom = (ids: readonly string[], v: string): string[] => oracleDiagonals(ids).filter((k) => k.split('-').includes(v));
const formula = (n: number): number => (n * (n - 3)) / 2;

describe('oracle sanity: triangle 0, quadrilateral 2, pentagon 5, hexagon 9, heptagon 14', () => {
  it.each([[3, 0], [4, 2], [5, 5], [6, 9], [7, 14], [8, 20]])('%i vertices -> %i diagonals', (n, expected) => {
    const ids = 'ABCDEFGH'.slice(0, n).split('');
    expect(oracleDiagonals(ids)).toHaveLength(expected);
    expect(expected).toBe(formula(n));
  });
});

// ---------------------------------------------------------------------------------------------
// Validator: exhaustive over EVERY set of segments between vertices (n = 3..6), against the oracle.
// ---------------------------------------------------------------------------------------------
describe('construction validator (drawEvaluator) is exhaustive against the oracle', () => {
  for (let n = 3; n <= 6; n += 1) {
    it(`${n} vertices: a drawing is accepted exactly when it is the full set of diagonals`, () => {
      const ids = 'ABCDEFGH'.slice(0, n).split('');
      const valid = oracleDiagonals(ids);
      const pairs: string[] = [];
      for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) pairs.push(segmentKey(ids[i], ids[j]));
      const evaluate = drawEvaluator({ ids, mode: 'set', valid, okKey: 'ok' });
      const empty = evaluate('');
      expect(empty.correct).toBe(false);
      let accepted = 0;
      for (let mask = 1; mask < 1 << pairs.length; mask += 1) {
        const chosen = pairs.filter((_, bit) => (mask >> bit) & 1);
        const isExactlyDiagonals = chosen.length === valid.length && chosen.every((k) => valid.includes(k));
        const result = evaluate(chosen.join(','));
        expect(result.correct, chosen.join(',')).toBe(isExactlyDiagonals);
        if (!result.correct) expect(result.messageKey.length).toBeGreaterThan(0);
        if (isExactlyDiagonals) accepted += 1;
      }
      // A triangle has no diagonals: nothing a student draws can ever be right.
      expect(accepted).toBe(valid.length === 0 ? 0 : 1);
    });
  }

  it('a side is reported as a side whatever the letter order, including the closing edge (last vertex to first)', () => {
    const ids = ['A', 'B', 'C', 'D', 'E', 'F'];
    const evaluate = drawEvaluator({ ids, mode: 'set', valid: oracleDiagonals(ids), okKey: 'ok' });
    for (const side of ['A-B', 'B-A', 'F-A', 'A-F', 'E-F']) expect(evaluate(`A-C,${side}`).messageKey, side).toMatch(/draw\.side$/);
    expect(evaluate('A-C').messageKey).toMatch(/missingSome$/);
  });

  it('reversed pairs and repeated pairs are one segment; an unknown vertex, a loop or junk is invalid and never throws', () => {
    const ids = ['A', 'B', 'C', 'D'];
    const evaluate = drawEvaluator({ ids, mode: 'set', valid: ['A-C', 'B-D'], okKey: 'ok' });
    expect(evaluate('C-A,D-B').correct).toBe(true);
    expect(evaluate('A-C,A-C,B-D,B-D,C-A').correct).toBe(true);
    for (const junk of ['A-A', 'A-Z', 'A', 'A-B-C', '', ',', '\u0000', 'a-c']) {
      expect(() => evaluate(junk)).not.toThrow();
      expect(evaluate(junk).correct).toBe(false);
    }
  });

  it('a triangle: every segment is a side, so no drawing is correct', () => {
    const evaluate = drawEvaluator({ ids: ['A', 'B', 'C'], mode: 'set', valid: [], okKey: 'ok' });
    for (const pair of ['A-B', 'B-C', 'C-A', 'A-C', 'A-B,B-C,A-C']) {
      const r = evaluate(pair);
      expect(r.correct).toBe(false);
      expect(r.messageKey).toMatch(/draw\.side$/);
    }
  });

  it('"only the diagonals from a vertex" and "from two vertices" are exhaustive against the oracle (n = 4..6)', () => {
    for (let n = 4; n <= 6; n += 1) {
      const ids = 'ABCDEF'.slice(0, n).split('');
      const pairs: string[] = [];
      for (let i = 0; i < n; i += 1) for (let j = i + 1; j < n; j += 1) pairs.push(segmentKey(ids[i], ids[j]));
      for (const v of ids) {
        const valid = oracleFrom(ids, v);
        const evaluate = drawEvaluator({ ids, mode: 'set', valid, vertex: v, okKey: 'ok' });
        for (let mask = 1; mask < 1 << pairs.length; mask += 1) {
          const chosen = pairs.filter((_, bit) => (mask >> bit) & 1);
          const exact = chosen.length === valid.length && chosen.every((k) => valid.includes(k));
          expect(evaluate(chosen.join(',')).correct).toBe(exact);
        }
      }
    }
  });
});

describe('invalid polygons are rejected by the polygon validator the generators rely on', () => {
  const sq = (pts: [number, number][]): Pt[] => pts.map(([x, y]) => ({ x, y }));
  it('rejects a bow-tie (self-crossing), repeated points, collinear points and fewer than three points', () => {
    expect(validatePolygon(sq([[0, 0], [10, 10], [10, 0], [0, 10]])).ok).toBe(false);
    expect(validatePolygon(sq([[0, 0], [10, 0], [10, 0], [0, 10]])).ok).toBe(false);
    expect(validatePolygon(sq([[0, 0], [5, 0], [10, 0]])).ok).toBe(false);
    expect(validatePolygon(sq([[0, 0], [10, 0]])).ok).toBe(false);
    expect(validatePolygon(sq([[0, 0], [10, 0], [10, 10], [0, 10]])).ok).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// Seeded generator invariants for the new families (thousands of seeds).
// ---------------------------------------------------------------------------------------------
const SEEDS = 1500;
interface Item {
  seed: number;
  q: Geo4Question;
}
const sweep = new Map<string, Item[]>();
for (const family of VERTEX_FAMILIES) {
  const level: Geo4Difficulty = family.difficulties[0];
  const items: Item[] = [];
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    items.push({ seed, q: family.make({ random: createSeededRandom(seed * 7919 + 13), difficulty: level, index: 0, id: `${family.family}-${seed}` }) });
  }
  sweep.set(family.family, items);
}
const of = (family: string): Item[] => sweep.get(family)!;

interface Shape {
  ids: string[];
  pts: Pt[];
  segments: { id: string; a: string; b: string }[];
}
function shapeOf(q: Geo4Question): Shape {
  const scene = q.scene!;
  const at = new Map(scene.points.map((p) => [p.id, p]));
  const ids = scene.polygons?.[0] ? scene.polygons[0].vertices : scene.points.filter((p) => p.label && /^[A-Z]$/.test(p.label)).map((p) => p.id);
  return { ids, pts: ids.map((id) => ({ x: at.get(id)!.x, y: at.get(id)!.y })), segments: scene.segments ?? [] };
}
const segIsDiagonal = (ids: string[], s: { a: string; b: string }): boolean => {
  const i = ids.indexOf(s.a);
  const j = ids.indexOf(s.b);
  return i >= 0 && j >= 0 && !neighbours(ids.length, i, j);
};

describe('G4G-01 families: generator invariants over many seeds', () => {
  it('are registered in the diagonals unit at the declared level, once each', () => {
    for (const family of VERTEX_FAMILIES) expect(FAMILIES.filter((f) => f.family === family.family)).toHaveLength(1);
    expect(new Set(FAMILIES.map((f) => f.family)).size).toBe(FAMILIES.length);
  });

  it('every figure is a valid, legible, in-stage polygon; every solution is accepted; wrong and junk answers never pass or throw', () => {
    for (const [family, items] of sweep) {
      for (const { q } of items) {
        const { ids, pts } = shapeOf(q);
        expect(validatePolygon(pts).ok, `${q.id} polygon`).toBe(true);
        expect(ids.length).toBeGreaterThanOrEqual(4);
        expect(ids.length).toBeLessThanOrEqual(7);
        expect(sceneProblem(q.scene!), q.id).toBeNull();
        expect(q.evaluate(q.solution).correct, `${family} ${q.id} solution`).toBe(true);
        expect(q.evaluate('\u0000 none \u0000').correct).toBe(false);
        for (const junk of ['', ',', '-', 'A-A', 'Z-Q', '1,2,3', 'A-B-C', '99']) expect(() => q.evaluate(junk)).not.toThrow();
      }
    }
  });

  it('use the interaction type the skill needs (select, count, draw, choice)', () => {
    const type = (f: string) => new Set(of(f).map((i) => i.q.response.type));
    expect(type('concave-select-all')).toEqual(new Set(['select']));
    expect(type('select-from-vertex')).toEqual(new Set(['select']));
    expect(type('count-from-vertex')).toEqual(new Set(['count']));
    expect(type('nonadjacent-vertices')).toEqual(new Set(['select']));
    expect(type('concave-draw-from-vertex')).toEqual(new Set(['draw']));
    expect(type('compare-vertices')).toEqual(new Set(['choice']));
    expect(type('busiest-vertex')).toEqual(new Set(['choice']));
    expect(type('draw-two-vertices')).toEqual(new Set(['draw']));
  });

  it('concave-select-all: dented polygon; the answer is exactly the drawn non-side segments; at least one runs outside; sides and partial answers are rejected', () => {
    let outsideCount = 0;
    for (const { q } of of('concave-select-all')) {
      const { ids, pts, segments } = shapeOf(q);
      expect(isConvexPolygon(pts)).toBe(false);
      const diagonals = segments.filter((s) => segIsDiagonal(ids, s)).map((s) => s.id);
      const sides = segments.filter((s) => !segIsDiagonal(ids, s)).map((s) => s.id);
      expect(sides).toHaveLength(ids.length);
      expect(decodeIds(q.solution).sort()).toEqual([...diagonals].sort());
      expect(diagonals.length).toBeGreaterThanOrEqual(2);
      const places = diagonals.map((k) => {
        const [a, b] = k.split('-');
        return diagonalPlacement(pts, ids.indexOf(a), ids.indexOf(b));
      });
      expect(places.some((p) => p !== 'inside')).toBe(true);
      outsideCount += places.filter((p) => p !== 'inside').length;
      for (const side of sides) expect(q.evaluate(encodeIds([...diagonals, side])).messageKey).toMatch(/concSel\.side$/);
      expect(q.evaluate(encodeIds(diagonals.slice(1))).messageKey).toMatch(/concSel\.missing$/);
    }
    expect(outsideCount).toBeGreaterThan(500);
  });

  it('select-from-vertex: ALL diagonals are drawn; the answer is exactly those touching the named vertex (oracle)', () => {
    const sizes = new Set<number>();
    for (const { q } of of('select-from-vertex')) {
      const { ids, segments } = shapeOf(q);
      sizes.add(ids.length);
      const v = q.promptParams!.v as string;
      const drawn = segments.filter((s) => segIsDiagonal(ids, s)).map((s) => s.id).sort();
      expect(drawn).toEqual(oracleDiagonals(ids));
      expect(decodeIds(q.solution).sort()).toEqual(oracleFrom(ids, v));
      expect(decodeIds(q.solution)).toHaveLength(ids.length - 3);
      const elsewhere = drawn.find((k) => !k.split('-').includes(v));
      if (elsewhere) expect(q.evaluate(encodeIds([...decodeIds(q.solution), elsewhere])).messageKey).toMatch(/selFrom\.other$/);
      const side = segments.find((s) => !segIsDiagonal(ids, s))!.id;
      expect(q.evaluate(encodeIds([...decodeIds(q.solution), side])).messageKey).toMatch(/selFrom\.side$/);
      const partial = decodeIds(q.solution).slice(1);
      if (partial.length > 0) expect(q.evaluate(encodeIds(partial)).messageKey).toMatch(/selFrom\.missing$/);
    }
    expect(sizes).toEqual(new Set([5, 6]));
  });

  it('count-from-vertex: the answer equals the oracle count at that vertex; a hexagon vertex has three', () => {
    let hexagons = 0;
    for (const { q } of of('count-from-vertex')) {
      const { ids } = shapeOf(q);
      const v = q.promptParams!.v as string;
      expect(q.solution).toBe(String(oracleFrom(ids, v).length));
      if (ids.length === 6) {
        hexagons += 1;
        expect(q.solution).toBe('3');
      }
      // The total for the whole polygon is not the count at one vertex.
      expect(q.evaluate(String(oracleDiagonals(ids).length)).correct).toBe(false);
    }
    expect(hexagons).toBeGreaterThan(100);
  });

  it('nonadjacent-vertices: the answer is every vertex that is neither the named one nor next to it', () => {
    for (const { q } of of('nonadjacent-vertices')) {
      const { ids } = shapeOf(q);
      const v = q.promptParams!.v as string;
      const at = ids.indexOf(v);
      const expected = ids.filter((_, j) => j !== at && !neighbours(ids.length, at, j));
      expect(decodeIds(q.solution).sort()).toEqual([...expected].sort());
      expect(expected.length).toBeGreaterThanOrEqual(1);
      const neighbour = ids.find((_, j) => neighbours(ids.length, at, j))!;
      expect(q.evaluate(encodeIds([...expected, neighbour])).messageKey).toMatch(/nonAdj\.neighbour$/);
      expect(q.evaluate(encodeIds([...expected, v])).messageKey).toMatch(/nonAdj\.self$/);
      if (expected.length > 1) expect(q.evaluate(encodeIds(expected.slice(1))).messageKey).toMatch(/nonAdj\.missing$/);
    }
  });

  it('concave-draw-from-vertex: all diagonals from the vertex in a dented polygon, accepted in any order and direction; outside ones are required', () => {
    let withOutside = 0;
    for (const { q } of of('concave-draw-from-vertex')) {
      const { ids, pts } = shapeOf(q);
      expect(isConvexPolygon(pts)).toBe(false);
      const v = q.promptParams!.v as string;
      const valid = oracleFrom(ids, v);
      expect(decodeIds(q.solution).sort()).toEqual(valid);
      expect(q.evaluate(valid.map((k) => k.split('-').reverse().join('-')).reverse().join(',')).correct).toBe(true);
      if (valid.some((k) => {
        const [a, b] = k.split('-');
        return diagonalPlacement(pts, ids.indexOf(a), ids.indexOf(b)) !== 'inside';
      })) withOutside += 1;
      if (valid.length > 1) expect(q.evaluate(valid[0]).messageKey).toMatch(/concFrom\.missing$/);
      const elsewhere = oracleDiagonals(ids).find((k) => !k.split('-').includes(v));
      if (elsewhere) expect(q.evaluate(encodeIds([...valid, elsewhere])).messageKey).toMatch(/notFromVertex$/);
      expect(q.evaluate(encodeIds([...valid, segmentKey(v, ids[(ids.indexOf(v) + 1) % ids.length])])).messageKey).toMatch(/draw\.side$/);
    }
    expect(withOutside).toBeGreaterThan(1000);
  });

  it('compare-vertices: the right choice follows the oracle degrees of the two named vertices (same polygon, convex and dented)', () => {
    let dented = 0;
    for (const { q } of of('compare-vertices')) {
      const { ids, pts } = shapeOf(q);
      if (!isConvexPolygon(pts)) dented += 1;
      const { v, w } = q.promptParams as { v: string; w: string };
      expect(v).not.toBe(w);
      const dv = oracleFrom(ids, v).length;
      const dw = oracleFrom(ids, w).length;
      expect(q.solution).toBe(dv === dw ? 'same' : dv > dw ? 'first' : 'second');
      expect(q.evaluate(q.solution).correct).toBe(true);
      if (q.response.type !== 'choice') throw new Error('choice expected');
      expect(q.response.options.map((o) => o.id).sort()).toEqual(['first', 'same', 'second']);
    }
    expect(dented).toBeGreaterThan(150);
  });

  it('busiest-vertex: exactly one vertex has the most drawn diagonals (counted from the scene); the options include it once', () => {
    for (const { q } of of('busiest-vertex')) {
      const { ids, segments } = shapeOf(q);
      const drawn = segments.filter((s) => segIsDiagonal(ids, s));
      expect(drawn.length).toBeGreaterThanOrEqual(3);
      const degree = ids.map((id) => drawn.filter((s) => s.a === id || s.b === id).length);
      const top = Math.max(...degree);
      expect(degree.filter((d) => d === top)).toHaveLength(1);
      expect(q.solution).toBe(ids[degree.indexOf(top)]);
      if (q.response.type !== 'choice') throw new Error('choice expected');
      const options = q.response.options.map((o) => o.id);
      expect(options).toContain(q.solution);
      expect(new Set(options).size).toBe(options.length);
      for (const id of options.filter((o) => o !== q.solution)) expect(q.evaluate(id).correct).toBe(false);
    }
  });

  it('draw-two-vertices: the answer is the union of the two vertices\' diagonals; the shared diagonal is needed once; duplicates change nothing', () => {
    let shared = 0;
    for (const { q } of of('draw-two-vertices')) {
      const { ids } = shapeOf(q);
      const { v, w } = q.promptParams as { v: string; w: string };
      const union = [...new Set([...oracleFrom(ids, v), ...oracleFrom(ids, w)])].sort();
      expect(decodeIds(q.solution).sort()).toEqual(union);
      const both = oracleFrom(ids, v).filter((k) => oracleFrom(ids, w).includes(k));
      expect(both).toEqual([segmentKey(v, w)]);
      shared += 1; // every question has exactly one diagonal common to both vertices
      expect(union.length).toBe(oracleFrom(ids, v).length + oracleFrom(ids, w).length - 1);
      expect(q.evaluate(`${union.join(',')},${both[0]}`).correct).toBe(true);
      expect(q.evaluate(union.filter((k) => k !== both[0]).join(',')).messageKey).toMatch(/two\.missing$/);
      const other = oracleDiagonals(ids).find((k) => !union.includes(k));
      if (other) expect(q.evaluate(encodeIds([...union, other])).messageKey).toMatch(/two\.off$/);
    }
    expect(shared).toBe(SEEDS);
  });

  it('varies polygon size, orientation and position', () => {
    const rotations = new Set(of('select-from-vertex').map((i) => shapeOf(i.q).pts[0].x.toFixed(0)));
    expect(rotations.size).toBeGreaterThan(40);
    expect(new Set(of('nonadjacent-vertices').map((i) => shapeOf(i.q).ids.length))).toEqual(new Set([4, 5, 6, 7]));
    const letters = new Set(of('count-from-vertex').map((i) => shapeOf(i.q).ids[0]));
    expect(letters.size).toBeGreaterThanOrEqual(3);
  });
});
