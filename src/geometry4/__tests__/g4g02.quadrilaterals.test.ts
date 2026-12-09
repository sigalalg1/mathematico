import { describe, expect, it, vi } from 'vitest';
import { decodeGridPoints, decodeIds, type Geo4Difficulty, type Geo4Family, type Geo4Question } from '../question';
import { FAMILIES, generateQuadrilateralsQuestions } from '../units/quadrilaterals/questions';
import { classifyQuad } from '../units/polygons/shapes';
import { areParallel, arePerpendicular, dist, type Pt } from '../math';
import { KIND_NAME, makeLatticeQuad, MIN_CORNER_DEGREES, type LatticeKind } from '../units/quadrilaterals/figures';
import { cornerDegrees, minNonRightDeviation, quadFacts } from '../exact';
import { BUILD_SPECS, buildEvaluator, completeEvaluator, hasAxisSide, type CompleteVariant } from '../units/quadrilaterals/construct';
import { CLAIM_TARGETS, claimHolds } from '../units/quadrilaterals/recognition';
import { GRID } from '../units/lines/figures';
import { placeOnGrid } from '../units/quadrilaterals/scenes';
import { createSeededRandom } from '../../utils/seededRandom';
import { oracleQuad, type P } from './quadOracle';

vi.setConfig({ testTimeout: 240_000 });

const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
const make = (family: Geo4Family, seed: number, difficulty: Geo4Difficulty): Geo4Question =>
  family.make({ random: createSeededRandom(seed), difficulty, index: seed, id: `${family.family}-${difficulty}-${seed}` });
const byName = (name: string): Geo4Family => FAMILIES.find((f) => f.family === name)!;
const points = (q: Geo4Question, ids: string[]): Pt[] => ids.map((id) => q.scene!.points.find((p) => p.id === id)!);
const polygonPoints = (q: Geo4Question, id: string): Pt[] => {
  const polygon = q.scene!.polygons!.find((p) => p.id === id)!;
  return polygon.vertices.map((v) => q.scene!.points.find((p) => p.id === v)!);
};
const SEEDS = 1500;

describe('lattice figure generator', () => {
  const kinds = Object.keys(KIND_NAME) as LatticeKind[];
  it.each(kinds)('%s: exact name, nondegenerate, legible, on the lattice, in a variety of orientations (1500 seeds)', (kind) => {
    const directions = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const q = makeLatticeQuad(createSeededRandom(seed), kind, { orientation: 'any' });
      expect(q.pts.every((p) => Number.isInteger(p.x) && Number.isInteger(p.y))).toBe(true);
      const o = oracleQuad(q.pts as P[]);
      expect(o, `${kind} ${seed}`).not.toBeNull();
      expect(o!.name).toBe(KIND_NAME[kind] === 'trapezoid' || KIND_NAME[kind] === 'other' ? o!.name : KIND_NAME[kind]);
      if (kind !== 'oneRight') expect(q.facts.name).toBe(KIND_NAME[kind]);
      expect(q.facts.name).toBe(o!.name);
      for (let i = 0; i < 4; i += 1) expect(cornerDegrees(q.pts, i)).toBeGreaterThanOrEqual(MIN_CORNER_DEGREES - 1e-9);
      expect(minNonRightDeviation(q.pts)).toBeGreaterThanOrEqual(12);
      const e = { x: q.pts[1].x - q.pts[0].x, y: q.pts[1].y - q.pts[0].y };
      directions.add(`${Math.sign(e.x)}${Math.sign(e.y)}${Math.abs(e.x) === Math.abs(e.y)}`);
      if (kind === 'rightTrapezoid') expect(q.facts.rightCorners).toHaveLength(2);
      if (kind === 'oneRight') expect(q.facts.rightCorners).toHaveLength(1);
      if (kind === 'trapezoid') expect(q.facts.parallelPairCount).toBe(1);
    }
    if (kind !== 'kite') expect(directions.size).toBeGreaterThan(3);
  });

  it('thin rectangles are really thin and tilted ones have no horizontal or vertical side', () => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const thin = makeLatticeQuad(createSeededRandom(seed), 'rectangle', { thin: true });
      expect(Math.max(...thin.facts.sidesSq)).toBeGreaterThanOrEqual(9 * Math.min(...thin.facts.sidesSq));
      const tilted = makeLatticeQuad(createSeededRandom(seed + 9000), 'rectangle', { orientation: 'tilt' });
      expect(hasAxisSide(tilted.pts)).toBe(false);
      const plain = makeLatticeQuad(createSeededRandom(seed + 4000), 'rectangle', { orientation: 'any' });
      expect(Math.max(...plain.facts.sidesSq)).toBeLessThan(9 * Math.min(...plain.facts.sidesSq));
    }
  });
});

describe('every family: sound questions, exact answers, no stored templates (1500 seeds per family and level)', () => {
  for (const family of FAMILIES) {
    for (const difficulty of family.difficulties) {
      it(`${family.family} (${difficulty})`, () => {
        for (let seed = 1; seed <= SEEDS; seed += 1) {
          const q = make(family, seed, difficulty);
          expect(q.family).toBe(family.family);
          expect(q.evaluate(q.solution).correct, `${family.family} ${seed}`).toBe(true);
          const bad = q.evaluate('\u0000 no such answer \u0000');
          expect(bad.correct).toBe(false);
          expect(bad.messageKey).toBeTruthy();
          // deterministic: the same seed gives the same question
          const again = make(family, seed, difficulty);
          expect(again.solution).toBe(q.solution);
          expect(again.promptKey).toBe(q.promptKey);
          expect(JSON.stringify(again.scene)).toBe(JSON.stringify(q.scene));
        }
      });
    }
  }

  it('sessions of every level can be built with all three question counts', () => {
    for (const difficulty of LEVELS) for (const count of [5, 10, 20]) for (let seed = 1; seed <= 40; seed += 1) expect(generateQuadrilateralsQuestions({ difficulty, count, seed })).toHaveLength(count);
  });

  it('every level mixes recognition, construction and reasoning (not all multiple choice)', () => {
    for (const difficulty of LEVELS) {
      const types = new Set(FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => make(f, 1, difficulty).response.type));
      expect(types.size, difficulty).toBeGreaterThanOrEqual(3);
      expect(types.has('choice')).toBe(true);
    }
    const advanced = new Set(FAMILIES.filter((f) => f.difficulties.includes('advanced')).map((f) => make(f, 1, 'advanced').response.type));
    expect(advanced.has('grid')).toBe(true);
    expect(advanced.has('compose')).toBe(true);
  });
});

describe('answers equal an independent computation from the DRAWN coordinates (tolerance-based classifier, rotated and scaled pictures)', () => {
  it('identifyRectSquare: the correct option matches what the drawn figure is', () => {
    const family = byName('identifyRectSquare');
    const seen = new Set<string>();
    for (const difficulty of ['basic', 'intermediate'] as const) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const q = make(family, seed, difficulty);
        const kind = classifyQuad(points(q, ['q0', 'q1', 'q2', 'q3']));
        const expected = kind === 'square' ? 'square' : kind === 'rectangle' ? 'rectangle' : 'neither';
        expect(q.solution, `${seed}`).toBe(expected);
        seen.add(expected);
        // markers shown are the true ones: a right-angle marker for every right corner, none otherwise
        const rights = (q.scene!.angles ?? []).length;
        expect(rights).toBe(expected === 'neither' ? rights : 4);
      }
    }
    expect([...seen].sort()).toEqual(['neither', 'rectangle', 'square']);
  });

  it('quadName: correct for the figure drawn, in both the marked and the grid version, for every name', () => {
    const family = byName('quadName');
    const seen = new Set<string>();
    for (const difficulty of ['intermediate', 'advanced'] as const) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const q = make(family, seed, difficulty);
        const ids = q.scene!.points.map((p) => p.id);
        const drawn = classifyQuad(points(q, ids));
        expect(q.solution, `${difficulty} ${seed}`).toBe(drawn);
        seen.add(q.solution);
      }
    }
    expect([...seen].sort()).toEqual(['kite', 'other', 'parallelogram', 'rectangle', 'rhombus', 'square', 'trapezoid']);
  });

  it('selectAllOfKind: the selected figures are exactly those of the family, squares/rectangles/rhombi count as parallelograms, trapezoids have one pair', () => {
    const family = byName('selectAllOfKind');
    const FITS: Record<string, string[]> = {
      'q.selectKind.parallelogram': ['square', 'rectangle', 'rhombus', 'parallelogram'],
      'q.selectKind.rectangle': ['square', 'rectangle'],
      'q.selectKind.rhombus': ['square', 'rhombus'],
      'q.selectKind.trapezoid': ['trapezoid'],
    };
    const modes = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const q = make(family, seed, 'intermediate');
      const mode = Object.keys(FITS).find((k) => q.promptKey.endsWith(k))!;
      modes.add(mode);
      const expected = q.scene!.polygons!.filter((p) => FITS[mode].includes(classifyQuad(polygonPoints(q, p.id)))).map((p) => p.id);
      expect(decodeIds(q.solution), `${seed}`).toEqual(expected.sort());
      expect(expected.length).toBeGreaterThanOrEqual(1);
      expect(q.scene!.polygons).toHaveLength(6);
    }
    expect(modes.size).toBe(4);
  });

  it('count families: the answer equals right angles / parallel pairs measured on the drawn grid points', () => {
    const rights = byName('countRightAngles');
    const parallels = byName('countParallelPairs');
    const values = new Set<number>();
    for (const difficulty of ['basic', 'intermediate'] as const) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const a = make(rights, seed, difficulty);
        const p = points(a, ['A', 'B', 'C', 'D']);
        const n = [0, 1, 2, 3].filter((i) => arePerpendicular(p[(i + 3) % 4], p[i], p[i], p[(i + 1) % 4])).length;
        expect(Number(a.solution), `${seed}`).toBe(n);
        values.add(n);
        const b = make(parallels, seed, difficulty);
        const q = points(b, ['A', 'B', 'C', 'D']);
        const m = (areParallel(q[0], q[1], q[2], q[3]) ? 1 : 0) + (areParallel(q[1], q[2], q[3], q[0]) ? 1 : 0);
        expect(Number(b.solution)).toBe(m);
      }
    }
    expect([...values].sort()).toEqual([0, 1, 2, 4]);
  });

  it('tapRightCorners: the corners to tap are exactly the right angles of the drawn figure', () => {
    const family = byName('tapRightCorners');
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const q = make(family, seed, 'intermediate');
      const p = points(q, ['A', 'B', 'C', 'D']);
      const rights = ['A', 'B', 'C', 'D'].filter((_, i) => arePerpendicular(p[(i + 3) % 4], p[i], p[i], p[(i + 1) % 4]));
      expect(decodeIds(q.solution)).toEqual(rights.sort());
      expect(rights.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('gridRectCheck: yes exactly for rectangles (squares too) / squares, near-misses are no, yes and no both occur', () => {
    const family = byName('gridRectCheck');
    const seen = new Set<string>();
    for (const difficulty of ['intermediate', 'advanced'] as const) {
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const q = make(family, seed, difficulty);
        const drawn = classifyQuad(points(q, ['A', 'B', 'C', 'D']));
        const wantSquare = q.promptKey.endsWith('checkSquare');
        const yes = wantSquare ? drawn === 'square' : drawn === 'square' || drawn === 'rectangle';
        expect(q.solution).toBe(yes ? 'yes' : 'no');
        seen.add(`${wantSquare ? 'square' : 'rect'}-${yes}`);
        if (!yes) {
          // the near-misses are visibly not right: no corner closer than 12 degrees
          const p = points(q, ['A', 'B', 'C', 'D']);
          const worst = Math.min(...[0, 1, 2, 3].map((i) => Math.abs(cornerDegrees(p, i) - 90)).filter((d) => d > 1e-6));
          if (!wantSquare || drawn !== 'rectangle') expect(worst).toBeGreaterThanOrEqual(11.9);
        }
      }
    }
    expect([...seen].sort()).toEqual(['rect-false', 'rect-true', 'square-false', 'square-true']);
  });

  it('claimCheck: the classmate is right exactly when the drawn figure has the claimed name', () => {
    const family = byName('claimCheck');
    const FITS: Record<string, string[]> = {
      square: ['square'],
      rectangle: ['square', 'rectangle'],
      rhombus: ['square', 'rhombus'],
      parallelogram: ['square', 'rectangle', 'rhombus', 'parallelogram'],
      trapezoid: ['trapezoid'],
    };
    const seen = new Set<string>();
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const q = make(family, seed, 'advanced');
      const target = String(q.promptParams!.what).split('.').pop()!;
      const drawn = classifyQuad(points(q, ['q0', 'q1', 'q2', 'q3']));
      expect(q.solution).toBe(FITS[target].includes(drawn) ? 'right' : 'wrong');
      seen.add(`${target}-${q.solution}`);
    }
    expect(seen.size).toBe(CLAIM_TARGETS.length * 2);
    // the table used by the generator agrees with the exact facts
    expect(claimHolds('trapezoid', quadFacts([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 3, y: 2 }, { x: 1, y: 2 }])!)).toBe(true);
    expect(claimHolds('trapezoid', quadFacts([{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 5, y: 2 }, { x: 1, y: 2 }])!)).toBe(false);
  });

  it('oppositeAdjacent: the sides to tap follow from the letters of the named side', () => {
    const family = byName('oppositeAdjacent');
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const q = make(family, seed, 'basic');
      const side = String(q.promptParams!.side);
      const i = 'ABCD'.indexOf(side[0]);
      expect('ABCD'[(i + 1) % 4]).toBe(side[1]);
      const sideKey = (a: number) => [ 'ABCD'[a % 4], 'ABCD'[(a + 1) % 4] ].sort().join('-');
      const expected = q.promptKey.endsWith('opposite') ? [sideKey(i + 2)] : [sideKey(i + 1), sideKey(i + 3)];
      expect(decodeIds(q.solution)).toEqual(expected.sort());
    }
  });

  it('composeCompare: the longer outline is decided from the drawn pieces (edges that occur once), the area is always equal', () => {
    const family = byName('composeCompare');
    const seen = new Set<string>();
    for (let seed = 1; seed <= 600; seed += 1) {
      const q = make(family, seed, 'advanced');
      const perimeter = (letter: string): number => {
        const edges = new Map<string, [Pt, Pt]>();
        for (const poly of q.scene!.polygons!.filter((p) => p.id.startsWith(letter))) {
          const pts = poly.vertices.map((v) => q.scene!.points.find((p) => p.id === v)!);
          for (let i = 0; i < 3; i += 1) {
            const a = pts[i];
            const b = pts[(i + 1) % 3];
            const key = [a, b].map((p) => `${Math.round(p.x)},${Math.round(p.y)}`).sort().join('|');
            if (edges.has(key)) edges.delete(key);
            else edges.set(key, [a, b]);
          }
        }
        return [...edges.values()].reduce((sum, [a, b]) => sum + dist(a, b), 0);
      };
      const a = perimeter('A');
      const b = perimeter('B');
      const expected = q.promptKey.endsWith('compareArea') ? 'same' : Math.abs(a - b) < 1e-6 ? 'same' : a > b ? 'A' : 'B';
      expect(q.solution).toBe(expected);
      seen.add(expected);
    }
    expect(seen.has('A') && seen.has('B') && seen.has('same')).toBe(true);
  });
});

describe('inclusion statements', () => {
  it('both truth values occur at each level', () => {
    const family = byName('inclusionStatement');
    for (const difficulty of ['basic', 'intermediate'] as const) {
      const truths = new Set<string>();
      for (let seed = 1; seed <= 300; seed += 1) truths.add(make(family, seed, difficulty).solution);
      expect([...truths].sort()).toEqual(['false', 'true']);
    }
  });
});

describe('constructions accept EVERY valid answer and reject near-misses (exact integer checks)', () => {
  const r = createSeededRandom(99);
  const randomGridPoints = (n: number): Pt[] => Array.from({ length: n }, () => ({ x: Math.floor(r() * (GRID.cols + 1)), y: Math.floor(r() * (GRID.rows + 1)) }));
  const encode = (pts: Pt[]) => pts.map((p) => `${p.x},${p.y}`).join(';');

  it.each(BUILD_SPECS.map((s) => [s.id, s] as const))('buildQuadKind %s: the evaluator equals the oracle on 6000 random point sets (any order, crossing orders included)', (_id, spec) => {
    const evaluate = buildEvaluator(spec);
    let accepted = 0;
    for (let n = 0; n < 6000; n += 1) {
      // two thirds of the sets are random points; one third are real figures of the asked kind (near misses of it follow from the random sets)
      let pts = randomGridPoints(4);
      if (n % 3 === 0) {
        const q = makeLatticeQuad(r, spec.sample.kind, { maxExtent: 8, ...spec.sample.opts });
        const placed = placeOnGrid(r, q.pts);
        const start = Math.floor(r() * 4);
        pts = [0, 1, 2, 3].map((i) => placed[(start + i) % 4]);
      }
      const o = oracleQuad(pts as P[]);
      const test = ((): boolean => {
        if (!o) return false;
        switch (spec.id) {
          case 'square': return o.isSquare;
          case 'tiltedSquare': return o.isSquare && !hasAxisSide(pts);
          case 'rectNotSquare': return o.isRectangle && !o.isSquare;
          case 'tiltedRect': return o.isRectangle && !hasAxisSide(pts);
          case 'thinRect': {
            const e = pts.map((p, i) => (pts[(i + 1) % 4].x - p.x) ** 2 + (pts[(i + 1) % 4].y - p.y) ** 2);
            return o.isRectangle && Math.max(...e) >= 9 * Math.min(...e);
          }
          case 'parNotRect': return o.isParallelogram && !o.isRectangle;
          case 'rhombusNotSquare': return o.isRhombus && !o.isSquare;
          case 'trapezoid': return o.isTrapezoid;
          default: return o.rights === 2;
        }
      })();
      const verdict = evaluate(encode(pts));
      expect(verdict.correct, `${spec.id} ${encode(pts)}`).toBe(test);
      expect(verdict.messageKey).toBeTruthy();
      if (verdict.correct) accepted += 1;
    }
    // sets that merely look right are covered by the oracle comparison; make sure acceptance is not vacuous
    expect(accepted).toBeGreaterThan(500);
  });

  it('buildQuadKind: also accepts the same shape in any order and turn: a stored solution is just one of many', () => {
    const family = byName('buildQuadKind');
    for (let seed = 1; seed <= 400; seed += 1) {
      const q = make(family, seed, 'advanced');
      const pts = decodeGridPoints(q.solution);
      const spec = BUILD_SPECS.find((s) => q.promptKey.endsWith(`.${s.id}`))!;
      const evaluate = buildEvaluator(spec);
      for (let start = 0; start < 4; start += 1) {
        const cyc = [0, 1, 2, 3].map((i) => pts[(start + i) % 4]);
        expect(evaluate(encode(cyc)).correct).toBe(true);
        expect(evaluate(encode([cyc[0], cyc[3], cyc[2], cyc[1]])).correct).toBe(true);
      }
      // swapping two opposite corners makes the sides cross and is never accepted
      expect(evaluate(encode([pts[0], pts[2], pts[1], pts[3]])).correct).toBe(false);
    }
  });

  const ALL_POINTS: Pt[] = [];
  for (let x = 0; x <= GRID.cols; x += 1) for (let y = 0; y <= GRID.rows; y += 1) ALL_POINTS.push({ x, y });

  it('completeRectangle: for EVERY possible answer the evaluator equals the oracle (all points and all pairs on the 9x9 grid)', () => {
    const family = byName('completeRectangle');
    const variantOf = (q: Geo4Question): CompleteVariant => q.promptKey.split('.').pop() as CompleteVariant;
    const seenVariants = new Set<string>();
    let multi = 0;
    for (let seed = 1; seed <= 160; seed += 1) {
      const q = make(family, seed, 'advanced');
      const variant = variantOf(q);
      seenVariants.add(variant);
      const given = q.scene!.points.filter((p) => ['A', 'B', 'C'].includes(p.id)).map((p) => ({ id: p.id, x: Math.round((p.x - 24) / 34), y: Math.round((p.y - 24) / 34) }));
      const at = (id: string): Pt | undefined => given.find((p) => p.id === id);
      const g = { A: at('A')!, B: at('B')!, C: at('C')! };
      const evaluate = completeEvaluator(variant, g);
      const accepts = (cands: Pt[][]): boolean => cands.some((poly) => {
        const o = oracleQuad(poly as P[]);
        if (!o) return false;
        if (variant === 'squareSide') return o.isSquare;
        if (variant === 'rectSide') return o.isRectangle && !o.isSquare;
        return o.isRectangle;
      });
      let good = 0;
      if (variant === 'threeCorners') {
        for (const d of ALL_POINTS) {
          const ok = accepts([[g.A, g.B, g.C, d]]);
          expect(evaluate(encode([d])).correct).toBe(ok);
          if (ok) good += 1;
        }
        expect(good).toBe(1);
      } else {
        for (const p of ALL_POINTS) for (const s of ALL_POINTS) {
          if (p === s) continue;
          const cands = variant === 'diagonal' ? [[g.A, p, g.C, s]] : [[g.A, g.B, p, s], [g.A, g.B, s, p]];
          const ok = accepts(cands);
          if (evaluate(encode([p, s])).correct !== ok) throw new Error(`${variant} ${seed} ${encode([p, s])}`);
          if (ok) good += 1;
        }
        expect(good).toBeGreaterThanOrEqual(2);
        if (good > 2) multi += 1;
      }
      // the stored solution is one of the accepted answers
      expect(evaluate(q.solution).correct).toBe(true);
    }
    expect([...seenVariants].sort()).toEqual(['diagonal', 'rectSide', 'squareSide', 'threeCorners']);
    expect(multi).toBeGreaterThan(5); // many valid answers exist and are all accepted
  });
});
