import { describe, expect, it, vi } from 'vitest';
import { createSeededRandom } from '../../utils/seededRandom';
import {
  areAdjacent,
  diagonalPlacement,
  diagonalsFromVertex,
  fitToStage,
  isConvexPolygon,
  pointOnSegment,
  polygonDiagonals,
  rotatePoint,
  samePoint,
  segmentKey,
  validatePolygon,
  type Pt,
} from '../math';
import { decodeIds, encodeIds, type Geo4Difficulty, type Geo4Question } from '../question';
import { FAMILIES, generateDiagonalsQuestions } from '../units/diagonals/questions';
import { drawEvaluator } from '../units/diagonals/grading';
import { makePolygon, sceneProblem } from '../units/diagonals/geometry';

vi.setConfig({ testTimeout: 120_000 });

const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
const SEEDS = 150;

interface Item {
  difficulty: Geo4Difficulty;
  seed: number;
  q: Geo4Question;
}

const all: Item[] = [];
for (let seed = 1; seed <= SEEDS; seed += 1) {
  for (const difficulty of LEVELS) {
    for (const entry of generateDiagonalsQuestions({ difficulty, count: 20, seed })) all.push({ difficulty, seed, q: entry.payload! });
  }
}
const of = (family: string): Item[] => all.filter((i) => i.q.family === family);

interface Shape {
  ids: string[];
  pts: Pt[];
  /** Scene segments classified from coordinates/ids. */
  diagonals: string[];
  sides: string[];
  decoys: string[];
}

/** Rebuilds the polygon a question shows from its scene (polygon outline, or the labelled vertices). */
function shapeOf(q: Geo4Question): Shape {
  const scene = q.scene!;
  const at = new Map(scene.points.map((p) => [p.id, p]));
  const ids = scene.polygons?.[0] ? scene.polygons[0].vertices : scene.points.filter((p) => p.label && /^[A-Z]$/.test(p.label)).map((p) => p.id);
  const pts = ids.map((id) => ({ x: at.get(id)!.x, y: at.get(id)!.y }));
  const diagonals: string[] = [];
  const sides: string[] = [];
  const decoys: string[] = [];
  for (const s of scene.segments ?? []) {
    const i = ids.indexOf(s.a);
    const j = ids.indexOf(s.b);
    if (i < 0 || j < 0) decoys.push(s.id);
    else if (areAdjacent(ids.length, i, j)) sides.push(s.id);
    else diagonals.push(s.id);
  }
  return { ids, pts, diagonals, sides, decoys };
}

function wrongAnswers(q: Geo4Question): string[] {
  const r = q.response;
  if (r.type === 'choice') return r.options.filter((o) => !q.evaluate(o.id).correct).map((o) => o.id);
  if (r.type === 'count') return ['99', 'abc'];
  if (r.type === 'select') {
    const solution = decodeIds(q.solution);
    const other = (q.scene!.segments ?? []).map((s) => s.id).find((id) => !solution.includes(id));
    return [''].concat(other ? [other] : []);
  }
  const shape = shapeOf(q);
  return [segmentKey(shape.ids[0], shape.ids[1])];
}

describe('diagonals question generator (seed sweep)', () => {
  it('generates 150 seeds x 3 levels x 20 questions', () => {
    expect(all).toHaveLength(SEEDS * 3 * 20);
  });

  it('every declared family appears at every level it declares, and only there', () => {
    for (const difficulty of LEVELS) {
      const seen = new Set(all.filter((i) => i.difficulty === difficulty).map((i) => i.q.family));
      const declared = new Set(FAMILIES.filter((f) => f.difficulties.includes(difficulty)).map((f) => f.family));
      expect([...seen].sort()).toEqual([...declared].sort());
    }
    expect(new Set(FAMILIES.map((f) => f.family)).size).toBe(FAMILIES.length);
    for (const f of FAMILIES) expect(f.skill.length).toBeGreaterThan(20);
  });

  it('every solution is accepted, every wrong answer is rejected with an explanation, and nothing throws', () => {
    for (const { q } of all) {
      expect(q.evaluate(q.solution).correct, `${q.id} solution`).toBe(true);
      const wrong = wrongAnswers(q);
      expect(wrong.length, `${q.family} has a wrong answer`).toBeGreaterThan(0);
      for (const value of wrong) {
        const result = q.evaluate(value);
        expect(result.correct, `${q.id} wrong "${value}"`).toBe(false);
        expect(result.messageKey.length).toBeGreaterThan(0);
      }
      for (const junk of ['', ',', '-', 'A-A', 'Z-Q', '\u0000', '1,2,3', 'A-B-C']) expect(() => q.evaluate(junk)).not.toThrow();
    }
  });

  it('uses draw, select, count and choice interactions at the right levels', () => {
    const types = (level: Geo4Difficulty) => new Set(all.filter((i) => i.difficulty === level).map((i) => i.q.response.type));
    expect(types('basic')).toEqual(new Set(['choice']));
    for (const level of ['intermediate', 'advanced'] as const) for (const t of ['choice', 'select', 'draw', 'count']) expect(types(level).has(t as never), `${level} ${t}`).toBe(true);
  });

  it('every figure is a valid polygon inside the stage with legible labels', () => {
    for (const { q } of all) {
      if (q.family === 'compare-counts' || q.family === 'growth-pattern') {
        if (q.scene) expect(sceneProblem(q.scene), q.id).toBeNull();
        continue;
      }
      if (!q.scene) {
        expect(['true-false', 'growth-pattern']).toContain(q.family);
        continue;
      }
      const { ids, pts } = shapeOf(q);
      expect(ids.length, q.id).toBeGreaterThanOrEqual(3);
      expect(ids.length).toBeLessThanOrEqual(7);
      expect(validatePolygon(pts).ok, `${q.id} polygon`).toBe(true);
      for (const p of q.scene.points) {
        expect(p.x).toBeGreaterThanOrEqual(8);
        expect(p.x).toBeLessThanOrEqual(312);
        expect(p.y).toBeGreaterThanOrEqual(8);
        expect(p.y).toBeLessThanOrEqual(312);
      }
      expect(sceneProblem(q.scene), q.id).toBeNull();
    }
  });

  it('positions, sizes and answer slots vary', () => {
    const firstVertices = new Set(of('identify-diagonal').map((i) => shapeOf(i.q).pts[0].x.toFixed(0)));
    expect(firstVertices.size).toBeGreaterThan(30);
    const slots = new Set(of('identify-diagonal').map((i) => (i.q.response.type === 'choice' ? i.q.response.options.findIndex((o) => o.id === i.q.solution) : -1)));
    expect(slots.size).toBeGreaterThanOrEqual(3);
    const letters = new Set(of('identify-diagonal').map((i) => shapeOf(i.q).ids[0]));
    expect(letters.size).toBeGreaterThanOrEqual(3);
    const sizes = new Set(of('draw-all-diagonals').map((i) => shapeOf(i.q).ids.length));
    expect(sizes).toEqual(new Set([4, 5, 6]));
  });
});

describe('diagonals: unit-specific invariants', () => {
  it('select-all: exactly the drawn diagonals are right; sides and mid-side segments are rejected with the right explanation', () => {
    for (const { q } of [...of('select-all-diagonals'), ...of('rotated-diagonals')]) {
      const shape = shapeOf(q);
      expect(decodeIds(q.solution).sort()).toEqual([...shape.diagonals].sort());
      expect(shape.diagonals.length).toBeGreaterThanOrEqual(2);
      for (const side of shape.sides) {
        const r = q.evaluate(encodeIds([...shape.diagonals, side]));
        expect(r.correct).toBe(false);
        expect(r.messageKey).toMatch(/selAll\.side$/);
        expect(r.marks![side]).toBe('wrong');
      }
      for (const decoy of shape.decoys) {
        const r = q.evaluate(encodeIds([...shape.diagonals, decoy]));
        expect(r.messageKey).toMatch(/selAll\.decoy$/);
      }
      if (shape.diagonals.length > 1) {
        const partial = q.evaluate(encodeIds(shape.diagonals.slice(1)));
        expect(partial.correct).toBe(false);
        expect(partial.messageKey).toMatch(/selAll\.missing$/);
        expect(partial.marks![shape.diagonals[0]]).toBe('missing');
      }
    }
    expect(of('select-all-diagonals').some((i) => shapeOf(i.q).decoys.length > 0)).toBe(true);
  });

  it('a segment that ends mid-side is drawn without a dot or a letter and lies on a side but not at a vertex', () => {
    const items = [...of('not-a-diagonal'), ...of('count-displayed-diagonals'), ...of('select-all-diagonals'), ...of('find-wrong-segment'), ...of('external-vs-invalid')];
    let mid = 0;
    for (const { q } of items) {
      const shape = shapeOf(q);
      for (const p of q.scene!.points.filter((x) => x.dot === false)) {
        expect(p.label).toBeUndefined();
        expect(shape.ids).not.toContain(p.id);
        expect(shape.pts.some((v) => samePoint(v, p))).toBe(false);
        const onSide = shape.pts.some((a, i) => pointOnSegment(p, a, shape.pts[(i + 1) % shape.pts.length]));
        if (onSide) mid += 1;
      }
    }
    expect(mid).toBeGreaterThan(20);
    for (const { q } of of('not-a-diagonal')) {
      const shape = shapeOf(q);
      expect(shape.diagonals).toHaveLength(2);
      expect(shape.decoys).toHaveLength(1);
      expect(q.solution).toBe(shape.decoys[0]);
    }
  });

  it('draw one / from a vertex: every valid diagonal is accepted, adjacent vertices are allowed and explained', () => {
    for (const { q } of of('draw-one-diagonal')) {
      const { ids } = shapeOf(q);
      for (const key of polygonDiagonals(ids)) expect(q.evaluate(key).correct, key).toBe(true);
      const side = q.evaluate(segmentKey(ids[0], ids[1]));
      expect(side.correct).toBe(false);
      expect(side.messageKey).toMatch(/draw\.side$/);
      const wrap = q.evaluate(segmentKey(ids[0], ids[ids.length - 1]));
      expect(wrap.messageKey).toMatch(/draw\.side$/);
      const two = polygonDiagonals(ids).slice(0, 2);
      if (two.length === 2) expect(q.evaluate(encodeIds(two)).messageKey).toMatch(/tooMany$/);
      expect(q.evaluate('').messageKey).toMatch(/draw\.none$/);
    }
    for (const { q } of of('draw-from-vertex')) {
      const { ids } = shapeOf(q);
      const vertex = /⁦?([A-Z])/.exec('')?.[1] ?? q.promptParams!.v as string;
      const valid = diagonalsFromVertex(ids, vertex);
      expect(valid).toHaveLength(ids.length - 3);
      for (const key of valid) expect(q.evaluate(key).correct).toBe(true);
      const elsewhere = polygonDiagonals(ids).find((k) => !valid.includes(k));
      if (elsewhere) {
        const r = q.evaluate(elsewhere);
        expect(r.correct).toBe(false);
        expect(r.messageKey).toMatch(/notFromVertex$/);
        expect(r.messageParams).toMatchObject({ v: vertex });
      }
    }
  });

  it('draw ALL from a vertex / all diagonals: complete sets only; AC = CA; duplicates are not counted twice; order is free', () => {
    for (const { q } of of('draw-all-from-vertex')) {
      const { ids } = shapeOf(q);
      const vertex = q.promptParams!.v as string;
      const valid = diagonalsFromVertex(ids, vertex);
      expect(decodeIds(q.solution).sort()).toEqual([...valid].sort());
      if (valid.length > 1) {
        const partial = q.evaluate(valid[0]);
        expect(partial.correct).toBe(false);
        expect(partial.messageKey).toMatch(/fromAll\.missing$/);
        for (const key of valid.slice(1)) for (const end of key.split('-')) if (end !== vertex) expect(partial.marks![end]).toBe('missing');
      }
      expect(q.evaluate([...valid].reverse().join(',')).correct).toBe(true);
      expect(q.evaluate(valid.map((k) => k.split('-').reverse().join('-')).join(',')).correct).toBe(true);
    }
    for (const { q } of [...of('draw-all-diagonals'), ...of('concave-draw-all')]) {
      const { ids } = shapeOf(q);
      const valid = polygonDiagonals(ids);
      expect(valid).toHaveLength((ids.length * (ids.length - 3)) / 2);
      expect(decodeIds(q.solution).sort()).toEqual([...valid].sort());
      expect(q.evaluate(`${valid.join(',')},${valid[0]}`).correct).toBe(true);
      const missing = q.evaluate(valid.slice(1).join(','));
      expect(missing.correct).toBe(false);
      expect(missing.messageParams!.count).toBe(1);
      const withSide = q.evaluate([...valid, segmentKey(ids[0], ids[1])].join(','));
      expect(withSide.correct).toBe(false);
      expect(withSide.messageKey).toMatch(/draw\.side$/);
      const wrapSide = q.evaluate([...valid, segmentKey(ids[0], ids[ids.length - 1])].join(','));
      expect(wrapSide.messageKey).toMatch(/draw\.side$/);
    }
  });

  it('concave polygons: outside diagonals are required, accepted and explained', () => {
    for (const { q } of of('concave-draw-all')) {
      const { ids, pts } = shapeOf(q);
      expect(isConvexPolygon(pts)).toBe(false);
      const outside = polygonDiagonals(ids).filter((k) => {
        const [a, b] = k.split('-');
        return diagonalPlacement(pts, ids.indexOf(a), ids.indexOf(b)) !== 'inside';
      });
      expect(outside.length).toBeGreaterThan(0);
      const ok = q.evaluate(q.solution);
      expect(ok.correct).toBe(true);
      expect(ok.messageKey).toMatch(/concDraw\.ok$/);
      expect(String(ok.messageParams!.outside).split(', ').sort()).toEqual(outside.map((k) => k.replace('-', '')).sort());
      const withoutOutside = polygonDiagonals(ids).filter((k) => !outside.includes(k));
      const r = q.evaluate(withoutOutside.join(','));
      expect(r.correct).toBe(false);
      expect(r.messageKey).toMatch(/concDraw\.missing$/);
    }
    for (const { q } of of('concave-outside-select')) {
      const { ids, pts, diagonals } = shapeOf(q);
      expect(isConvexPolygon(pts)).toBe(false);
      const outside = diagonals.filter((k) => {
        const [a, b] = k.split('-');
        return diagonalPlacement(pts, ids.indexOf(a), ids.indexOf(b)) !== 'inside';
      });
      expect(decodeIds(q.solution).sort()).toEqual(outside.sort());
      expect(outside.length).toBeLessThan(diagonals.length);
      const inside = diagonals.find((k) => !outside.includes(k))!;
      expect(q.evaluate(encodeIds([...outside, inside])).messageKey).toMatch(/outSel\.inside$/);
    }
  });

  it('external vs invalid: the one real diagonal lies outside; the others end mid-side or at a non-vertex', () => {
    for (const { q } of of('external-vs-invalid')) {
      const { ids, pts, diagonals, decoys } = shapeOf(q);
      expect(diagonals).toHaveLength(1);
      expect(decoys).toHaveLength(2);
      const [a, b] = diagonals[0].split('-');
      expect(diagonalPlacement(pts, ids.indexOf(a), ids.indexOf(b))).toBe('outside');
      expect(q.solution).toBe(diagonals[0]);
      for (const d of decoys) expect(q.evaluate(d).correct).toBe(false);
    }
  });

  it('missing / complete: pre-drawn diagonals are scene segments; the student draws exactly the rest; repeating one is explained', () => {
    for (const { q } of [...of('draw-missing-diagonal'), ...of('complete-the-drawing'), ...of('which-diagonal-missing')]) {
      const { ids, diagonals } = shapeOf(q);
      const missing = polygonDiagonals(ids).filter((k) => !diagonals.includes(k));
      expect(missing.length).toBeGreaterThan(0);
      if (q.response.type === 'choice') expect(q.solution).toBe(missing[0]);
      else expect(decodeIds(q.solution).sort()).toEqual(missing.sort());
      if (q.response.type === 'draw' && diagonals.length > 0) {
        const again = q.evaluate(encodeIds([...missing, diagonals[0]]));
        expect(again.correct).toBe(false);
        expect(again.messageKey).toMatch(/draw\.already$/);
      }
    }
    expect(of('complete-the-drawing').some((i) => decodeIds(i.q.solution).length >= 3)).toBe(true);
  });

  it('count questions: the displayed count ignores sides and mid-side segments; the total is n(n-3)/2 and never needs a formula', () => {
    for (const { q } of of('count-displayed-diagonals')) {
      const { diagonals } = shapeOf(q);
      expect(q.solution).toBe(String(diagonals.length));
      expect(q.evaluate(String(diagonals.length + 1)).correct).toBe(false);
    }
    for (const { q } of of('count-all-diagonals')) {
      const { ids } = shapeOf(q);
      const n = ids.length;
      expect(q.solution).toBe(String((n * (n - 3)) / 2));
      expect(q.evaluate(String(n * (n - 3))).messageKey).toMatch(/countAll\.double$/);
      expect(q.evaluate(String(n - 3)).messageKey).toMatch(/countAll\.oneVertex$/);
      expect(n).toBeLessThanOrEqual(6);
    }
    for (const { q } of of('growth-sequence')) {
      const n = shapeOf(q).ids.length;
      expect(q.solution).toBe(String((n * (n - 3)) / 2));
      expect(q.evaluate(q.solution === '9' ? '8' : '13').messageParams).toMatchObject({ n });
    }
  });

  it('horizontal / vertical diagonals are decided from coordinates; a horizontal side is still a side', () => {
    let horizontalSides = 0;
    for (const { q } of of('horizontal-vertical-diagonal')) {
      const { ids, pts } = shapeOf(q);
      const horizontal = q.promptKey.endsWith('drawHorizontal');
      const axis = horizontal ? 'y' : 'x';
      const level = (k: string) => {
        const [a, b] = k.split('-');
        return Math.abs(pts[ids.indexOf(a)][axis] - pts[ids.indexOf(b)][axis]) < 1e-6;
      };
      const diagonals = polygonDiagonals(ids);
      const valid = diagonals.filter(level);
      expect(valid.length).toBeGreaterThan(0);
      for (const k of valid) expect(q.evaluate(k).correct, k).toBe(true);
      for (const k of diagonals.filter((d) => !level(d))) {
        const r = q.evaluate(k);
        expect(r.correct).toBe(false);
        expect(r.messageKey).toMatch(horizontal ? /notHorizontal$/ : /notVertical$/);
      }
      for (let i = 0; i < ids.length; i += 1) {
        const key = segmentKey(ids[i], ids[(i + 1) % ids.length]);
        if (level(key)) {
          horizontalSides += 1;
          expect(q.evaluate(key).messageKey).toMatch(/draw\.side$/);
        }
      }
    }
    expect(horizontalSides).toBeGreaterThan(0);
    const orientations = new Set(of('horizontal-vertical-diagonal').map((i) => i.q.promptKey));
    expect(orientations.size).toBe(2);
  });

  it('side-or-diagonal covers first/last adjacency; triangle has no diagonals', () => {
    let wrap = 0;
    for (const { q } of of('side-or-diagonal')) {
      const { ids } = shapeOf(q);
      const [a, b] = Object.values(q.promptParams!) as string[];
      const adjacent = areAdjacent(ids.length, ids.indexOf(a), ids.indexOf(b));
      expect(q.solution).toBe(adjacent ? 'side' : 'diagonal');
      if (Math.abs(ids.indexOf(a) - ids.indexOf(b)) === ids.length - 1) {
        wrap += 1;
        expect(q.evaluate('diagonal').messageKey).toMatch(/sideWrapWrong$/);
      }
    }
    expect(wrap).toBeGreaterThan(5);
    let triangles = 0;
    for (const { q } of of('triangle-diagonals')) {
      const n = shapeOf(q).ids.length;
      expect(q.solution).toBe(n === 3 ? 'no' : 'yes');
      if (n === 3) triangles += 1;
    }
    expect(triangles).toBeGreaterThan(20);
    for (const { q } of of('why-triangle-none')) expect(shapeOf(q).ids).toHaveLength(3);
  });

  it('identify / endpoints: exactly one diagonal among the options; AC and CA are never both offered', () => {
    for (const { q } of [...of('identify-diagonal'), ...of('diagonal-endpoints')]) {
      const { ids } = shapeOf(q);
      if (q.response.type !== 'choice') throw new Error('choice expected');
      const keys = q.response.options.map((o) => o.id);
      const diagonalKeys = keys.filter((k) => polygonDiagonals(ids).includes(k));
      if (q.family === 'identify-diagonal') expect(diagonalKeys).toEqual([q.solution]);
      expect(new Set(keys).size).toBe(keys.length);
      const names = q.response.options.map((o) => o.label!);
      expect(new Set(names.map((n) => [...n].sort().join(''))).size).toBe(names.length);
    }
  });

  it('compare-counts: the right answer follows the vertex counts, including equal counts for different shapes', () => {
    let same = 0;
    for (const { q } of of('compare-counts')) {
      const polys = q.scene!.polygons!.map((p) => p.vertices.length);
      const d = (n: number) => (n * (n - 3)) / 2;
      expect(q.solution).toBe(d(polys[0]) === d(polys[1]) ? 'same' : d(polys[0]) > d(polys[1]) ? 'first' : 'second');
      if (q.solution === 'same') {
        same += 1;
        const pts = (i: number) => q.scene!.polygons![i].vertices.map((id) => q.scene!.points.find((p) => p.id === id)!);
        expect(isConvexPolygon(pts(0)) && isConvexPolygon(pts(1))).toBe(false);
      }
    }
    expect(same).toBeGreaterThan(10);
  });

  it('true/false uses every statement, with an explanation for both answers', () => {
    const seen = new Set(of('true-false').map((i) => i.q.promptKey));
    expect(seen.size).toBe(11);
    for (const { q } of of('true-false')) {
      const truth = q.solution === 'true';
      expect(q.evaluate(truth ? 'false' : 'true').messageKey).toBe(q.evaluate(q.solution).messageKey);
    }
    const truths = of('true-false').map((i) => i.q.solution);
    expect(truths).toContain('true');
    expect(truths).toContain('false');
  });

  it('find-wrong-segment: exactly one segment is not a diagonal; tapping a diagonal explains why it is one', () => {
    for (const { q } of of('find-wrong-segment')) {
      const { diagonals, decoys } = shapeOf(q);
      expect(decoys).toHaveLength(1);
      expect(diagonals.length).toBeGreaterThanOrEqual(2);
      expect(q.solution).toBe(decoys[0]);
      expect(q.evaluate(diagonals[0]).messageKey).toMatch(/wrong\.isDiag$/);
    }
  });
});

describe('diagonals: mathematical edge cases', () => {
  const pentagon = ['A', 'B', 'C', 'D', 'E'];
  const evaluator = drawEvaluator({ ids: pentagon, mode: 'set', valid: polygonDiagonals(pentagon), okKey: 'ok' });

  it('first and last vertices are adjacent, AC = CA, and a diagonal set is order-free', () => {
    expect(areAdjacent(5, 0, 4)).toBe(true);
    expect(evaluator('A-E').messageKey).toMatch(/draw\.side$/);
    expect(evaluator('A-C,A-D,B-D,B-E,C-E').correct).toBe(true);
    expect(evaluator('C-E,B-E,D-B,D-A,C-A').correct).toBe(true);
    expect(evaluator('A-C,A-C,A-D,B-D,B-E,C-E').correct).toBe(true);
  });

  it('a vertex joined to itself, an unknown vertex or malformed text is invalid, never a crash', () => {
    for (const bad of ['A-A', 'A-Z', 'A', 'A-B-C', 'x-y']) {
      const r = evaluator(bad);
      expect(r.correct).toBe(false);
      expect(r.messageKey).toMatch(/draw\.invalid$/);
    }
  });

  it('a triangle has no diagonal, a quadrilateral has 2, a pentagon 5, a hexagon 9', () => {
    expect(polygonDiagonals(['A', 'B', 'C'])).toHaveLength(0);
    expect(polygonDiagonals(['A', 'B', 'C', 'D'])).toHaveLength(2);
    expect(polygonDiagonals(pentagon)).toHaveLength(5);
    expect(polygonDiagonals(['A', 'B', 'C', 'D', 'E', 'F'])).toHaveLength(9);
    expect(diagonalsFromVertex(['A', 'B', 'C', 'D', 'E', 'F'], 'A')).toEqual(['A-C', 'A-D', 'A-E']);
  });

  it('rotating a polygon changes neither which segments are diagonals nor where they run (inside / outside)', () => {
    const random = createSeededRandom(77);
    for (let i = 0; i < 40; i += 1) {
      const poly = makePolygon(random, { n: 5, shape: 'concave' });
      const placements = (pts: Pt[]) => polygonDiagonals(poly.ids).map((k) => {
        const [a, b] = k.split('-');
        return diagonalPlacement(pts, poly.ids.indexOf(a), poly.ids.indexOf(b));
      });
      const base = placements(poly.pts);
      for (const angle of [17, 90, 133, 250]) {
        const turned = poly.pts.map((p) => rotatePoint(p, angle, { x: 160, y: 160 }));
        expect(placements(turned)).toEqual(base);
        expect(placements(fitToStage(poly.pts, { rotation: angle }))).toEqual(base);
      }
    }
  });
});
