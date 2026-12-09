import { describe, expect, it, vi } from 'vitest';
import {
  allPieces,
  analyzePieces,
  comparePerimeters,
  encodePieces,
  enumerateQuadAssemblies,
  goalHolds,
  outlineEdgeCounts,
  parsePieces,
  pieceCorners,
  quadShapeCatalog,
  solveGoal,
  type ComposeGoal,
  type Piece,
} from '../trianglePieces';
import { BOARD, COMPOSE_SPECS, composeEvaluator } from '../units/quadrilaterals/compose';
import { createSeededRandom } from '../../utils/seededRandom';
import { area2, hull, oracleOverlap, oraclePieceCorners, oracleQuad, type P } from './quadOracle';

vi.setConfig({ testTimeout: 180_000 });

const ALL = allPieces(BOARD);
const oracleGoal = (goal: ComposeGoal, p: P[]): boolean => {
  const o = oracleQuad(p);
  if (!o) return false;
  switch (goal) {
    case 'anyQuad':
      return true;
    case 'square':
      return o.isSquare;
    case 'rectangle':
      return o.isRectangle;
    case 'rectangleNotSquare':
      return o.isRectangle && !o.isSquare;
    case 'parallelogramNotRectangle':
      return o.isParallelogram && !o.isRectangle;
    case 'trapezoid':
      return o.isTrapezoid;
  }
};

/** What the independent oracle says an arrangement of `n` pieces does for a goal (only trusted for convex unions, which are all the assemblies that exist, see the catalogue test). */
function oracleAccepts(pieces: Piece[], goal: ComposeGoal): boolean {
  if (oracleOverlap(pieces)) return false;
  const corners = pieces.flatMap((p) => oraclePieceCorners(p));
  const h = hull(corners);
  if (area2(h) !== pieces.length) return false; // the pieces do not fill their hull exactly
  if (h.length !== 4) return false;
  return oracleGoal(goal, h);
}

describe('the piece engine', () => {
  it('a piece is half a cell: right angle at the named corner, legs along the cell sides', () => {
    for (const p of ALL) {
      const [r, a, b] = pieceCorners(p);
      expect(Math.abs((a.x - r.x) * (b.x - r.x) + (a.y - r.y) * (b.y - r.y))).toBe(0);
      expect((a.x - r.x) ** 2 + (a.y - r.y) ** 2).toBe(1);
      expect((b.x - r.x) ** 2 + (b.y - r.y) ** 2).toBe(1);
    }
  });

  it('overlap is exact: it agrees with the independent oracle on EVERY pair of pieces', () => {
    for (let i = 0; i < ALL.length; i += 1) for (let j = i + 1; j < ALL.length; j += 1) {
      const engine = analyzePieces([ALL[i], ALL[j]], BOARD).status === 'overlap';
      expect(engine, `${JSON.stringify(ALL[i])} ${JSON.stringify(ALL[j])}`).toBe(oracleOverlap([ALL[i], ALL[j]]));
    }
  });

  it('two complementary halves fill a cell and make a unit square', () => {
    const a = analyzePieces([{ x: 1, y: 1, o: 0 }, { x: 1, y: 1, o: 2 }], BOARD);
    expect(a.status).toBe('ok');
    expect(a.name).toBe('square');
    const b = analyzePieces([{ x: 1, y: 1, o: 1 }, { x: 1, y: 1, o: 3 }], BOARD);
    expect(b.name).toBe('square');
  });

  it('rejects empty, out-of-board, overlapping, separate and corner-touching arrangements with the right reason', () => {
    expect(analyzePieces([], BOARD).status).toBe('empty');
    expect(analyzePieces([{ x: 9, y: 0, o: 0 }], BOARD).status).toBe('badPiece');
    expect(analyzePieces([{ x: 0, y: 0, o: 0 }, { x: 0, y: 0, o: 1 }], BOARD).status).toBe('overlap');
    expect(analyzePieces([{ x: 0, y: 0, o: 0 }, { x: 0, y: 0, o: 0 }], BOARD).status).toBe('overlap');
    expect(analyzePieces([{ x: 0, y: 0, o: 0 }, { x: 3, y: 3, o: 2 }], BOARD).status).toBe('separate');
    // two cells that meet only at a corner
    expect(analyzePieces([{ x: 0, y: 0, o: 0 }, { x: 0, y: 0, o: 2 }, { x: 1, y: 1, o: 0 }, { x: 1, y: 1, o: 2 }], BOARD).status).toBe('touching');
    // a ring of eight cells around a hole is one outline plus a hole: not one shape
    const ring: Piece[] = [];
    for (let x = 0; x < 3; x += 1) for (let y = 0; y < 3; y += 1) if (x !== 1 || y !== 1) ring.push({ x, y, o: 0 }, { x, y, o: 2 });
    expect(analyzePieces(ring, BOARD).status).toBe('separate');
  });

  it('parsing is strict', () => {
    expect(parsePieces('', BOARD)).toEqual([]);
    expect(parsePieces('0,0,1;1,0,3', BOARD)).toHaveLength(2);
    for (const bad of ['0,0', '0,0,4', '4,0,0', 'a,b,c', '0,0,0;', '\u0000 no such answer \u0000', '-1,0,0', '0,0,0,0']) expect(parsePieces(bad, BOARD), bad).toBeNull();
    expect(encodePieces([{ x: 1, y: 0, o: 2 }, { x: 0, y: 0, o: 1 }])).toBe('0,0,1;1,0,2');
  });
});

describe('the catalogue of quadrilaterals made from congruent right isosceles triangles', () => {
  it('lists exactly the shapes that exist for 2, 3 and 4 pieces (found by exhaustive growth, checked below by brute force)', () => {
    const names = (n: number) => quadShapeCatalog(n, BOARD).map((e) => e.facts.name).sort();
    expect(names(2)).toEqual(['parallelogram', 'square']);
    expect(names(3)).toEqual(['trapezoid', 'trapezoid']);
    expect(names(4)).toEqual(['parallelogram', 'parallelogram', 'rectangle', 'square', 'trapezoid']);
  });

  it('every assembly the engine accepts as a quadrilateral is convex, fills its hull, and has area n/2 (so the oracle is valid for the whole search)', () => {
    for (const n of [2, 3, 4]) {
      for (const entry of enumerateQuadAssemblies(n, BOARD)) {
        expect(area2(entry.corners)).toBe(n);
        expect(entry.facts.convex).toBe(true);
        expect(area2(hull(entry.pieces.flatMap((p) => oraclePieceCorners(p))))).toBe(n);
      }
    }
  });

  it('EXHAUSTIVE: for 2 and 3 pieces the evaluator agrees with the oracle on every arrangement and every goal', () => {
    const goals: ComposeGoal[] = ['anyQuad', 'square', 'rectangle', 'rectangleNotSquare', 'parallelogramNotRectangle', 'trapezoid'];
    for (const n of [2, 3]) {
      const evaluators = goals.map((goal) => ({ goal, evaluate: composeEvaluator({ n, goal }) }));
      const pick = (start: number, left: number, chosen: Piece[]): void => {
        if (left === 0) {
          const value = encodePieces(chosen);
          for (const { goal, evaluate } of evaluators) expect(evaluate(value).correct, `${value} ${goal}`).toBe(oracleAccepts(chosen, goal));
          return;
        }
        for (let i = start; i < ALL.length; i += 1) pick(i + 1, left - 1, [...chosen, ALL[i]]);
      };
      pick(0, n, []);
    }
  });

  it('SAMPLED: 60000 random and neighbouring arrangements of 4 pieces agree with the oracle for every goal', () => {
    const goals: ComposeGoal[] = ['anyQuad', 'square', 'rectangle', 'rectangleNotSquare', 'parallelogramNotRectangle', 'trapezoid'];
    const evaluators = goals.map((goal) => ({ goal, evaluate: composeEvaluator({ n: 4, goal }) }));
    const r = createSeededRandom(5);
    let accepted = 0;
    for (let i = 0; i < 60000; i += 1) {
      const chosen: Piece[] = [];
      const first = ALL[Math.floor(r() * ALL.length)];
      chosen.push(first);
      while (chosen.length < 4) {
        // half of the time stay near the first piece, so connected shapes are common
        const near = r() < 0.7;
        const p = near ? { x: Math.max(0, Math.min(3, first.x + Math.floor(r() * 3) - 1)), y: Math.max(0, Math.min(3, first.y + Math.floor(r() * 3) - 1)), o: Math.floor(r() * 4) as Piece['o'] } : ALL[Math.floor(r() * ALL.length)];
        if (!chosen.some((c) => c.x === p.x && c.y === p.y && c.o === p.o)) chosen.push(p);
      }
      const value = encodePieces(chosen);
      for (const { goal, evaluate } of evaluators) {
        const engine = evaluate(value).correct;
        expect(engine, `${value} ${goal}`).toBe(oracleAccepts(chosen, goal));
        if (engine) accepted += 1;
      }
    }
    expect(accepted).toBeGreaterThan(50);
  });

  it('every task spec is solvable, the stored solution is accepted, and the same shape in another place or turn is accepted too', () => {
    for (const spec of COMPOSE_SPECS) {
      const solution = solveGoal(spec.n, spec.goal, BOARD);
      expect(solution, `${spec.n} ${spec.goal}`).not.toBeNull();
      const evaluate = composeEvaluator(spec);
      expect(evaluate(encodePieces(solution!)).correct).toBe(true);
      const entries = enumerateQuadAssemblies(spec.n, BOARD).filter((e) => goalHolds(spec.goal, e.facts));
      expect(entries.length).toBeGreaterThan(1); // many placements, all accepted
      for (const entry of entries) expect(evaluate(encodePieces(entry.pieces)).correct).toBe(true);
    }
  });

  it('wrong attempts get the matching feedback', () => {
    const evaluate = composeEvaluator({ n: 2, goal: 'square' });
    expect(evaluate('').messageKey).toMatch(/compose\.empty$/);
    expect(evaluate('0,0,0').messageKey).toMatch(/compose\.count$/);
    expect(evaluate('0,0,0;0,0,1').messageKey).toMatch(/compose\.overlap$/);
    expect(evaluate('0,0,0;3,3,2').messageKey).toMatch(/compose\.separate$/);
    const parallelogram = quadShapeCatalog(2, BOARD).find((e) => e.facts.name === 'parallelogram')!;
    expect(evaluate(encodePieces(parallelogram.pieces)).messageKey).toMatch(/compose\.wrongShape$/); // a parallelogram is not a square
    expect(evaluate('zzz').messageKey).toMatch(/compose\.invalid$/);
    expect(composeEvaluator({ n: 3, goal: 'trapezoid' })('0,0,0;0,0,2;1,0,0').correct).toBe(true);
    expect(composeEvaluator({ n: 3, goal: 'trapezoid' })('0,0,0;0,0,2;2,0,0').messageKey).toMatch(/separate$/);
  });
});

describe('perimeter comparison is exact', () => {
  it('compares a + b*sqrt(2) lengths correctly for every pair of small counts (no float equality)', () => {
    for (let a1 = 0; a1 <= 12; a1 += 1) for (let b1 = 0; b1 <= 12; b1 += 1) for (let a2 = 0; a2 <= 12; a2 += 1) for (let b2 = 0; b2 <= 12; b2 += 1) {
      const diff = a1 + b1 * Math.SQRT2 - (a2 + b2 * Math.SQRT2);
      const expected = (a1 === a2 && b1 === b2) ? 0 : (Math.abs(diff) < 1e-12 ? NaN : Math.sign(diff));
      expect(comparePerimeters({ legs: a1, diagonals: b1 }, { legs: a2, diagonals: b2 })).toBe(expected);
    }
  });

  it('outline edge counts: a 2 by 1 rectangle has 6 short sides; the tilted square has 4 long sides', () => {
    const rect = quadShapeCatalog(4, BOARD).find((e) => e.facts.name === 'rectangle')!;
    expect(outlineEdgeCounts(rect.corners)).toEqual({ legs: 6, diagonals: 0 });
    const sq = quadShapeCatalog(4, BOARD).find((e) => e.facts.name === 'square')!;
    expect(outlineEdgeCounts(sq.corners)).toEqual({ legs: 0, diagonals: 4 });
  });
});
