import { describe, expect, it, vi } from 'vitest';
import { buildGeo4Session, decodeGridPoints, decodeIds, encodeGridPoints, type Geo4Difficulty, type Geo4Question } from '../question';
import { generatePolygonsQuestions, FAMILIES } from '../units/polygons/questions';
import {
  arePerpendicular,
  dist,
  fitToStage,
  isConvexPolygon,
  reflexVertices,
  validatePolygon,
  type Pt,
} from '../math';
import type { GeoScene } from '../scene';
import {
  classifyQuad,
  makeApart,
  makeCrossing,
  makeNonPolygon,
  makeOpen,
  makePolygon,
  makeQuad,
  minRightDeviation,
  QUAD_KINDS,
  type PolyStyle,
} from '../units/polygons/shapes';
import { CONSTRUCT_SPECS, GRID, parseGridAnswer, sampleGridPolygon, symmetric, unmetCondition } from '../units/polygons/gridTasks';
import { createSeededRandom } from '../../utils/seededRandom';

vi.setConfig({ testTimeout: 120_000 });

const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);

function questionsFor(seed: number, level: Geo4Difficulty, count = 20): Geo4Question[] {
  return generatePolygonsQuestions({ difficulty: level, count, seed }).map((t) => t.payload!);
}

const polyPts = (scene: GeoScene, id: string): Pt[] => {
  const poly = scene.polygons!.find((p) => p.id === id)!;
  return poly.vertices.map((v) => scene.points.find((p) => p.id === v)!);
};
const sceneFigureIds = (scene: GeoScene): string[] => (scene.polygons ?? []).map((p) => p.id);

/** Is the scene polygon a valid, closed polygon? */
const isClosedValid = (scene: GeoScene, id: string): boolean => {
  const poly = scene.polygons!.find((p) => p.id === id)!;
  return !poly.open && validatePolygon(polyPts(scene, id)).ok;
};

const solutionIds = (q: Geo4Question): string[] => decodeIds(q.solution);

describe('polygons: session sweep', () => {
  it('every question is sound, accepts its solution, rejects a wrong answer with an explanation', () => {
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        for (const q of questionsFor(seed, level)) {
          expect(q.evaluate(q.solution).correct).toBe(true);
          const wrong = q.evaluate('\u0000 nothing \u0000');
          expect(wrong.correct).toBe(false);
          expect(wrong.messageKey).toMatch(/^geometry4\.polygons\./);
        }
      }
    }
  });

  it('generates every declared family at every level it lists, and nothing else', () => {
    for (const level of LEVELS) {
      const seen = new Set<string>();
      for (const seed of SEEDS.slice(0, 40)) for (const q of questionsFor(seed, level)) seen.add(q.family);
      const expected = FAMILIES.filter((f) => f.difficulties.includes(level)).map((f) => f.family);
      expect([...seen].sort()).toEqual([...expected].sort());
    }
    expect(new Set(FAMILIES.map((f) => f.family)).size).toBe(FAMILIES.length);
    for (const f of FAMILIES) expect(f.skill.length).toBeGreaterThan(20);
  });

  it('is reproducible for a seed', () => {
    const a = generatePolygonsQuestions({ difficulty: 'intermediate', count: 10, seed: 7 }).map((t) => t.payload!.id + t.payload!.solution);
    const b = generatePolygonsQuestions({ difficulty: 'intermediate', count: 10, seed: 7 }).map((t) => t.payload!.id + t.payload!.solution);
    expect(a).toEqual(b);
  });

  it('uses the interaction types the spec asks for', () => {
    const types: Record<Geo4Difficulty, Set<string>> = { basic: new Set(), intermediate: new Set(), advanced: new Set() };
    for (const level of LEVELS) for (const seed of SEEDS.slice(0, 30)) for (const q of questionsFor(seed, level)) types[level].add(q.response.type);
    expect(types.basic).toEqual(new Set(['choice', 'count', 'select']));
    expect(types.intermediate).toEqual(new Set(['choice', 'count', 'select']));
    expect(types.advanced).toEqual(new Set(['grid', 'choice', 'select']));
  });
});

describe('polygons: figures in every scene', () => {
  it('stay inside the stage with a margin, with readable (non-overlapping) letters and dots', () => {
    for (const level of LEVELS) {
      for (const seed of SEEDS.slice(0, 60)) {
        for (const q of questionsFor(seed, level)) {
          const scenes: GeoScene[] = [];
          if (q.scene) scenes.push(q.scene);
          if (q.response.type === 'choice') for (const o of q.response.options) if (o.scene) scenes.push(o.scene);
          for (const scene of scenes) {
            for (const p of scene.points) {
              if (p.dot === false) continue; // label anchors may sit in the margin band
              expect(p.x).toBeGreaterThanOrEqual(5);
              expect(p.x).toBeLessThanOrEqual(315);
              expect(p.y).toBeGreaterThanOrEqual(5);
              expect(p.y).toBeLessThanOrEqual(315);
            }
            for (const c of scene.circles ?? []) {
              expect(c.cx - c.r).toBeGreaterThanOrEqual(5);
              expect(c.cx + c.r).toBeLessThanOrEqual(315);
              expect(c.cy - c.r).toBeGreaterThanOrEqual(5);
              expect(c.cy + c.r).toBeLessThanOrEqual(315);
            }
            // Dots never sit on top of each other.
            const dotted = scene.points.filter((p) => p.dot !== false);
            for (let i = 0; i < dotted.length; i += 1) for (let j = i + 1; j < dotted.length; j += 1) expect(dist(dotted[i], dotted[j])).toBeGreaterThan(14);
            // Letters keep clear of every dot (anchor sits 20px left of where the letter is drawn).
            for (const label of scene.points.filter((p) => p.dot === false && p.label)) {
              const drawn = { x: label.x + 20, y: label.y };
              for (const d of dotted) expect(dist(drawn, d)).toBeGreaterThan(14);
              for (const poly of scene.polygons ?? []) {
                const pts = poly.vertices.map((v) => scene.points.find((p) => p.id === v)!);
                for (let i = 0; i < pts.length; i += 1) {
                  const a = pts[i];
                  const b = pts[(i + 1) % pts.length];
                  const t = Math.max(0, Math.min(1, ((drawn.x - a.x) * (b.x - a.x) + (drawn.y - a.y) * (b.y - a.y)) / (dist(a, b) ** 2 || 1)));
                  expect(dist(drawn, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })).toBeGreaterThan(8);
                }
              }
            }
          }
        }
      }
    }
  });
});

describe('polygons: geometric invariants per family', () => {
  const sweep = (family: string, level: Geo4Difficulty | Geo4Difficulty[], visit: (q: Geo4Question) => void, seeds = SEEDS) => {
    const levels = Array.isArray(level) ? level : [level];
    let seen = 0;
    for (const lv of levels) {
      for (const seed of seeds) {
        for (const q of questionsFor(seed, lv)) {
          if (q.family !== family) continue;
          seen += 1;
          visit(q);
        }
      }
    }
    expect(seen).toBeGreaterThan(20);
  };

  it('isPolygon: the answer follows from the drawn coordinates', () => {
    sweep('isPolygon', ['basic', 'intermediate'], (q) => {
      const scene = q.scene!;
      const polygons = sceneFigureIds(scene);
      let isPoly: boolean;
      if (polygons.length === 0) isPoly = false; // circle or separate pieces
      else isPoly = isClosedValid(scene, 'fig');
      expect(q.solution).toBe(isPoly ? 'yes' : 'no');
      if (scene.circles?.length) expect(isPoly).toBe(false);
    });
  });

  it('countSides / countVertices: the answer equals the number of vertices of a valid polygon', () => {
    for (const family of ['countSides', 'countVertices']) {
      sweep(family, ['basic', 'intermediate'], (q) => {
        expect(isClosedValid(q.scene!, 'fig')).toBe(true);
        expect(Number(q.solution)).toBe(q.scene!.polygons![0].vertices.length);
        expect(q.evaluate(String(Number(q.solution) + 1)).correct).toBe(false);
        expect(q.evaluate('abc').correct).toBe(false);
      });
    }
  });

  it('nameFromFigure: the named option matches the vertex count; distractors are other names', () => {
    sweep('nameFromFigure', ['basic', 'intermediate'], (q) => {
      expect(isClosedValid(q.scene!, 'fig')).toBe(true);
      expect(q.solution).toBe(`n${q.scene!.polygons![0].vertices.length}`);
      if (q.response.type === 'choice') expect(q.response.options).toHaveLength(4);
    });
  });

  it('selectType: exactly one figure has the requested number of sides', () => {
    sweep('selectType', 'basic', (q) => {
      const want = Number(/\.n(\d)$/.exec(q.promptKey)![1]);
      const scene = q.scene!;
      const ids = sceneFigureIds(scene);
      const matching = ids.filter((id) => polyPts(scene, id).length === want);
      expect(matching).toEqual(solutionIds(q));
      for (const id of ids) expect(isClosedValid(scene, id)).toBe(true);
      expect(new Set(ids.map((id) => polyPts(scene, id).length)).size).toBe(ids.length);
    });
  });

  it('selectAllPolygons: correct set = valid closed polygons; others are open or self-crossing', () => {
    sweep('selectAllPolygons', ['intermediate', 'advanced'], (q) => {
      const scene = q.scene!;
      const ids = sceneFigureIds(scene);
      expect(ids).toHaveLength(6);
      const valid = ids.filter((id) => isClosedValid(scene, id));
      expect(valid.sort()).toEqual(solutionIds(q));
      expect(valid.length).toBeGreaterThanOrEqual(2);
      expect(valid.length).toBeLessThanOrEqual(4);
      for (const id of ids.filter((i) => !valid.includes(i))) {
        const poly = scene.polygons!.find((p) => p.id === id)!;
        const check = validatePolygon(polyPts(scene, id));
        expect(poly.open === true || (!check.ok && check.problem === 'selfIntersection')).toBe(true);
      }
      // Wrong picks are explained specifically.
      const nonPoly = ids.find((i) => !valid.includes(i))!;
      const evaluation = q.evaluate(nonPoly);
      expect(evaluation.correct).toBe(false);
      expect(evaluation.messageKey).toMatch(/fb\.sa\.not\.(open|crossing)$/);
      expect(evaluation.marks![nonPoly]).toBe('wrong');
      // Missing one polygon is called out and marked as missing.
      if (valid.length > 1) {
        const partial = q.evaluate(valid.slice(1).join(','));
        expect(partial.correct).toBe(false);
        expect(partial.marks![valid[0]]).toBe('missing');
        expect(partial.messageKey).toMatch(/fb\.sa\.missed/);
      }
    });
  });

  it('selectAllSides: correct = exactly the figures with the asked number of vertices', () => {
    sweep('selectAllSides', 'intermediate', (q) => {
      const scene = q.scene!;
      const want = Number(q.promptParams!.n);
      const ids = sceneFigureIds(scene);
      for (const id of ids) expect(isClosedValid(scene, id)).toBe(true);
      expect(ids.filter((id) => polyPts(scene, id).length === want).sort()).toEqual(solutionIds(q));
      expect(solutionIds(q).length).toBeGreaterThanOrEqual(1);
      expect(solutionIds(q).length).toBeLessThanOrEqual(3);
      const other = ids.find((i) => !solutionIds(q).includes(i))!;
      expect(q.evaluate(other).messageKey).toMatch(/fb\.ss\.extra$/);
    });
  });

  it('selectConcave: correct = polygons that are not convex (a reflex vertex exists)', () => {
    sweep('selectConcave', 'intermediate', (q) => {
      const scene = q.scene!;
      const ids = sceneFigureIds(scene);
      const concave = ids.filter((id) => {
        const pts = polyPts(scene, id);
        expect(validatePolygon(pts).ok).toBe(true);
        const hasReflex = reflexVertices(pts).length > 0;
        expect(hasReflex).toBe(!isConvexPolygon(pts));
        return hasReflex;
      });
      expect(concave.sort()).toEqual(solutionIds(q));
      expect(concave.length).toBeGreaterThanOrEqual(1);
      expect(concave.length).toBeLessThan(6);
    });
  });

  it('whichIsPolygon: exactly one option is a closed valid polygon, the rest each have one flaw', () => {
    sweep('whichIsPolygon', ['intermediate', 'advanced'], (q) => {
      if (q.response.type !== 'choice') throw new Error('expected choice');
      const valid = q.response.options.filter((o) => {
        const scene = o.scene!;
        const poly = scene.polygons?.[0];
        return poly !== undefined && !poly.open && validatePolygon(polyPts(scene, poly.id)).ok;
      });
      expect(valid.map((o) => o.id)).toEqual([q.solution]);
      expect(q.response.options).toHaveLength(4);
      // The three non-polygons are of three different kinds.
      const kinds = q.response.options
        .filter((o) => o.id !== q.solution)
        .map((o) => (o.scene!.circles?.length ? 'circle' : !o.scene!.polygons?.length ? 'apart' : o.scene!.polygons[0].open ? 'open' : 'crossing'));
      expect(new Set(kinds).size).toBe(3);
    });
  });

  it('verbalDescription: exactly one figure fits the description', () => {
    sweep('verbalDescription', 'intermediate', (q) => {
      const scene = q.scene!;
      const n = Number(q.promptParams!.n);
      const mode = /verbal\.(\w+)$/.exec(q.promptKey)![1];
      const fits = sceneFigureIds(scene).filter((id) => {
        const pts = polyPts(scene, id);
        expect(validatePolygon(pts).ok).toBe(true);
        const convex = isConvexPolygon(pts);
        if (pts.length !== n) return false;
        if (mode === 'dent') return !convex;
        if (mode === 'noDent') return convex;
        return true;
      });
      expect(fits).toEqual(solutionIds(q));
      expect(fits).toHaveLength(1);
    });
  });

  it('squareRect: markings are true to the coordinates and the answer follows from them', () => {
    sweep('squareRect', 'intermediate', (q) => {
      const scene = q.scene!;
      const pts = scene.points.slice(0, 4);
      const kind = classifyQuad(pts);
      expect(q.solution).toBe(kind === 'square' ? 'square' : kind === 'rectangle' ? 'rectangle' : 'neither');
      const side = (i: number) => dist(pts[i], pts[(i + 1) % 4]);
      const ticks = scene.segments!.map((s) => s.ticks);
      for (let i = 0; i < 4; i += 1) {
        for (let j = i + 1; j < 4; j += 1) {
          if (ticks[i] === undefined || ticks[j] === undefined) continue;
          expect(Math.abs(side(i) - side(j)) < 1e-6 * 320).toBe(ticks[i] === ticks[j]);
        }
      }
      const rights = (scene.angles ?? []).length;
      expect(rights).toBe(kind === 'square' || kind === 'rectangle' ? 4 : 0);
      for (const a of scene.angles ?? []) {
        const v = scene.points.find((p) => p.id === a.vertex)!;
        const p1 = scene.points.find((p) => p.id === a.a)!;
        const p2 = scene.points.find((p) => p.id === a.b)!;
        expect(arePerpendicular(v, p1, v, p2)).toBe(true);
      }
      if (kind !== 'square' && kind !== 'rectangle') expect(minRightDeviation(pts)).toBeGreaterThan(20);
    });
  });

  it('selectRectSquare: correct = classified from coordinates; no near-right distractors', () => {
    sweep('selectRectSquare', 'intermediate', (q) => {
      const scene = q.scene!;
      const squares = /Squares$/.test(q.promptKey);
      const ids = sceneFigureIds(scene);
      const hits = ids.filter((id) => {
        const pts = polyPts(scene, id);
        const kind = classifyQuad(pts);
        if (kind !== 'square' && kind !== 'rectangle') expect(minRightDeviation(pts)).toBeGreaterThan(20);
        return squares ? kind === 'square' : kind === 'square' || kind === 'rectangle';
      });
      expect(hits.sort()).toEqual(solutionIds(q));
      expect(hits.length).toBeGreaterThanOrEqual(1);
    });
  });

  it('sidesAndVertices: the stated number is the answer', () => {
    sweep('sidesAndVertices', 'intermediate', (q) => {
      const fromPrompt = q.promptParams ? Number(q.promptParams.n) : Number(/\.n(\d)$/.exec(q.promptKey)![1]);
      expect(Number(q.solution)).toBe(fromPrompt);
    });
  });
});

describe('polygons: advanced grid construction', () => {
  const gridQs = (family: string, seeds = SEEDS): Geo4Question[] => {
    const out: Geo4Question[] = [];
    for (const seed of seeds) for (const q of questionsFor(seed, 'advanced')) if (q.family === family) out.push(q);
    return out;
  };

  it('constructNGon: any valid n-gon is accepted, never compared to a template', () => {
    const qs = gridQs('constructNGon');
    expect(qs.length).toBeGreaterThan(30);
    const random = createSeededRandom(99);
    for (const q of qs) {
      const n = Number(/\.n(\d)$/.exec(q.promptKey)![1]);
      const sol = decodeGridPoints(q.solution);
      expect(sol).toHaveLength(n);
      expect(validatePolygon(sol).ok).toBe(true);
      // different valid shapes, different starting corner, reversed order, flipped and moved
      for (let t = 0; t < 5; t += 1) {
        const other = sampleGridPolygon(random, n);
        expect(other).not.toBeNull();
        expect(q.evaluate(encodeGridPoints(other!)).correct).toBe(true);
      }
      expect(q.evaluate(encodeGridPoints([...sol].reverse())).correct).toBe(true);
      expect(q.evaluate(encodeGridPoints([...sol.slice(1), sol[0]])).correct).toBe(true);
      expect(q.evaluate(encodeGridPoints(symmetric(random, sol))).correct).toBe(true);
      // wrong number of sides
      const fewer = sampleGridPolygon(random, n - 1)!;
      const wrongCount = q.evaluate(encodeGridPoints(fewer));
      expect(wrongCount.correct).toBe(false);
      expect(wrongCount.messageKey).toMatch(/fb\.grid\.wrongCount$/);
      expect(wrongCount.messageParams).toEqual({ count: n - 1, want: n });
    }
  });

  it('gives a specific explanation for every way a construction can fail', () => {
    const q = gridQs('constructNGon').find((x) => x.promptKey.endsWith('.n4'))!;
    const ev = (pts: [number, number][]) => q.evaluate(encodeGridPoints(pts.map(([x, y]) => ({ x, y }))));
    expect(ev([[0, 0], [2, 0]]).messageKey).toMatch(/tooFew$/);
    expect(ev([[0, 0], [2, 0], [2, 0], [0, 2]]).messageKey).toMatch(/zero$/);
    const collinear = ev([[0, 0], [2, 0], [4, 0], [4, 3]]);
    expect(collinear.messageKey).toMatch(/collinear$/);
    expect(collinear.messageParams).toEqual({ k: 2 });
    expect(ev([[0, 0], [3, 3], [3, 0], [0, 3]]).messageKey).toMatch(/cross$/); // bow-tie
    expect(ev([[0, 0], [4, 0], [2, 0], [2, 3]]).messageKey).toMatch(/overlap$/); // hairpin: sides lie on each other
    expect(ev([[0, 0], [4, 0], [4, 4], [2, 0], [0, 4]]).messageKey).toMatch(/(overlap|cross)$/); // touches a non-neighbour side
    expect(ev([[0, 0], [3, 0], [3, 3], [0, 3]]).correct).toBe(true); // a square is a valid quadrilateral
    expect(q.evaluate('1,2;x,y').messageKey).toMatch(/invalid$/);
    expect(q.evaluate('9,9;1,1;2,2').messageKey).toMatch(/invalid$/); // off the grid
    expect(q.evaluate('').messageKey).toMatch(/invalid$|tooFew$/);
  });

  it('completeUnfinished: the drawn sides must stay; any valid completion is accepted', () => {
    const qs = gridQs('completeUnfinished');
    expect(qs.length).toBeGreaterThan(30);
    for (const q of qs) {
      const n = Number(/\.n(\d)$/.exec(q.promptKey)![1]);
      const given = q.scene!.points.map((p) => ({ x: (p.x - GRID.originX) / GRID.spacing, y: (p.y - GRID.originY) / GRID.spacing }));
      expect(given.length).toBeGreaterThanOrEqual(3);
      expect(given.length).toBeLessThan(n);
      for (const g of given) expect(Number.isInteger(g.x) && Number.isInteger(g.y)).toBe(true);
      const sol = decodeGridPoints(q.solution);
      expect(validatePolygon(sol).ok).toBe(true);
      expect(sol).toHaveLength(n);
      // reversed / re-started solutions are still the same polygon
      expect(q.evaluate(encodeGridPoints([...sol].reverse())).correct).toBe(true);
      expect(q.evaluate(encodeGridPoints([...sol.slice(2), ...sol.slice(0, 2)])).correct).toBe(true);
      // a valid n-gon that ignores the given sides is rejected with the keep-the-sides explanation
      const random = createSeededRandom(n + given.length);
      for (let t = 0; t < 40; t += 1) {
        const other = sampleGridPolygon(random, n);
        if (!other) continue;
        const keeps = given.slice(0, -1).every((g, i) => {
          const a = other.findIndex((p) => p.x === g.x && p.y === g.y);
          const b = other.findIndex((p) => p.x === given[i + 1].x && p.y === given[i + 1].y);
          return a >= 0 && b >= 0 && (Math.abs(a - b) === 1 || Math.abs(a - b) === n - 1);
        });
        const ev = q.evaluate(encodeGridPoints(other));
        expect(ev.correct).toBe(keeps);
        if (!keeps) expect(ev.messageKey).toMatch(/keepGiven$/);
      }
    }
  });

  it('constructWithProperty: examples satisfy their specs; every property failure has its own message', () => {
    for (const spec of CONSTRUCT_SPECS) {
      const check = validatePolygon(spec.example);
      expect(check.ok && check.sides).toBe(spec.n);
      expect(unmetCondition(spec.example, spec.conds)).toBeNull();
    }
    const qs = gridQs('constructWithProperty');
    expect(qs.length).toBeGreaterThan(30);
    const byId = new Set<string>();
    for (const q of qs) {
      const id = q.promptKey.split('.').pop()!;
      byId.add(id);
      const spec = CONSTRUCT_SPECS.find((s) => s.id === id)!;
      expect(q.evaluate(q.solution).correct).toBe(true);
      const sol = decodeGridPoints(q.solution);
      expect(sol).toHaveLength(spec.n);
      expect(unmetCondition(sol, spec.conds)).toBeNull();
    }
    expect(byId.size).toBe(CONSTRUCT_SPECS.length);
    const find = (id: string) => qs.find((q) => q.promptKey.endsWith(`.${id}`));
    const ev = (q: Geo4Question, pts: [number, number][]) => q.evaluate(encodeGridPoints(pts.map(([x, y]) => ({ x, y }))));
    // Parallel: a trapezoid and a parallelogram and a rectangle all work; a kite-like quad does not.
    const par = find('parQuad')!;
    expect(ev(par, [[0, 0], [4, 0], [3, 2], [1, 2]]).correct).toBe(true); // trapezoid
    expect(ev(par, [[0, 0], [3, 0], [4, 2], [1, 2]]).correct).toBe(true); // parallelogram
    expect(ev(par, [[0, 0], [4, 0], [4, 3], [0, 3]]).correct).toBe(true); // rectangle: still has parallel sides
    expect(ev(par, [[0, 0], [4, 1], [2, 2], [0, 4]])).toMatchObject({ correct: false });
    expect(ev(par, [[0, 0], [4, 1], [3, 3], [0, 4]]).messageKey).toMatch(/need\.parallel$/);
    // Parallel and no right angle: a rectangle fails with the noRight message.
    const pnr = find('parNoRight');
    if (pnr) expect(ev(pnr, [[0, 0], [4, 0], [4, 3], [0, 3]]).messageKey).toMatch(/need\.noRight$/);
    const two = find('twoParQuad');
    if (two) {
      expect(ev(two, [[0, 0], [4, 0], [3, 2], [1, 2]]).messageKey).toMatch(/need\.twoParallel$/); // trapezoid has only one pair
      expect(ev(two, [[0, 0], [3, 0], [4, 2], [1, 2]]).correct).toBe(true);
      expect(ev(two, [[0, 0], [3, 0], [3, 2], [0, 2]]).messageKey).toMatch(/need\.noRight$/);
    }
    const rnr = find('rightQuadNotRect');
    if (rnr) {
      expect(ev(rnr, [[0, 0], [4, 0], [4, 3], [0, 3]]).messageKey).toMatch(/need\.notRectangle$/);
      expect(ev(rnr, [[0, 0], [4, 0], [4, 2], [1, 2]]).correct).toBe(true);
      expect(ev(rnr, [[0, 0], [4, 1], [3, 3], [0, 4]]).messageKey).toMatch(/need\.right$/);
    }
    const dent = find('dentQuad');
    if (dent) {
      expect(ev(dent, [[0, 0], [4, 0], [4, 4], [0, 4]]).messageKey).toMatch(/need\.dent$/);
      expect(ev(dent, [[0, 0], [4, 0], [1, 1], [0, 4]]).correct).toBe(true);
    }
    // sides count is checked before the property
    expect(ev(par, [[0, 0], [4, 0], [4, 3], [2, 4], [0, 3]]).messageKey).toMatch(/wrongCount$/);
  });

  it('whyNotPolygon / satisfiesDefinition / statementCorrection: exactly one best answer and a distinct explanation', () => {
    for (const q of gridQs('whyNotPolygon')) {
      if (q.response.type !== 'choice') throw new Error('choice');
      const kind = q.solution;
      const scene = q.scene!;
      if (kind === 'circle') expect(scene.circles).toHaveLength(1);
      if (kind === 'apart') expect(scene.polygons ?? []).toHaveLength(0);
      if (kind === 'open') expect(scene.polygons![0].open).toBe(true);
      if (kind === 'crossing') {
        const check = validatePolygon(polyPts(scene, 'fig'));
        expect(!check.ok && check.problem).toBe('selfIntersection');
      }
      const ids = q.response.options.map((o) => o.id);
      expect(ids).toHaveLength(4);
      // no contradictory options: an open path is never offered together with "pieces not joined" and vice versa
      if (kind === 'open') expect(ids).not.toContain('apart');
      if (kind === 'apart') expect(ids).not.toContain('open');
      if (kind === 'circle') expect(ids).not.toContain('few');
      expect(ids.some((i) => ['regular', 'symmetric', 'few'].includes(i))).toBe(true);
      for (const id of ids.filter((i) => i !== kind)) expect(q.evaluate(id).correct).toBe(false);
      const decoy = ids.find((i) => ['regular', 'symmetric', 'few'].includes(i))!;
      expect(q.evaluate(decoy).messageKey).toMatch(new RegExp(`fb\\.why\\.${decoy}$`));
    }
    for (const q of gridQs('satisfiesDefinition')) {
      const claimed = Number(/\.n(\d)$/.exec(q.promptKey)![1]);
      const scene = q.scene!;
      const poly = scene.polygons![0];
      const pts = polyPts(scene, poly.id);
      const valid = !poly.open && validatePolygon(pts).ok;
      if (q.solution === 'yes') {
        expect(valid && pts.length === claimed).toBe(true);
      } else if (q.solution === 'count') {
        expect(valid && pts.length !== claimed).toBe(true);
      } else {
        expect(valid).toBe(false);
        expect(pts.length).toBe(claimed); // as many corners as claimed: counting alone would mislead
      }
    }
    const seenStatements = new Set<string>();
    for (const q of gridQs('statementCorrection')) {
      if (q.response.type !== 'choice') throw new Error('choice');
      expect(q.response.options.map((o) => o.id).sort()).toEqual(['d1', 'd2', 'ok']);
      expect(q.solution).toBe('ok');
      seenStatements.add(q.noteKey!);
      expect(q.evaluate('d1').correct).toBe(false);
    }
    expect(seenStatements.size).toBe(11);
  });

  it('puts the correct choice in varied positions', () => {
    const positions = new Set<number>();
    for (const q of gridQs('statementCorrection')) if (q.response.type === 'choice') positions.add(q.response.options.findIndex((o) => o.id === 'ok'));
    expect(positions.size).toBe(3);
  });
});

describe('polygons: shape generators', () => {
  const R = (seed: number) => createSeededRandom(seed);

  it('regular, uneven convex and dented polygons are valid for every number of sides, in every rotation', () => {
    for (let seed = 1; seed <= 150; seed += 1) {
      const random = R(seed);
      for (let n = 3; n <= 8; n += 1) {
        for (const style of ['regular', 'convex', 'concave'] as PolyStyle[]) {
          if (style === 'concave' && n < 4) continue;
          const fig = makePolygon(random, n, style);
          expect(fig.pts).toHaveLength(n);
          const check = validatePolygon(fig.pts);
          expect(check.ok).toBe(true);
          expect(fig.convex).toBe(style !== 'concave');
          expect(isConvexPolygon(fig.pts)).toBe(style !== 'concave');
          if (style === 'concave') expect(reflexVertices(fig.pts).length).toBeGreaterThanOrEqual(1);
          const rotation = random() * 360;
          const placed = fitToStage(fig.pts, { rotation, size: 320, margin: 40 });
          const again = validatePolygon(placed);
          expect(again.ok).toBe(true);
          expect(isConvexPolygon(placed)).toBe(fig.convex);
          expect(reflexVertices(placed).length).toBe(reflexVertices(fig.pts).length);
          for (const p of placed) {
            expect(p.x).toBeGreaterThanOrEqual(39.9);
            expect(p.x).toBeLessThanOrEqual(280.1);
          }
        }
      }
    }
  });

  it('regular polygons have equal sides; uneven ones do not', () => {
    const random = R(5);
    for (let n = 3; n <= 8; n += 1) {
      const reg = makePolygon(random, n, 'regular');
      const sides = reg.pts.map((p, i) => dist(p, reg.pts[(i + 1) % n]));
      expect(Math.max(...sides) - Math.min(...sides)).toBeLessThan(1e-9);
      if (n >= 4) {
        const uneven = makePolygon(random, n, 'convex');
        const us = uneven.pts.map((p, i) => dist(p, uneven.pts[(i + 1) % n]));
        expect(Math.max(...us) / Math.min(...us)).toBeGreaterThanOrEqual(1.2);
      }
    }
  });

  it('a triangle cannot be dented', () => {
    expect(() => makePolygon(R(1), 3, 'concave')).toThrow();
  });

  it('non-polygons each have exactly one flaw', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const random = R(seed);
      const open = makeOpen(random);
      expect(open.pts.length).toBeGreaterThanOrEqual(4);
      expect(validatePolygon(open.pts).ok).toBe(true); // the path, once closed, would be a polygon: one side is missing
      const cross = makeCrossing(random);
      const check = validatePolygon(cross.pts);
      expect(!check.ok && check.problem).toBe('selfIntersection');
      const apart = makeApart(random);
      for (const [a, b] of apart.pieces) expect(dist(a, b)).toBeGreaterThan(0.1);
      // consecutive pieces leave a visible gap
      apart.pieces.forEach(([, end], i) => expect(dist(end, apart.pieces[(i + 1) % apart.pieces.length][0])).toBeGreaterThan(0.1));
      expect(makeNonPolygon(random, 'circle').kind).toBe('circle');
    }
  });

  it('every quadrilateral family is classified from coordinates, with no near-right angles unless it is a rectangle', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const random = R(seed);
      for (const kind of QUAD_KINDS) {
        const pts = makeQuad(random, kind);
        expect(classifyQuad(fitToStage(pts, { rotation: random() * 360 }))).toBe(kind);
        if (kind !== 'square' && kind !== 'rectangle') expect(minRightDeviation(pts)).toBeGreaterThan(20);
      }
    }
  });

  it('the grid is parsed strictly', () => {
    expect(parseGridAnswer('0,0;7,7')).toEqual([{ x: 0, y: 0 }, { x: 7, y: 7 }]);
    expect(parseGridAnswer('8,0')).toBeNull();
    expect(parseGridAnswer('1.5,2')).toBeNull();
    expect(parseGridAnswer('a,b')).toBeNull();
    expect(parseGridAnswer('-1,0')).toBeNull();
  });
});

describe('polygons: variety and orientation', () => {
  it('rotates figures through many orientations and puts the answer in varied positions', () => {
    const bins = new Set<number>();
    const answerSlots = new Set<string>();
    for (const seed of SEEDS) {
      for (const q of questionsFor(seed, 'basic')) {
        if (q.family === 'countSides' && q.scene) {
          const pts = polyPts(q.scene, 'fig');
          const angle = (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) * 180) / Math.PI;
          bins.add(Math.floor((angle + 180) / 30));
        }
        if (q.family === 'selectType') answerSlots.add(q.solution);
      }
    }
    expect(bins.size).toBeGreaterThanOrEqual(10);
    expect(answerSlots.size).toBeGreaterThanOrEqual(4);
  });

  it('builds sessions of 5, 10 and 20 questions', () => {
    for (const count of [5, 10, 20]) for (const level of LEVELS) expect(buildGeo4Session(FAMILIES, { difficulty: level, count, seed: 3 })).toHaveLength(count);
  });
});
