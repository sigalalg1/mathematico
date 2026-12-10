import { describe, expect, it, vi } from 'vitest';
import { cornerDegrees, minNonRightDeviation, quadFacts, quadMemberships, triangleFacts } from '../exact';
import { classifyTriangle } from '../math';
import { STATEMENTS } from '../units/quadrilaterals/recognition';
import { KIND_NAME, makeLatticeQuad, MIN_VISIBLE_DEVIATION, type LatticeKind } from '../units/quadrilaterals/figures';
import { createSeededRandom } from '../../utils/seededRandom';
import { latticeTuples, oracleQuad, type P } from './quadOracle';

vi.setConfig({ testTimeout: 180_000 });

describe('exact quadrilateral facts agree with an independent oracle on EVERY quadrilateral of a 4x4 lattice', () => {
  it('names, right angles, parallel pairs and the inclusion flags (43680 ordered tuples)', () => {
    let proper = 0;
    const seen = new Set<string>();
    for (const t of latticeTuples(4)) {
      const o = oracleQuad(t);
      const f = quadFacts(t);
      if (!o) {
        expect(f, JSON.stringify(t)).toBeNull();
        continue;
      }
      proper += 1;
      expect(f, JSON.stringify(t)).not.toBeNull();
      expect(f!.name).toBe(o.name);
      expect(f!.rightCorners.length).toBe(o.rights);
      expect(f!.parallelPairCount).toBe(o.parallelPairs);
      expect(f!.isSquare).toBe(o.isSquare);
      expect(f!.isRectangle).toBe(o.isRectangle);
      expect(f!.isRhombus).toBe(o.isRhombus);
      expect(f!.isParallelogram).toBe(o.isParallelogram);
      expect(f!.isTrapezoid).toBe(o.isTrapezoid);
      expect(f!.convex).toBe(o.convex);
      seen.add(o.name);
    }
    expect(proper).toBeGreaterThan(10000);
    // every name occurs, so the comparison above is not vacuous
    expect([...seen].sort()).toEqual(['kite', 'other', 'parallelogram', 'rectangle', 'rhombus', 'square', 'trapezoid']);
  });

  it('inclusion: a square is a rectangle, a rhombus and a parallelogram; a trapezoid has exactly one pair (so no parallelogram is a trapezoid)', () => {
    for (const t of latticeTuples(4)) {
      const f = quadFacts(t);
      if (!f) continue;
      const m = quadMemberships(f);
      if (m.square) expect(m.rectangle && m.rhombus && m.parallelogram).toBe(true);
      if (m.rectangle || m.rhombus) expect(m.parallelogram).toBe(true);
      if (m.parallelogram) expect(m.trapezoid).toBe(false);
      if (m.trapezoid) expect(m.parallelogram).toBe(false);
      if (m.square) expect(m.trapezoid).toBe(false);
    }
  });

  it('is unchanged by turning by a quarter, flipping, moving, scaling, starting at another corner and reversing the order', () => {
    const r = createSeededRandom(11);
    const quarter = (p: P): P => ({ x: -p.y, y: p.x });
    for (let n = 0; n < 4000; n += 1) {
      const t: P[] = [0, 1, 2, 3].map(() => ({ x: Math.floor(r() * 7), y: Math.floor(r() * 7) }));
      const f = quadFacts(t);
      if (!f) continue;
      const k = 1 + Math.floor(r() * 5);
      const moved = t.map((p) => quarter(p)).map((p) => ({ x: p.x * k + 3, y: -p.y * k - 2 }));
      const start = Math.floor(r() * 4);
      const cyc = [0, 1, 2, 3].map((i) => t[(start + i) % 4]);
      const rev = [cyc[0], cyc[3], cyc[2], cyc[1]];
      for (const variant of [moved, cyc, rev]) {
        const g = quadFacts(variant)!;
        expect(g.name).toBe(f.name);
        expect(g.rightCorners.length).toBe(f.rightCorners.length);
        expect(g.parallelPairCount).toBe(f.parallelPairCount);
      }
    }
  });

  it('refuses non-integer coordinates and degenerate figures instead of guessing', () => {
    expect(quadFacts([{ x: 0, y: 0 }, { x: 1.5, y: 0 }, { x: 1.5, y: 1 }, { x: 0, y: 1 }])).toBeNull();
    expect(quadFacts([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }])).toBeNull(); // three collinear
    expect(quadFacts([{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 2, y: 0 }, { x: 0, y: 2 }])).toBeNull(); // bow tie
    expect(quadFacts([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 2 }])).toBeNull(); // repeated point
    expect(quadFacts([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }])).toBeNull();
  });
});

describe('near-right-angle spacing (exact dot products versus the angle in degrees)', () => {
  it('a corner is exactly right if and only if its dot product is 0, and the nearest whole-number corners are visibly different', () => {
    // every pair of lattice side vectors up to 12: dot 0 <=> exactly 90 degrees; otherwise the angle is not within 1e-9 of 90
    let nearest = 90;
    for (let ax = -12; ax <= 12; ax += 1) for (let ay = -12; ay <= 12; ay += 1) {
      if (ax === 0 && ay === 0) continue;
      for (let bx = -12; bx <= 12; bx += 1) for (let by = -12; by <= 12; by += 1) {
        if (bx === 0 && by === 0) continue;
        const dot = ax * bx + ay * by;
        const cross = ax * by - ay * bx;
        const deg = (Math.atan2(Math.abs(cross), dot) * 180) / Math.PI;
        if (dot === 0) expect(Math.abs(deg - 90)).toBeLessThan(1e-9);
        else {
          expect(Math.abs(deg - 90)).toBeGreaterThan(1e-9);
          if (cross !== 0) nearest = Math.min(nearest, Math.abs(deg - 90));
        }
      }
    }
    // Whole-number vectors can differ from a right angle by a fraction of a degree, which is why generators enforce a minimum spacing for figures a student must judge.
    expect(nearest).toBeLessThan(1);
  });

  it('every figure the generators make has right angles that are exact and every other corner at least the minimum deviation away', () => {
    const kinds = Object.keys(KIND_NAME) as LatticeKind[];
    for (const kind of kinds) {
      for (let seed = 1; seed <= 400; seed += 1) {
        const q = makeLatticeQuad(createSeededRandom(seed * 17 + kind.length), kind, { orientation: 'any', near: true });
        expect(minNonRightDeviation(q.pts), `${kind} ${seed}`).toBeGreaterThanOrEqual(MIN_VISIBLE_DEVIATION);
        q.facts.cornerDot.forEach((d, i) => {
          if (d === 0) expect(Math.abs(cornerDegrees(q.pts, i) - 90)).toBeLessThan(1e-9);
        });
      }
    }
  });
});

describe('statements about families are checked against every lattice quadrilateral', () => {
  const rows: { square: boolean; rectangle: boolean; rhombus: boolean; parallelogram: boolean; trapezoid: boolean }[] = [];
  for (const t of latticeTuples(4)) {
    const o = oracleQuad(t);
    if (o) rows.push({ square: o.isSquare, rectangle: o.isRectangle, rhombus: o.isRhombus, parallelogram: o.isParallelogram, trapezoid: o.isTrapezoid });
  }

  it.each(STATEMENTS.map((s) => [s.id, s] as const))('%s has the stated truth value', (_id, s) => {
    const has = rows.filter((r) => r[s.from as 'square']);
    expect(has.length).toBeGreaterThan(0);
    const truth = s.quantifier === 'all' ? has.every((r) => r[s.to as 'square']) : has.some((r) => !r[s.to as 'square']);
    expect(truth).toBe(s.truth);
  });
});

describe('exact triangle facts', () => {
  it('agree with the tolerance-based classifier on every non-degenerate triangle of a 5x5 lattice, and equilateral never occurs', () => {
    const pts: P[] = [];
    for (let x = 0; x < 5; x += 1) for (let y = 0; y < 5; y += 1) pts.push({ x, y });
    let count = 0;
    for (const a of pts) for (const b of pts) for (const c of pts) {
      const f = triangleFacts(a, b, c);
      if (!f) continue;
      count += 1;
      const g = classifyTriangle(a, b, c);
      expect(f.sides).toBe(g.sides);
      expect(f.angles).toBe(g.angles);
      expect(f.atLeastTwoEqual).toBe(g.atLeastTwoEqual);
      expect(f.sides).not.toBe('equilateral');
    }
    expect(count).toBeGreaterThan(10000);
  });
});
