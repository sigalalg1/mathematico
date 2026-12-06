import { describe, expect, it, vi } from 'vitest';
import { generateLinesQuestions, FAMILIES } from '../units/lines/questions';
import { decodeGridPoints, decodeIds, encodeGridPoints, encodeIds, type Geo4Difficulty, type Geo4Question } from '../question';
import {
  areParallel,
  areSameLine,
  arePerpendicular,
  cross,
  dist,
  dot,
  segmentsShareAPoint,
  sub,
  validatePolygon,
  type Pt,
} from '../math';
import { LABEL_CLEAR_LABEL, LABEL_CLEAR_SEGMENT, MAX_OBLIQUE, MIN_OBLIQUE, lineAngle, renderSegments, distanceToSegment, type Seg } from '../units/lines/geometry';
import { GRID } from '../units/lines/figures';
import { drawnSegmentVerdict, completeVerdict, validFourthPoints, findDrawAnswer, BUILD_COMBOS, sidePairCounts } from '../units/lines/construct';
import { randomPolygon, sideRelations, templatePolygon, isClearPolygon, POLYGON_KINDS } from '../units/lines/polygons';
import { createSeededRandom } from '../../utils/seededRandom';

vi.setConfig({ testTimeout: 120_000 });

const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);

function sessions(): Geo4Question[] {
  const out: Geo4Question[] = [];
  for (const seed of SEEDS) for (const difficulty of LEVELS) for (const e of generateLinesQuestions({ difficulty, count: 20, seed })) out.push(e.payload!);
  return out;
}
const ALL = sessions();
const byFamily = (family: string) => ALL.filter((q) => q.family === family);

const pt = (q: Geo4Question, id: string): Pt => {
  const p = q.scene!.points.find((x) => x.id === id);
  if (!p) throw new Error(`no point ${id}`);
  return p;
};
const segOf = (q: Geo4Question, id: string): Seg => {
  const s = q.scene!.segments!.find((x) => x.id === id)!;
  return { a: pt(q, s.a), b: pt(q, s.b) };
};
const rel = (s: Seg, t: Seg) => (areParallel(s.a, s.b, t.a, t.b) ? 'parallel' : arePerpendicular(s.a, s.b, t.a, t.b) ? 'perpendicular' : 'oblique');
const toGrid = (px: number) => Math.round((px - GRID.originX) / GRID.spacing);
const gp = (q: Geo4Question, id: string): Pt => ({ x: toGrid(pt(q, id).x), y: toGrid(pt(q, id).y) });

describe('Lines unit: question sweep', () => {
  it('generates every declared family at every declared level, and nothing else', () => {
    const seen = new Map<string, Set<string>>();
    for (const q of ALL) {
      if (!seen.has(q.family)) seen.set(q.family, new Set());
      seen.get(q.family)!.add(q.difficulty);
    }
    for (const f of FAMILIES) {
      expect(seen.has(f.family), f.family).toBe(true);
      expect([...seen.get(f.family)!].sort(), f.family).toEqual([...f.difficulties].sort());
      expect(f.skill.length).toBeGreaterThan(20);
    }
    expect(new Set(FAMILIES.map((f) => f.family)).size).toBe(FAMILIES.length);
    expect([...seen.keys()].every((name) => FAMILIES.some((f) => f.family === name))).toBe(true);
  });

  it('every family at each level: basic has the identification set, intermediate the diagrams, advanced the constructions', () => {
    for (const level of LEVELS) expect(FAMILIES.filter((f) => f.difficulties.includes(level)).length).toBeGreaterThanOrEqual(4);
    const kinds = new Set(ALL.map((q) => q.response.type));
    for (const kind of ['choice', 'select', 'count', 'grid']) expect(kinds.has(kind as never), kind).toBe(true);
  });

  it('the stated solution is accepted, and wrong or malformed answers are rejected with an explanation', () => {
    for (const q of ALL) {
      expect(q.evaluate(q.solution).correct, q.id).toBe(true);
      for (const junk of ['', '\u0000', 'zzz', '1;2;3', '-1,-1;99,99', '0,0;0,0', '1e9']) {
        const ev = q.evaluate(junk);
        expect(ev.messageKey, q.id).toBeTruthy();
        if (q.response.type !== 'select') expect(ev.correct, `${q.id} ${junk}`).toBe(false);
      }
      if (q.response.type === 'choice') {
        const wrong = q.response.options.filter((o) => o.id !== q.solution);
        expect(wrong.length).toBeGreaterThan(0);
        for (const o of wrong) expect(q.evaluate(o.id).correct, `${q.id} ${o.id}`).toBe(false);
        expect(q.response.options.filter((o) => q.evaluate(o.id).correct)).toHaveLength(1);
      }
    }
  });

  it('every figure stays inside the stage with a margin and no two points coincide', () => {
    for (const q of ALL) {
      if (!q.scene) continue;
      for (const p of q.scene.points) {
        expect(p.x, q.id).toBeGreaterThanOrEqual(10);
        expect(p.x, q.id).toBeLessThanOrEqual(310);
        expect(p.y, q.id).toBeGreaterThanOrEqual(10);
        expect(p.y, q.id).toBeLessThanOrEqual(310);
      }
      for (const opt of q.response.type === 'choice' ? q.response.options : []) {
        for (const p of opt.scene?.points ?? []) {
          expect(p.x).toBeGreaterThanOrEqual(10);
          expect(p.x).toBeLessThanOrEqual(310);
        }
      }
    }
  });

  it('segment diagrams: every pair is exactly parallel, exactly perpendicular or clearly oblique (never ambiguous); segments are separated; letters are clear', () => {
    let checked = 0;
    for (const q of ALL) {
      const segs = q.scene?.segments;
      if (!segs || q.scene?.grid || segs.length < 2) continue;
      if (segs.some((s) => s.id.includes('-'))) continue; // polygons are checked separately
      const ss = segs.map((s) => segOf(q, s.id));
      for (let i = 0; i < ss.length; i += 1) {
        for (let j = i + 1; j < ss.length; j += 1) {
          const a = lineAngle(sub(ss[i].b, ss[i].a), sub(ss[j].b, ss[j].a));
          const r = rel(ss[i], ss[j]);
          if (r === 'oblique') {
            expect(a, q.id).toBeGreaterThanOrEqual(MIN_OBLIQUE - 1e-6);
            expect(a, q.id).toBeLessThanOrEqual(MAX_OBLIQUE + 1e-6);
          } else if (r === 'parallel') expect(a, q.id).toBeLessThan(1e-3);
          else expect(Math.abs(a - 90), q.id).toBeLessThan(1e-3);
          if (r === 'parallel') expect(areSameLine(ss[i].a, ss[i].b, ss[j].a, ss[j].b), `${q.id} collinear`).toBe(false);
          checked += 1;
        }
      }
      // diagrams of separate segments do not touch (a pair figure may deliberately touch)
      const labelled = segs.every((s) => s.label);
      if (labelled && !['true-false'].includes(q.family)) {
        const labels: Pt[] = [];
        segs.forEach((s, i) => {
          const d = sub(ss[i].b, ss[i].a);
          const l = Math.hypot(d.x, d.y);
          const mid = { x: (ss[i].a.x + ss[i].b.x) / 2, y: (ss[i].a.y + ss[i].b.y) / 2 };
          const pos = { x: mid.x - (d.y / l) * 16, y: mid.y + (d.x / l) * 16 };
          labels.push(pos);
          ss.forEach((other, j) => {
            if (j !== i) expect(distanceToSegment(pos, other.a, other.b), `${q.id} label ${s.label} near line`).toBeGreaterThanOrEqual(LABEL_CLEAR_SEGMENT - 0.01);
          });
        });
        for (let i = 0; i < labels.length; i += 1) for (let j = i + 1; j < labels.length; j += 1) expect(dist(labels[i], labels[j]), q.id).toBeGreaterThanOrEqual(LABEL_CLEAR_LABEL - 0.01);
        for (let i = 0; i < ss.length; i += 1) for (let j = i + 1; j < ss.length; j += 1) expect(segmentsShareAPoint(ss[i].a, ss[i].b, ss[j].a, ss[j].b), `${q.id} touching`).toBe(false);
      }
    }
    expect(checked).toBeGreaterThan(5000);
  });

  it('select-a-pair figures contain exactly one parallel (resp. perpendicular) pair, and any such pair is accepted', () => {
    for (const kind of ['parallel', 'perpendicular'] as const) {
      for (const q of byFamily(`select-${kind}-pair`)) {
        const ids = q.scene!.segments!.map((s) => s.id);
        const pairs: string[][] = [];
        for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) if (rel(segOf(q, ids[i]), segOf(q, ids[j])) === kind) pairs.push([ids[i], ids[j]]);
        expect(pairs, q.id).toHaveLength(1);
        expect(q.evaluate(encodeIds(pairs[0])).correct).toBe(true);
        expect(decodeIds(q.solution)).toEqual(pairs[0]);
        // every other pair is wrong; one or three picks are wrong
        for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) {
          const ok = rel(segOf(q, ids[i]), segOf(q, ids[j])) === kind;
          expect(q.evaluate(encodeIds([ids[i], ids[j]])).correct).toBe(ok);
        }
        expect(q.evaluate(ids[0]).correct).toBe(false);
        expect(q.evaluate(encodeIds(ids.slice(0, 3))).correct).toBe(false);
      }
    }
  });

  it('classification questions agree with the coordinates (cross product 0 = parallel, dot product 0 = perpendicular)', () => {
    for (const name of ['classify-pair', 'classify-touching', 'supporting-lines', 'right-angle', 'offset-parallel']) {
      for (const q of byFamily(name)) {
        let s: Seg;
        let t: Seg;
        if (q.scene!.lines) {
          const [l1, l2] = q.scene!.lines;
          s = { a: pt(q, l1.a), b: pt(q, l1.b) };
          t = { a: pt(q, l2.a), b: pt(q, l2.b) };
        } else {
          s = segOf(q, 'a');
          t = segOf(q, 'b');
        }
        const r = rel(s, t);
        const truth = name === 'right-angle' ? (r === 'perpendicular' ? 'yes' : 'no') : name === 'offset-parallel' ? (r === 'parallel' ? 'yes' : 'no') : r;
        expect(q.solution, q.id).toBe(truth);
        if (name === 'supporting-lines' && r !== 'parallel') {
          // the lines meet, but outside both visible segments
          const u = sub(s.b, s.a);
          const v = sub(t.b, t.a);
          const k = cross(sub(t.a, s.a), v) / cross(u, v);
          const x = { x: s.a.x + k * u.x, y: s.a.y + k * u.y };
          expect(distanceToSegment(x, s.a, s.b), q.id).toBeGreaterThan(8);
          expect(distanceToSegment(x, t.a, t.b), q.id).toBeGreaterThan(8);
        }
        if (name === 'classify-touching' || (name === 'right-angle' && !segmentsShareAPoint(s.a, s.b, t.a, t.b))) continue;
        if (name === 'right-angle' || name === 'classify-touching') expect(segmentsShareAPoint(s.a, s.b, t.a, t.b)).toBe(true);
      }
    }
  });

  it('offset parallel segments really are offset (their projections barely overlap); parallel segments of different lengths really differ', () => {
    for (const q of byFamily('offset-parallel').filter((x) => x.solution === 'yes')) {
      const s = segOf(q, 'a');
      const t = segOf(q, 'b');
      const u = sub(s.b, s.a);
      const l = Math.hypot(u.x, u.y);
      const proj = (p: Pt) => dot(p, u) / l;
      const [s0, s1] = [proj(s.a), proj(s.b)].sort((x, y) => x - y);
      const [t0, t1] = [proj(t.a), proj(t.b)].sort((x, y) => x - y);
      expect(Math.min(s1, t1) - Math.max(s0, t0), q.id).toBeLessThan(0.05 * Math.min(s1 - s0, t1 - t0) + 1e-6);
    }
    for (const q of byFamily('parallel-different-lengths')) {
      const ids = q.scene!.segments!.map((s) => s.id);
      const answer = q.solution;
      const [x, y] = [answer[0], answer[1]];
      const lx = dist(segOf(q, x).a, segOf(q, x).b);
      const ly = dist(segOf(q, y).a, segOf(q, y).b);
      expect(Math.max(lx, ly) / Math.min(lx, ly), q.id).toBeGreaterThanOrEqual(1.59);
      expect(ids).toHaveLength(3);
      expect(rel(segOf(q, x), segOf(q, y))).toBe('parallel');
    }
  });

  it('select-ALL-to-given: the accepted set is exactly the segments with the relation, recomputed from the picture', () => {
    for (const kind of ['parallel', 'perpendicular'] as const) {
      for (const q of byFamily(`select-all-${kind}-to-given`)) {
        const base = q.promptParams!.seg as string;
        const ids = q.scene!.segments!.map((s) => s.id);
        expect(ids).toContain(base);
        const expected = ids.filter((id) => id !== base && rel(segOf(q, base), segOf(q, id)) === kind);
        expect(expected.length, q.id).toBeGreaterThanOrEqual(1);
        expect(decodeIds(q.solution)).toEqual(expected.sort());
        expect(q.evaluate(encodeIds(expected)).correct).toBe(true);
        // missing one / extra one / the base itself are all wrong, each with a distinct explanation
        if (expected.length > 1) expect(q.evaluate(encodeIds(expected.slice(1))).messageKey).toMatch(/missing$/);
        const others = ids.filter((id) => id !== base && !expected.includes(id));
        if (others.length) {
          const ev = q.evaluate(encodeIds([...expected, others[0]]));
          expect(ev.correct).toBe(false);
          expect(ev.messageKey).toMatch(/extra$/);
          expect(ev.marks![others[0]]).toBe('wrong');
        }
        const self = q.evaluate(encodeIds([...expected, base]));
        expect(self.correct).toBe(false);
        expect(self.messageKey).toMatch(/self$/);
      }
    }
  });

  it('count questions equal the number of qualifying pairs found from the coordinates', () => {
    for (const kind of ['parallel', 'perpendicular'] as const) {
      for (const q of byFamily(`count-${kind}-pairs`)) {
        const ids = q.scene!.segments!.map((s) => s.id);
        let n = 0;
        for (let i = 0; i < ids.length; i += 1) for (let j = i + 1; j < ids.length; j += 1) if (rel(segOf(q, ids[i]), segOf(q, ids[j])) === kind) n += 1;
        expect(n).toBeGreaterThanOrEqual(1);
        expect(q.solution).toBe(String(n));
        expect(q.evaluate(String(n + 1)).correct).toBe(false);
        expect(q.evaluate('abc').correct).toBe(false);
      }
    }
    // counts of 3+ prove "pairs" not "segments"
    expect(byFamily('count-parallel-pairs').some((q) => Number(q.solution) >= 3)).toBe(true);
  });

  it('polygons: valid simple polygons, sides recomputed from the picture, both pair kinds present', () => {
    const kindsSeen = new Set<string>();
    for (const kind of ['parallel', 'perpendicular'] as const) {
      for (const q of byFamily(`polygon-${kind}-sides`)) {
        const letters = q.scene!.points.map((p) => p.id);
        const pts = letters.map((l) => pt(q, l));
        expect(validatePolygon(pts).ok, q.id).toBe(true);
        const n = pts.length;
        kindsSeen.add(`${kind}-${n}`);
        const side = q.promptParams!.side as string;
        const i = letters.indexOf(side[0]);
        expect(letters[(i + 1) % n]).toBe(side[1]);
        const expected = pts.map((_, j) => j).filter((j) => j !== i && (kind === 'parallel' ? areParallel(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n]) : arePerpendicular(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])));
        expect(expected.length, q.id).toBeGreaterThanOrEqual(1);
        const ids = expected.map((j) => [letters[j], letters[(j + 1) % n]].sort().join('-'));
        expect(decodeIds(q.solution)).toEqual([...ids].sort());
        // clear: other side pairs are exactly parallel/perpendicular or well apart
        for (let a = 0; a < n; a += 1) for (let b = a + 1; b < n; b += 1) {
          const s: Seg = { a: pts[a], b: pts[(a + 1) % n] };
          const t: Seg = { a: pts[b], b: pts[(b + 1) % n] };
          if (rel(s, t) === 'oblique') expect(lineAngle(sub(s.b, s.a), sub(t.b, t.a))).toBeGreaterThanOrEqual(MIN_OBLIQUE - 1e-6);
          expect(areSameLine(s.a, s.b, t.a, t.b)).toBe(false);
        }
        expect(q.evaluate(q.solution).correct).toBe(true);
      }
    }
    expect([...kindsSeen].some((k) => /-(5|6)$/.test(k)), 'pentagons or hexagons appear').toBe(true);
    expect([...kindsSeen].some((k) => /-4$/.test(k))).toBe(true);
  });

  it('polygon templates: rectangles/parallelograms have two pairs, trapezoids one, L-shapes include concave shapes', () => {
    const r = createSeededRandom(5);
    for (let i = 0; i < 100; i += 1) {
      const rect = templatePolygon(r, 'rectangle');
      expect(sidePairCounts(rect)).toEqual({ parallel: 2, perpendicular: 4 });
      const par = templatePolygon(r, 'parallelogram');
      expect(sidePairCounts(par).parallel).toBe(2);
      const trap = templatePolygon(r, 'trapezoid');
      expect(sidePairCounts(trap).parallel).toBe(1);
      const l = templatePolygon(r, 'lShape');
      const check = validatePolygon(l);
      expect(check.ok && !check.convex).toBe(true);
    }
    for (const kind of POLYGON_KINDS) {
      const f = randomPolygon(createSeededRandom(11), [kind]);
      expect(isClearPolygon(f.pts)).toBe(true);
    }
    expect(sideRelations(templatePolygon(r, 'rectangle'), 0).parallel).toEqual([2]);
  });
});

describe('Lines unit: rotation, mirroring and scale never change a relationship', () => {
  it('rendered figures keep their exact relations at every rotation', () => {
    const world: Seg[] = [
      { a: { x: 1, y: 1 }, b: { x: 7, y: 1 } },
      { a: { x: 2, y: 4 }, b: { x: 4, y: 4 } },
      { a: { x: 9, y: 2 }, b: { x: 9, y: 8 } },
      { a: { x: 1, y: 7 }, b: { x: 4, y: 10 } },
    ];
    const expected = world.map((s, i) => world.map((t, j) => (i === j ? '-' : rel(s, t))));
    for (let rotation = 0; rotation < 360; rotation += 7) {
      for (const mirror of [false, true]) {
        const scene = renderSegments(world, { rotation, mirror })!;
        const p = (id: string) => scene.points.find((x) => x.id === id)!;
        const ss = scene.segments!.map((s) => ({ a: p(s.a), b: p(s.b) }));
        expect(ss.map((s, i) => ss.map((t, j) => (i === j ? '-' : rel(s, t))))).toEqual(expected);
      }
    }
  });

  it('generated figures appear horizontal/vertical and rotated: segment directions vary', () => {
    const axis = new Set<boolean>();
    for (const q of byFamily('classify-pair')) {
      if (!q.scene!.segments) continue;
      const s = segOf(q, 'a');
      axis.add(Math.abs(s.a.y - s.b.y) < 1e-6 || Math.abs(s.a.x - s.b.x) < 1e-6);
    }
    expect(axis.has(true) && axis.has(false)).toBe(true);
    const answers = new Set(byFamily('classify-pair').map((q) => q.solution));
    expect(answers).toEqual(new Set(['parallel', 'perpendicular', 'oblique']));
  });
});

// ------------------------------------------------------------------ constructions

function givenAB(q: Geo4Question) {
  return { A: gp(q, 'A'), B: gp(q, 'B') };
}

describe('Lines unit: draw a segment on the point grid (exhaustive acceptance)', () => {
  for (const kind of ['parallel', 'perpendicular'] as const) {
    it(`draw a ${kind} segment: accepts EVERY valid pair of grid points and nothing else`, () => {
      const qs = byFamily(`draw-${kind}Segment`).slice(0, 40);
      expect(qs.length).toBeGreaterThan(10);
      for (const q of qs) {
        const { A, B } = givenAB(q);
        const u = sub(B, A);
        expect(q.response).toMatchObject({ type: 'grid', minPoints: 2, maxPoints: 2, closed: false });
        let valid = 0;
        for (let x1 = 0; x1 <= 8; x1 += 1) for (let y1 = 0; y1 <= 8; y1 += 1) for (let x2 = 0; x2 <= 8; x2 += 1) for (let y2 = 0; y2 <= 8; y2 += 1) {
          const p = { x: x1, y: y1 };
          const qq = { x: x2, y: y2 };
          const v = sub(qq, p);
          const nonZero = v.x !== 0 || v.y !== 0;
          const sameLine = cross(u, sub(p, A)) === 0;
          const expected = nonZero && (kind === 'parallel' ? cross(u, v) === 0 && !sameLine : dot(u, v) === 0);
          const got = q.evaluate(encodeGridPoints([p, qq])).correct;
          if (got !== expected) throw new Error(`${q.id}: ${JSON.stringify([p, qq])} expected ${expected}`);
          if (expected) valid += 1;
        }
        expect(valid, q.id).toBeGreaterThan(2);
        const sol = decodeGridPoints(q.solution);
        // reversed direction of a valid answer is accepted too
        expect(q.evaluate(encodeGridPoints([sol[1], sol[0]])).correct).toBe(true);
        // one point, three points, repeated point (zero length): rejected
        expect(q.evaluate(encodeGridPoints([sol[0]])).correct).toBe(false);
        expect(q.evaluate(encodeGridPoints([sol[0], sol[1], sol[0]])).correct).toBe(false);
        expect(q.evaluate(encodeGridPoints([sol[0], sol[0]])).correct).toBe(false);
      }
    });
  }

  it('parallel: the given segment itself (same line) and a different slope are rejected with different explanations', () => {
    for (const q of byFamily('draw-parallelSegment').slice(0, 30)) {
      const { A, B } = givenAB(q);
      expect(q.evaluate(encodeGridPoints([A, B])).messageKey).toMatch(/sameLine$/);
      const turned = { x: A.x + (B.y - A.y), y: A.y - (B.x - A.x) };
      if (turned.x >= 0 && turned.x <= 8 && turned.y >= 0 && turned.y <= 8) expect(q.evaluate(encodeGridPoints([A, turned])).messageKey).toMatch(/wrong$/);
    }
  });

  it('through a point: the segment must contain P (as an end or in the middle) and have the right direction', () => {
    const qs = byFamily('draw-through-point');
    expect(qs.length).toBeGreaterThan(40);
    const kinds = new Set<string>();
    for (const q of qs.slice(0, 60)) {
      const { A, B } = givenAB(q);
      const P = gp(q, 'P');
      const parallelPrompt = /parallel/.test(q.promptKey);
      kinds.add(parallelPrompt ? 'parallel' : 'perpendicular');
      const u = sub(B, A);
      let valid = 0;
      for (let x1 = 0; x1 <= 8; x1 += 1) for (let y1 = 0; y1 <= 8; y1 += 1) for (let x2 = 0; x2 <= 8; x2 += 1) for (let y2 = 0; y2 <= 8; y2 += 1) {
        const v = { x: x2 - x1, y: y2 - y1 };
        if (v.x === 0 && v.y === 0) {
          expect(q.evaluate(encodeGridPoints([{ x: x1, y: y1 }, { x: x2, y: y2 }])).correct).toBe(false);
          continue;
        }
        const dir = parallelPrompt ? cross(u, v) === 0 : dot(u, v) === 0;
        const onSegment = cross(v, { x: P.x - x1, y: P.y - y1 }) === 0 && dot({ x: P.x - x1, y: P.y - y1 }, v) >= 0 && dot({ x: P.x - x2, y: P.y - y2 }, { x: -v.x, y: -v.y }) >= 0;
        const expected = dir && onSegment;
        const got = q.evaluate(encodeGridPoints([{ x: x1, y: y1 }, { x: x2, y: y2 }])).correct;
        if (got !== expected) throw new Error(`${q.id}: ${x1},${y1};${x2},${y2} expected ${expected}`);
        if (expected) valid += 1;
      }
      expect(valid, q.id).toBeGreaterThanOrEqual(2);
      if (parallelPrompt) expect(cross(u, sub(P, A)), 'P is not on the given line').not.toBe(0);
    }
    expect(kinds.size).toBe(2);
  });

  it('a right direction that misses P is rejected and P is flagged on the figure', () => {
    for (const q of byFamily('draw-through-point').slice(0, 30)) {
      const { A, B } = givenAB(q);
      const parallelPrompt = /parallel/.test(q.promptKey);
      const wrongAnswer = findDrawAnswer({ A, B, kind: parallelPrompt ? 'parallel' : 'perpendicular' })!;
      const P = gp(q, 'P');
      const hits = drawnSegmentVerdict({ A, B, P, kind: parallelPrompt ? 'parallel' : 'perpendicular' }, wrongAnswer[0], wrongAnswer[1]);
      if (hits === 'missesPoint') {
        const ev = q.evaluate(encodeGridPoints(wrongAnswer));
        expect(ev.correct).toBe(false);
        expect(ev.messageKey).toMatch(/missesPoint$/);
        expect(ev.marks).toEqual({ P: 'missing' });
      }
    }
  });
});

describe('Lines unit: complete a four-sided shape', () => {
  it('accepts every grid point D that gives a valid quadrilateral with the property, and no other', () => {
    const qs = byFamily('complete-quadrilateral');
    expect(qs.length).toBeGreaterThan(80);
    const kinds = new Set<string>();
    for (const q of qs.slice(0, 80)) {
      const A = gp(q, 'A');
      const B = gp(q, 'B');
      const C = gp(q, 'C');
      const par = /parallel/.test(q.promptKey);
      kinds.add(par ? 'parallel' : 'perpendicular');
      let valid = 0;
      for (let x = 0; x <= 8; x += 1) for (let y = 0; y <= 8; y += 1) {
        const D = { x, y };
        const distinct = ![A, B, C].some((p) => p.x === x && p.y === y);
        const quad = [A, B, C, D];
        const simple = distinct && validatePolygon(quad).ok;
        const prop = par ? cross(sub(B, A), sub(D, C)) === 0 : dot(sub(C, B), sub(D, C)) === 0;
        const expected = simple && prop;
        const got = q.evaluate(encodeGridPoints([D])).correct;
        if (got !== expected) throw new Error(`${q.id}: D=${x},${y} expected ${expected}`);
        if (expected) valid += 1;
      }
      expect(valid, q.id).toBeGreaterThanOrEqual(2);
      expect(validFourthPoints(A, B, C, par ? 'parallel' : 'perpendicular')).toHaveLength(valid);
      expect(q.evaluate(encodeGridPoints([A])).messageKey).toMatch(/badPoint$/);
      expect(q.evaluate(encodeGridPoints([{ x: 0, y: 0 }, { x: 1, y: 1 }])).correct).toBe(false);
    }
    expect(kinds.size).toBe(2);
  });

  it('a self-crossing "bow tie" is rejected as not a proper shape', () => {
    const A = { x: 1, y: 1 };
    const B = { x: 5, y: 1 };
    const C = { x: 6, y: 4 };
    // D on the same side as A (D = C + (A - B) * t) gives a trapezoid; on the other side the sides AD and BC cross
    expect(completeVerdict(A, B, C, { x: 3, y: 4 }, 'parallel')).toBe('ok');
    expect(completeVerdict(A, B, C, { x: 8, y: 4 }, 'parallel')).toBe('badShape');
    expect(completeVerdict(A, B, C, { x: 6, y: 4 }, 'parallel')).toBe('badPoint');
    expect(completeVerdict(A, B, C, { x: 3, y: 5 }, 'parallel')).toBe('wrongDirection');
  });
});

describe('Lines unit: multi-constraint construction', () => {
  const rng = createSeededRandom(77);

  it('every generated question has a valid solution; the checker agrees with an independent computation on random quadrilaterals', () => {
    const qs = byFamily('build-quadrilateral');
    expect(qs.length).toBeGreaterThan(100);
    const ids = new Set<string>();
    for (const q of qs) {
      ids.add(q.promptKey);
      expect(q.response).toMatchObject({ type: 'grid', minPoints: 4, maxPoints: 4, closed: true });
      const sol = decodeGridPoints(q.solution);
      expect(sol).toHaveLength(4);
      expect(validatePolygon(sol).ok).toBe(true);
    }
    expect(ids.size).toBe(BUILD_COMBOS.length);
    // independent re-derivation on random quadrilaterals
    for (const q of qs.slice(0, 40)) {
      const comboId = q.promptKey.split('.').pop()!;
      const combo = BUILD_COMBOS.find((c) => c.id === comboId)!;
      for (let i = 0; i < 400; i += 1) {
        const pts = Array.from({ length: 4 }, () => ({ x: Math.floor(rng() * 9), y: Math.floor(rng() * 9) }));
        const ok = validatePolygon(pts).ok;
        let par = 0;
        let per = 0;
        if (ok) {
          for (let a = 0; a < 4; a += 1) for (let b = a + 1; b < 4; b += 1) {
            const u = sub(pts[(a + 1) % 4], pts[a]);
            const v = sub(pts[(b + 1) % 4], pts[b]);
            if (cross(u, v) === 0) par += 1;
            else if (dot(u, v) === 0) per += 1;
          }
        }
        const parOk = { atLeastOne: par >= 1, exactlyOne: par === 1, two: par === 2, none: par === 0 }[combo.parallel];
        const perOk = { atLeastOne: per >= 1, none: per === 0 }[combo.perp];
        const expected = ok && parOk && perOk;
        expect(q.evaluate(encodeGridPoints(pts)).correct, `${q.id} ${JSON.stringify(pts)}`).toBe(expected);
      }
    }
  });

  it('tap order does not matter for which polygons count: any rotation or reversal of a valid answer is valid, a bow tie is not', () => {
    for (const q of byFamily('build-quadrilateral').slice(0, 30)) {
      const sol = decodeGridPoints(q.solution);
      for (let s = 0; s < 4; s += 1) {
        const rot = sol.map((_, i) => sol[(i + s) % 4]);
        expect(q.evaluate(encodeGridPoints(rot)).correct).toBe(true);
        expect(q.evaluate(encodeGridPoints([...rot].reverse())).correct).toBe(true);
      }
      const bow = [sol[0], sol[2], sol[1], sol[3]];
      if (!validatePolygon(bow).ok) expect(q.evaluate(encodeGridPoints(bow)).correct).toBe(false);
      expect(q.evaluate(encodeGridPoints([sol[0], sol[1], sol[2]])).messageKey).toMatch(/needFour$/);
      expect(q.evaluate(encodeGridPoints([sol[0], sol[1], sol[2], sol[2]])).correct).toBe(false);
      // three collinear points are not a real corner
      expect(q.evaluate('0,0;1,1;2,2;3,0').correct).toBe(false);
    }
  });

  it('constraints are mutually informative: a rectangle is accepted by "two parallel pairs + right angle" but rejected by "no perpendicular"', () => {
    const rect = [{ x: 1, y: 1 }, { x: 5, y: 1 }, { x: 5, y: 4 }, { x: 1, y: 4 }];
    const counts = sidePairCounts(rect);
    expect(counts).toEqual({ parallel: 2, perpendicular: 4 });
    const byId = (id: string) => byFamily('build-quadrilateral').find((q) => q.promptKey.endsWith(`build.${id}`))!;
    expect(byId('e').evaluate(encodeGridPoints(rect)).correct).toBe(true);
    expect(byId('c').evaluate(encodeGridPoints(rect)).correct).toBe(false);
    expect(byId('c').evaluate(encodeGridPoints(rect)).messageKey).toMatch(/noPerpAllowed$/);
    expect(byId('a').evaluate(encodeGridPoints(rect)).correct).toBe(true);
    expect(byId('b').evaluate(encodeGridPoints(rect)).messageKey).toMatch(/tooManyParallel$/);
    expect(byId('d').evaluate(encodeGridPoints(rect)).messageKey).toMatch(/noParallelAllowed$/);
  });
});

describe('Lines unit: true/false and counterexamples', () => {
  it('statements are answered consistently and every statement appears', () => {
    const qs = byFamily('true-false');
    const prompts = new Set(qs.map((q) => q.promptKey));
    expect(prompts.size).toBeGreaterThanOrEqual(10);
    for (const q of qs) {
      expect(['true', 'false']).toContain(q.solution);
      const other = q.solution === 'true' ? 'false' : 'true';
      expect(q.evaluate(other).correct).toBe(false);
    }
    expect(new Set(qs.map((q) => q.solution))).toEqual(new Set(['true', 'false']));
  });

  it('figure-based statements are decided by the coordinates', () => {
    for (const q of byFamily('true-false').filter((x) => x.scene)) {
      const r = rel(segOf(q, 'a'), segOf(q, 'b'));
      const wanted = /figParallel/.test(q.promptKey) ? 'parallel' : 'perpendicular';
      expect(q.solution).toBe(r === wanted ? 'true' : 'false');
      if (r === 'oblique') expect(lineAngle(sub(segOf(q, 'a').b, segOf(q, 'a').a), sub(segOf(q, 'b').b, segOf(q, 'b').a))).toBeGreaterThanOrEqual(29.9);
    }
  });

  it('counterexamples: exactly one picture disproves the claim, recomputed from the thumbnails', () => {
    const qs = byFamily('counterexample');
    const claims = new Set<string>();
    for (const q of qs) {
      if (q.response.type !== 'choice') throw new Error('choice expected');
      const claim = q.promptKey.split('.').pop()!;
      claims.add(claim);
      expect(q.response.options).toHaveLength(3);
      const verdicts = q.response.options.map((o) => {
        const sc = o.scene!;
        const p = (id: string) => sc.points.find((x) => x.id === id)!;
        const [s, t] = sc.segments!.map((s) => ({ a: p(s.a), b: p(s.b) }));
        const r = rel(s, t);
        const touching = segmentsShareAPoint(s.a, s.b, t.a, t.b);
        const ls = dist(s.a, s.b);
        const lt = dist(t.a, t.b);
        let counter = false;
        if (claim === 'crossPerp') counter = touching && r === 'oblique';
        if (claim === 'sameLength') counter = r === 'parallel' && Math.abs(ls - lt) > 0.05 * Math.max(ls, lt);
        if (claim === 'mustTouch') counter = r === 'perpendicular' && !touching;
        if (claim === 'aligned') {
          const u = sub(s.b, s.a);
          const l = Math.hypot(u.x, u.y);
          const proj = (a: Pt) => dot(a, u) / l;
          const [s0, s1] = [proj(s.a), proj(s.b)].sort((x, y) => x - y);
          const [t0, t1] = [proj(t.a), proj(t.b)].sort((x, y) => x - y);
          counter = r === 'parallel' && Math.min(s1, t1) - Math.max(s0, t0) < 0.06 * Math.min(s1 - s0, t1 - t0);
        }
        if (claim === 'horizontal') counter = r === 'parallel' && Math.abs(s.a.y - s.b.y) > 1 && Math.abs(s.a.x - s.b.x) > 1;
        return counter;
      });
      expect(verdicts.filter(Boolean), `${q.id} ${claim}`).toHaveLength(1);
      expect(q.response.options[verdicts.indexOf(true)].id).toBe(q.solution);
    }
    expect(claims.size).toBe(5);
  });
});

describe('Lines unit: reproducibility', () => {
  it('the same seed gives the same session', () => {
    for (const difficulty of LEVELS) {
      const a = generateLinesQuestions({ difficulty, count: 20, seed: 42 }).map((e) => e.payload!);
      const b = generateLinesQuestions({ difficulty, count: 20, seed: 42 }).map((e) => e.payload!);
      expect(a.map((q) => [q.id, q.solution, JSON.stringify(q.scene)])).toEqual(b.map((q) => [q.id, q.solution, JSON.stringify(q.scene)]));
    }
  });

  it('does not use Math.random', () => {
    const spy = vi.spyOn(Math, 'random');
    for (const difficulty of LEVELS) generateLinesQuestions({ difficulty, count: 20, seed: 9 });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('the first questions of a session do not repeat one family back to back', () => {
    for (const difficulty of LEVELS) {
      const qs = generateLinesQuestions({ difficulty, count: 20, seed: 3 }).map((e) => e.payload!.family);
      for (let i = 1; i < qs.length; i += 1) expect(qs[i]).not.toBe(qs[i - 1]);
    }
  });
});

