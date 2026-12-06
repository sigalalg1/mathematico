import { beforeAll, describe, expect, it, vi } from 'vitest';
import { dist, areDistinctParallel, areParallel, arePerpendicular, classifyConnection, classifyTriangle, pointInPolygon, pointOnSegment, rotatePoint, segmentKey, sub, validatePolygon, isConvexPolygon, type Pt } from '../math';
import { buildGeo4Session, decodeIds, type Geo4Difficulty, type Geo4Question } from '../question';
import type { GeoScene } from '../scene';
import { FAMILIES, generateConceptsQuestions } from '../units/concepts/questions';
import { OVERLAP_GROUPS } from '../units/concepts/concepts';
import { interiorAngle, kindOfArms, labelProblems, unit } from '../units/concepts/helpers';
import { angleFig, triangleFigForTest, twoLinesFig, wrongAnswers } from './conceptsTestSupport';

vi.setConfig({ testTimeout: 120_000 });

const LEVELS: Geo4Difficulty[] = ['basic', 'intermediate', 'advanced'];
const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);

const byLevel = new Map<Geo4Difficulty, Geo4Question[]>();
beforeAll(() => {
  for (const level of LEVELS) {
    const all: Geo4Question[] = [];
    for (const seed of SEEDS) all.push(...generateConceptsQuestions({ difficulty: level, count: 20, seed }).map((e) => e.payload!));
    byLevel.set(level, all);
  }
});
const all = (): Geo4Question[] => LEVELS.flatMap((l) => byLevel.get(l)!);
const of = (family: string): Geo4Question[] => all().filter((q) => q.family === family);

// ------------------------------------------------------------------ helpers
const at = (scene: GeoScene, id: string): Pt => {
  const p = scene.points.find((x) => x.id === id);
  if (!p) throw new Error(`unknown point ${id}`);
  return p;
};
const linePts = (scene: GeoScene, lineId: string): [Pt, Pt] => {
  const l = scene.lines!.find((x) => x.id === lineId)!;
  return [at(scene, l.a), at(scene, l.b)];
};
const acuteBetween = (u: Pt, v: Pt): number => (Math.acos(Math.min(1, Math.abs(u.x * v.x + u.y * v.y) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)))) * 180) / Math.PI;
const dirOf = (pair: [Pt, Pt]): Pt => sub(pair[1], pair[0]);
const polygonPts = (scene: GeoScene, polyId: string): Pt[] => scene.polygons!.find((p) => p.id === polyId)!.vertices.map((v) => at(scene, v));
const sceneOptionById = (q: Geo4Question, id: string): GeoScene => {
  if (q.response.type === 'choice') return q.response.options.find((o) => o.id === id)!.scene!;
  if (q.response.type === 'match') return q.response.right.find((o) => o.id === id)!.scene!;
  throw new Error('no options');
};
const scenesOf = (q: Geo4Question): GeoScene[] => {
  const out: GeoScene[] = [];
  if (q.scene) out.push(q.scene);
  if (q.response.type === 'choice') for (const o of q.response.options) if (o.scene) out.push(o.scene);
  if (q.response.type === 'match') for (const o of [...q.response.left, ...q.response.right]) if (o.scene) out.push(o.scene);
  return out;
};
const matchPairs = (q: Geo4Question): { left: string; right: string }[] => q.solution.split(',').map((p) => ({ left: p.split(':')[0], right: p.split(':')[1] }));
const sides = (scene: GeoScene): string[] => scene.segments!.map((s) => s.id);

// -------------------------------------------------------------------- tests
describe('Concepts practice: generation soundness', () => {
  it('every level has the expected families and all of them are generated', () => {
    for (const level of LEVELS) {
      const declared = FAMILIES.filter((f) => f.difficulties.includes(level)).map((f) => f.family);
      const seen = new Set(byLevel.get(level)!.map((q) => q.family));
      expect([...seen].sort()).toEqual([...declared].sort());
    }
  });

  it('family names are unique and each has a skill sentence', () => {
    expect(new Set(FAMILIES.map((f) => f.family)).size).toBe(FAMILIES.length);
    for (const f of FAMILIES) expect(f.skill.length).toBeGreaterThan(10);
  });

  it('every question accepts its solution, rejects wrong answers with an explanation, and never throws', () => {
    for (const q of all()) {
      const ok = q.evaluate(q.solution);
      expect(ok.correct, `${q.id} solution`).toBe(true);
      expect(ok.messageKey).toBeTruthy();
      expect(q.answerText.length).toBeGreaterThan(0);
      for (const bad of wrongAnswers(q)) {
        const result = q.evaluate(bad);
        expect(result.correct, `${q.id} accepted ${bad}`).toBe(false);
        expect(result.messageKey, q.id).toBeTruthy();
      }
      for (const junk of ['', 'x', ':', 'a:b', ',,', '\u0000', 'c-point:c-point', 'A-B,C-D,E-F', '1;2', '999999999999']) {
        expect(() => q.evaluate(junk)).not.toThrow();
      }
    }
  });

  it('uses choice, select and match (not only multiple choice) at every level', () => {
    for (const level of LEVELS) {
      const kinds = new Set(byLevel.get(level)!.map((q) => q.response.type));
      expect(kinds.has('choice')).toBe(true);
      expect(kinds.has('select')).toBe(true);
      expect(kinds.has('match')).toBe(true);
    }
  });

  it('is reproducible for a seed and different between seeds', () => {
    const a = generateConceptsQuestions({ difficulty: 'intermediate', count: 10, seed: 5 }).map((e) => JSON.stringify(e.payload!.scene) + e.payload!.solution);
    const b = generateConceptsQuestions({ difficulty: 'intermediate', count: 10, seed: 5 }).map((e) => JSON.stringify(e.payload!.scene) + e.payload!.solution);
    const c = generateConceptsQuestions({ difficulty: 'intermediate', count: 10, seed: 6 }).map((e) => JSON.stringify(e.payload!.scene) + e.payload!.solution);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(buildGeo4Session(FAMILIES, { difficulty: 'basic', count: 5, seed: 1 })).toHaveLength(5);
  });
});

describe('Concepts practice: figures are valid and readable', () => {
  it('every scene is consistent, inside the stage and has no overlapping labels', () => {
    for (const q of all()) {
      for (const scene of scenesOf(q)) {
        const ids = scene.points.map((p) => p.id);
        expect(new Set(ids).size, `${q.id} duplicate point ids`).toBe(ids.length);
        for (const p of scene.points) {
          expect(p.x, `${q.id} ${p.id}`).toBeGreaterThanOrEqual(8);
          expect(p.x).toBeLessThanOrEqual(312);
          expect(p.y).toBeGreaterThanOrEqual(8);
          expect(p.y).toBeLessThanOrEqual(312);
        }
        for (const s of scene.segments ?? []) {
          expect(ids).toContain(s.a);
          expect(ids).toContain(s.b);
          expect(dist(at(scene, s.a), at(scene, s.b)), `${q.id} zero-length segment`).toBeGreaterThan(20);
        }
        for (const l of scene.lines ?? []) expect(dist(at(scene, l.a), at(scene, l.b))).toBeGreaterThan(40);
        for (const ray of scene.rays ?? []) expect(dist(at(scene, ray.from), at(scene, ray.through))).toBeGreaterThan(40);
        for (const poly of scene.polygons ?? []) for (const v of poly.vertices) expect(ids).toContain(v);
        for (const a of scene.angles ?? []) for (const v of [a.vertex, a.a, a.b]) expect(ids).toContain(v);
        expect(labelProblems(scene), `${q.id} labels`).toEqual([]);
      }
    }
  });
});

describe('Concepts practice: angle families', () => {
  it('angleKind: the answer follows from the coordinates and no angle is near 90 unless it is exactly right', () => {
    for (const q of of('angleKind')) {
      const s = q.scene!;
      let kind: string;
      let degrees: number;
      if (s.rays?.length === 2) {
        const v = at(s, s.rays[0].from);
        const u1 = sub(at(s, s.rays[0].through), v);
        const u2 = sub(at(s, s.rays[1].through), v);
        kind = kindOfArms(u1, u2);
        degrees = (Math.acos((u1.x * u2.x + u1.y * u2.y) / (Math.hypot(u1.x, u1.y) * Math.hypot(u2.x, u2.y))) * 180) / Math.PI;
      } else {
        const a = s.angles![0];
        const v = at(s, a.vertex);
        const u1 = sub(at(s, a.a), v);
        const u2 = sub(at(s, a.b), v);
        kind = kindOfArms(u1, u2);
        degrees = (Math.acos((u1.x * u2.x + u1.y * u2.y) / (Math.hypot(u1.x, u1.y) * Math.hypot(u2.x, u2.y))) * 180) / Math.PI;
      }
      expect(q.solution).toBe(kind);
      if (kind !== 'right') expect(Math.abs(degrees - 90), q.id).toBeGreaterThanOrEqual(19.9);
    }
  });

  it('rightAngleChoice: exactly one option is a right angle, the others are clearly not', () => {
    for (const q of of('rightAngleChoice')) {
      const kinds = q.response.type === 'choice' ? q.response.options.map((o) => {
        const s = o.scene!;
        const v = at(s, s.rays![0].from);
        const u1 = sub(at(s, s.rays![0].through), v);
        const u2 = sub(at(s, s.rays![1].through), v);
        const deg = (Math.acos((u1.x * u2.x + u1.y * u2.y) / (Math.hypot(u1.x, u1.y) * Math.hypot(u2.x, u2.y))) * 180) / Math.PI;
        return { id: o.id, kind: kindOfArms(u1, u2), deg };
      }) : [];
      expect(kinds.filter((k) => k.kind === 'right')).toHaveLength(1);
      for (const k of kinds) if (k.kind !== 'right') expect(Math.abs(k.deg - 90)).toBeGreaterThanOrEqual(24);
      expect(kinds.find((k) => k.kind === 'right')!.id).toBe(q.solution);
    }
  });

  it('angleKindSelectAll: the selected angles are exactly those of the asked kind, computed from the corners', () => {
    for (const q of of('angleKindSelectAll')) {
      const s = q.scene!;
      const wanted = q.promptKey.split('.').pop()!;
      const corners = s.angles!.map((a) => a.vertex);
      const order = orderedCorners(s);
      const pts = order.map((n) => at(s, n));
      const expected: string[] = [];
      order.forEach((name, i) => {
        const prev = pts[(i + pts.length - 1) % pts.length];
        const next = pts[(i + 1) % pts.length];
        const kind = kindOfArms(sub(prev, pts[i]), sub(next, pts[i]));
        const deg = interiorAngle(pts, i);
        if (kind !== 'right') expect(Math.abs(deg - 90), `${q.id} near-right angle`).toBeGreaterThanOrEqual(19.9);
        if (kind === wanted) expected.push(`ang-${name}`);
      });
      expect(expected.length).toBeGreaterThan(0);
      expect(expected.length).toBeLessThan(corners.length);
      expect(decodeIds(q.solution).sort()).toEqual(expected.sort());
      expect(validatePolygon(pts).ok).toBe(true);
      expect(isConvexPolygon(pts)).toBe(true);
    }
  });

  it('armsOfAngle: the arms are the two sides that meet at the marked vertex', () => {
    for (const q of of('armsOfAngle')) {
      const s = q.scene!;
      const a = s.angles![0];
      const expected = [segmentKey(a.a, a.vertex), segmentKey(a.vertex, a.b)].sort();
      expect(decodeIds(q.solution).sort()).toEqual(expected);
      expect(sides(s)).toContain(expected[0]);
      expect(sides(s)).toContain(expected[1]);
    }
  });

  it('angleVertex: the solution is the point the two rays start from', () => {
    for (const q of of('angleVertex')) {
      const s = q.scene!;
      expect(s.rays![0].from).toBe(s.rays![1].from);
      expect(q.solution).toBe(s.rays![0].from);
    }
  });

  it('correctAngleClaim: the student claim is wrong and the answer is the true kind', () => {
    for (const q of of('correctAngleClaim')) {
      const claim = q.promptKey.split('.').pop()!;
      const s = q.scene!;
      const v = at(s, s.rays![0].from);
      const kind = kindOfArms(sub(at(s, s.rays![0].through), v), sub(at(s, s.rays![1].through), v));
      expect(kind).not.toBe(claim);
      expect(q.solution).toBe(kind);
    }
  });
});

describe('Concepts practice: lines', () => {
  it('lineRelation: the answer follows from the line directions, with clear margins', () => {
    for (const q of of('lineRelation')) {
      const s = q.scene!;
      const [l1, l2] = s.lines!.map((l) => linePts(s, l.id));
      const rel = areDistinctParallel(l1[0], l1[1], l2[0], l2[1]) ? 'parallel' : arePerpendicular(l1[0], l1[1], l2[0], l2[1]) ? 'perpendicular' : 'crossing';
      expect(q.solution).toBe(rel);
      const theta = acuteBetween(dirOf(l1), dirOf(l2));
      if (rel === 'crossing') {
        expect(theta).toBeGreaterThanOrEqual(27.9);
        expect(theta).toBeLessThanOrEqual(62.1);
      }
    }
  });

  it('pickParallel / pickPerpendicular: exactly one pair of the asked kind and no extra relationships', () => {
    for (const family of ['pickParallel', 'pickPerpendicular']) {
      expect(of(family).length).toBeGreaterThan(50);
      for (const q of of(family)) {
        const s = q.scene!;
        const lines = s.lines!.map((l) => ({ id: l.id, p: linePts(s, l.id) }));
        const parallel: string[][] = [];
        const perpendicular: string[][] = [];
        for (let i = 0; i < lines.length; i += 1) {
          for (let j = i + 1; j < lines.length; j += 1) {
            const [a, b] = [lines[i], lines[j]];
            if (areParallel(a.p[0], a.p[1], b.p[0], b.p[1])) parallel.push([a.id, b.id]);
            if (arePerpendicular(a.p[0], a.p[1], b.p[0], b.p[1])) perpendicular.push([a.id, b.id]);
          }
        }
        const wanted = family === 'pickParallel' ? parallel : perpendicular;
        const other = family === 'pickParallel' ? perpendicular : parallel;
        expect(wanted).toHaveLength(1);
        expect(other).toHaveLength(0);
        expect(decodeIds(q.solution).sort()).toEqual([...wanted[0]].sort());
        if (family === 'pickParallel') {
          const [a, b] = wanted[0].map((id) => linePts(s, id));
          expect(areDistinctParallel(a[0], a[1], b[0], b[1])).toBe(true);
        }
      }
    }
  });

  it('parallelToGiven / perpendicularToGiven: the selected lines are exactly those related to the given line', () => {
    for (const family of ['parallelToGiven', 'perpendicularToGiven']) {
      const test = family === 'parallelToGiven' ? areParallel : arePerpendicular;
      for (const q of of(family)) {
        const s = q.scene!;
        const given = (q.promptParams!.line as string);
        const givenLine = s.lines!.find((l) => l.id.replace('-', '') === given)!;
        const g = linePts(s, givenLine.id);
        const related = s.lines!.filter((l) => l.id !== givenLine.id && test(g[0], g[1], ...linePts(s, l.id))).map((l) => l.id);
        expect(related.length).toBeGreaterThanOrEqual(1);
        expect(decodeIds(q.solution).sort()).toEqual(related.sort());
        // Every unrelated line is clearly oblique or the opposite relation, never nearly parallel/perpendicular.
        for (const l of s.lines!) {
          if (l.id === givenLine.id || related.includes(l.id)) continue;
          const theta = acuteBetween(dirOf(g), dirOf(linePts(s, l.id)));
          if (theta > 0.001 && theta < 89.999) {
            expect(theta).toBeGreaterThanOrEqual(27.9);
            expect(theta).toBeLessThanOrEqual(62.1);
          }
        }
        if (family === 'parallelToGiven') for (const id of related) expect(areDistinctParallel(g[0], g[1], ...linePts(s, id))).toBe(true);
      }
    }
  });
});

describe('Concepts practice: vertices, sides, diagonals', () => {
  it('tapVertex accepts every vertex and rejects points on a side or inside, with a specific explanation', () => {
    expect(of('tapVertex').length).toBeGreaterThan(100);
    for (const q of of('tapVertex')) {
      const s = q.scene!;
      const order = orderedCorners(s);
      const pts = order.map((n) => at(s, n));
      expect(validatePolygon(pts).ok).toBe(true);
      for (const name of order) expect(q.evaluate(name).correct).toBe(true);
      for (const p of s.points) {
        if (order.includes(p.id)) continue;
        const onSide = pts.some((a, i) => pointOnSegment(p, a, pts[(i + 1) % pts.length]));
        const inside = pointInPolygon(p, pts);
        expect(onSide || inside).toBe(true);
        const result = q.evaluate(p.id);
        expect(result.correct).toBe(false);
        expect(result.messageKey).toContain(onSide ? 'onSide' : 'inside');
      }
    }
  });

  it('selectAllVertices needs every corner and rejects the extra marked points', () => {
    for (const q of of('selectAllVertices')) {
      const s = q.scene!;
      const order = orderedCorners(s);
      expect(decodeIds(q.solution).sort()).toEqual([...order].sort());
      const extras = s.points.filter((p) => !order.includes(p.id));
      expect(extras.length).toBeGreaterThanOrEqual(2);
      expect(q.evaluate([...order, extras[0].id].join(',')).correct).toBe(false);
      expect(q.evaluate(order.slice(1).join(',')).correct).toBe(false);
      expect(q.evaluate([...order].reverse().join(',')).correct).toBe(true); // order of tapping is irrelevant
    }
  });

  it('selectSide: any side is accepted unless a named side is asked', () => {
    for (const q of of('selectSide')) {
      const s = q.scene!;
      if (q.promptKey.endsWith('tapSideNamed')) {
        const target = decodeIds(q.solution)[0];
        for (const side of sides(s)) expect(q.evaluate(side).correct).toBe(side === target);
      } else for (const side of sides(s)) expect(q.evaluate(side).correct).toBe(true);
    }
  });

  it('diagonalSelect / allDiagonals: diagonals join non-adjacent vertices; sides and mid-side segments are not diagonals', () => {
    for (const family of ['diagonalSelect', 'allDiagonals']) {
      for (const q of of(family)) {
        const s = q.scene!;
        const order = orderedCorners(s);
        const pts = order.map((n) => at(s, n));
        expect(validatePolygon(pts).ok && isConvexPolygon(pts)).toBe(true);
        const solution = decodeIds(q.solution);
        for (const id of solution) {
          const seg = s.segments!.find((x) => x.id === id)!;
          expect(classifyConnection(order, seg.a, seg.b), `${q.id}`).toBe('diagonal');
        }
        for (const seg of s.segments!) {
          if (solution.includes(seg.id)) continue;
          const bothVertices = order.includes(seg.a) && order.includes(seg.b);
          if (bothVertices) {
            expect(classifyConnection(order, seg.a, seg.b)).toBe('side');
            expect(q.evaluate(seg.id).messageKey).toContain('fb.diag.side');
          } else {
            const m = at(s, order.includes(seg.a) ? seg.b : seg.a);
            expect(pts.some((a, i) => pointOnSegment(m, a, pts[(i + 1) % pts.length]))).toBe(true);
            expect(q.evaluate(seg.id).messageKey).toContain('notVertex');
          }
        }
        if (family === 'allDiagonals') {
          expect(solution.length).toBeGreaterThanOrEqual(2);
          expect(q.evaluate(solution.slice(1).join(',')).messageKey).toContain('missing');
        }
      }
    }
  });

  it('sideOrDiagonal: the answer follows the vertex order; "neither" involves a point in the middle of a side', () => {
    for (const q of of('sideOrDiagonal')) {
      const s = q.scene!;
      const order = orderedCorners(s);
      const seg = q.promptParams!.seg as string;
      const [a, b] = [seg[0], seg[1]];
      if (order.includes(a) && order.includes(b)) expect(q.solution).toBe(classifyConnection(order, a, b));
      else {
        expect(q.solution).toBe('neither');
        expect(q.difficulty).toBe('advanced');
        const m = at(s, order.includes(a) ? b : a);
        const pts = order.map((n) => at(s, n));
        expect(pts.some((p, i) => pointOnSegment(m, p, pts[(i + 1) % pts.length]))).toBe(true);
      }
      if (q.difficulty === 'intermediate') expect(q.response.type === 'choice' && q.response.options).toHaveLength(2);
    }
    expect(of('sideOrDiagonal').filter((q) => q.solution === 'neither').length).toBeGreaterThan(10);
  });
});

describe('Concepts practice: polygons and non-polygons', () => {
  const polygonKind = (scene: GeoScene): 'polygon' | 'open' | 'circle' | 'crossing' => {
    if (scene.circles?.length) return 'circle';
    const poly = scene.polygons![0];
    if (poly.open) return 'open';
    return validatePolygon(poly.vertices.map((v) => at(scene, v))).ok ? 'polygon' : 'crossing';
  };

  it('isPolygon: the right option is a valid polygon (or the only non-polygon), judged from the coordinates', () => {
    for (const q of of('isPolygon')) {
      const negative = q.promptKey.endsWith('polygonNo');
      if (q.response.type !== 'choice') throw new Error('choice expected');
      const kinds = q.response.options.map((o) => polygonKind(o.scene!));
      expect(kinds.filter((k) => (k === 'polygon') !== negative)).toHaveLength(1);
      expect(kinds[q.response.options.findIndex((o) => o.id === q.solution)] === 'polygon').toBe(!negative);
      if (q.difficulty === 'basic') expect(kinds.every((k) => k !== 'crossing')).toBe(true);
    }
  });

  it('selectAllPolygons: the selection is exactly the closed, non-crossing figures; concave polygons count', () => {
    let concave = 0;
    for (const q of of('selectAllPolygons')) {
      const s = q.scene!;
      const expected = s.polygons!.filter((p) => !p.open && validatePolygon(p.vertices.map((v) => at(s, v))).ok).map((p) => p.id);
      if (s.polygons!.some((p) => !p.open && validatePolygon(p.vertices.map((v) => at(s, v))).ok && !isConvexPolygon(p.vertices.map((v) => at(s, v))))) concave += 1;
      expect(decodeIds(q.solution).sort()).toEqual(expected.sort());
      expect(expected.length).toBeGreaterThanOrEqual(1);
      expect(s.polygons!.length + (s.circles?.length ?? 0)).toBe(4);
      // The four cells never overlap.
      for (const p of s.polygons!) for (const v of p.vertices) expect(at(s, v).x >= 10 && at(s, v).x <= 310).toBe(true);
    }
    expect(concave).toBeGreaterThan(20);
  });

  it('correctShapeClaim / matchPolygonName: the number of sides matches the name', () => {
    const NAMES: Record<string, number> = { triangle: 3, quadrilateral: 4, pentagon: 5, hexagon: 6 };
    for (const q of of('correctShapeClaim')) {
      const n = q.scene!.polygons![0].vertices.length;
      expect(NAMES[q.solution]).toBe(n);
      expect(NAMES[q.promptKey.split('.').pop()!]).not.toBe(n);
      expect(validatePolygon(polygonPts(q.scene!, 'fig')).ok).toBe(true);
    }
    for (const q of of('matchPolygonName')) {
      for (const pair of matchPairs(q)) {
        const scene = sceneOptionById(q, pair.right);
        const pts = polygonPts(scene, 'fig');
        expect(pts.length).toBe(NAMES[pair.left.replace('c-', '')]);
        expect(validatePolygon(pts).ok).toBe(true);
      }
    }
  });
});

describe('Concepts practice: matching', () => {
  it('matchDefinition / matchIllustration never pair concepts that describe the same figure', () => {
    for (const q of of('matchDefinition').concat(of('matchIllustration'))) {
      const concepts = matchPairs(q).map((p) => p.left.replace('c-', ''));
      for (const group of OVERLAP_GROUPS) expect(concepts.filter((c) => group.includes(c as never)).length, `${q.id} ${concepts}`).toBeLessThanOrEqual(1);
      expect(new Set(concepts).size).toBe(concepts.length);
      expect(concepts.length).toBe(q.difficulty === 'advanced' ? 4 : 3);
    }
  });

  it('matchIllustration: every drawing really shows its concept (checked from coordinates)', () => {
    for (const q of of('matchIllustration')) {
      for (const pair of matchPairs(q)) {
        const concept = pair.left.replace('c-', '');
        const s = sceneOptionById(q, pair.right);
        const angleKind = () => {
          const v = at(s, s.rays![0].from);
          const u1 = sub(at(s, s.rays![0].through), v);
          const u2 = sub(at(s, s.rays![1].through), v);
          return { kind: kindOfArms(u1, u2), deg: (Math.acos((u1.x * u2.x + u1.y * u2.y) / (Math.hypot(u1.x, u1.y) * Math.hypot(u2.x, u2.y))) * 180) / Math.PI };
        };
        switch (concept) {
          case 'point':
            expect(s.points).toHaveLength(1);
            expect(s.segments ?? []).toHaveLength(0);
            break;
          case 'segment':
            expect(s.segments).toHaveLength(1);
            expect(s.rays ?? []).toHaveLength(0);
            expect(s.lines ?? []).toHaveLength(0);
            break;
          case 'ray':
            expect(s.rays).toHaveLength(1);
            expect(s.segments ?? []).toHaveLength(0);
            break;
          case 'line':
            expect(s.lines).toHaveLength(1);
            expect(s.segments ?? []).toHaveLength(0);
            break;
          case 'angle':
            expect(s.rays).toHaveLength(2);
            expect(Math.abs(angleKind().deg - 90)).toBeGreaterThanOrEqual(19);
            break;
          case 'rightAngle':
            expect(angleKind().kind).toBe('right');
            expect(s.angles![0].marker).toBe('right');
            break;
          case 'acuteAngle':
            expect(angleKind().kind).toBe('acute');
            expect(angleKind().deg).toBeLessThanOrEqual(70);
            break;
          case 'obtuseAngle':
            expect(angleKind().kind).toBe('obtuse');
            expect(angleKind().deg).toBeGreaterThanOrEqual(115);
            break;
          case 'polygon':
            expect(validatePolygon(polygonPts(s, 'fig')).ok).toBe(true);
            expect(s.polygons![0].open).toBeFalsy();
            break;
          case 'diagonal': {
            const names = s.points.map((p) => p.id);
            const d = s.segments!.find((x) => x.id === 'diag')!;
            expect(classifyConnection(names, d.a, d.b)).toBe('diagonal');
            break;
          }
          case 'parallel': {
            const [a, b] = s.lines!.map((l) => linePts(s, l.id));
            expect(areDistinctParallel(a[0], a[1], b[0], b[1])).toBe(true);
            break;
          }
          case 'perpendicular': {
            const [a, b] = s.lines!.map((l) => linePts(s, l.id));
            expect(arePerpendicular(a[0], a[1], b[0], b[1])).toBe(true);
            expect(s.angles![0].marker).toBe('right');
            break;
          }
          case 'intersecting': {
            const [a, b] = s.lines!.map((l) => linePts(s, l.id));
            expect(areParallel(a[0], a[1], b[0], b[1])).toBe(false);
            expect(arePerpendicular(a[0], a[1], b[0], b[1])).toBe(false);
            expect(Math.abs(acuteBetween(dirOf(a), dirOf(b)) - 90)).toBeGreaterThanOrEqual(27.9);
            break;
          }
          case 'perimeter': {
            const inner = s.segments!.filter((x) => x.id.startsWith('in'));
            const outer = s.segments!.filter((x) => x.dashed);
            expect(outer.length).toBe(inner.length);
            break;
          }
          case 'area':
            expect(s.polygons![0].fill).toBe(true);
            expect(validatePolygon(polygonPts(s, 'poly')).ok).toBe(true);
            break;
          default:
            throw new Error(`unexpected concept ${concept}`);
        }
      }
    }
  });

  it('matchTriangleSides / matchTriangleAngles: each drawing is the triangle kind named, from exact coordinates', () => {
    for (const q of of('matchTriangleSides')) {
      for (const pair of matchPairs(q)) {
        const s = sceneOptionById(q, pair.right);
        const [a, b, c] = ['a', 'b', 'c'].map((id) => at(s, id));
        const info = classifyTriangle(a, b, c);
        expect(info.valid).toBe(true);
        expect(info.sides).toBe(pair.left.replace('c-', ''));
        // Tick marks: equal ticks exactly on equal sides, and only when the triangle has equal sides.
        const lengths = s.segments!.map((x) => dist(at(s, x.a), at(s, x.b)));
        s.segments!.forEach((x, i) => s.segments!.forEach((y, j) => {
          if (i < j && x.ticks !== undefined && y.ticks !== undefined) expect(x.ticks === y.ticks).toBe(Math.abs(lengths[i] - lengths[j]) < 1e-6 * lengths[i]);
        }));
        if (info.sides === 'scalene') for (const seg of s.segments!) expect(seg.ticks).toBeDefined();
        if (info.sides === 'isosceles') {
          expect(s.segments!.filter((x) => x.ticks).length).toBe(2);
          // The third side is clearly different from the equal pair (no near-equilateral).
          const equalPair = lengths.filter((l) => lengths.filter((m) => Math.abs(m - l) < 1e-6 * l).length === 2)[0];
          const third = lengths.find((l) => Math.abs(l - equalPair) > 1e-6 * l)!;
          expect(Math.abs(third / equalPair - 1)).toBeGreaterThan(0.1);
        }
      }
    }
    for (const q of of('matchTriangleAngles')) {
      for (const pair of matchPairs(q)) {
        const s = sceneOptionById(q, pair.right);
        const [a, b, c] = ['a', 'b', 'c'].map((id) => at(s, id));
        const info = classifyTriangle(a, b, c);
        expect(info.angles).toBe(pair.left.replace('c-', ''));
        const verts = [a, b, c];
        const maxDeg = Math.max(...verts.map((_, i) => interiorAngle(verts, i)));
        const near = verts.map((_, i) => Math.abs(interiorAngle(verts, i) - 90));
        if (info.angles === 'right') expect(s.angles!.some((m) => m.marker === 'right')).toBe(true);
        else expect(Math.min(...near)).toBeGreaterThanOrEqual(14);
        if (info.angles === 'obtuse') expect(maxDeg).toBeGreaterThanOrEqual(112);
      }
    }
  });

  it('match answers: partial, swapped and unknown pairs are rejected with marks on the pairs', () => {
    const q = of('matchDefinition')[0];
    const pairs = matchPairs(q);
    const partial = q.evaluate(`${pairs[0].left}:${pairs[0].right}`);
    expect(partial.correct).toBe(false);
    expect(partial.messageKey).toContain('incomplete');
    expect(Object.values(partial.marks!)).toContain('missing');
    const swapped = q.evaluate(pairs.map((p, i) => `${p.left}:${pairs[(i + 1) % pairs.length].right}`).join(','));
    expect(swapped.correct).toBe(false);
    expect(Object.values(swapped.marks!)).toContain('wrong');
    const mixed = q.evaluate(pairs.map((p, i) => `${p.left}:${i === 0 ? pairs[1].right : i === 1 ? pairs[0].right : p.right}`).join(','));
    expect(mixed.correct).toBe(false);
    expect(mixed.marks![pairs[2].left]).toBe('correct');
    expect(q.evaluate([...pairs].reverse().map((p) => `${p.left}:${p.right}`).join(',')).correct).toBe(true); // order of pairs is irrelevant
    expect(q.evaluate(`${q.solution},zz:yy`).correct).toBe(true); // unknown pairs are ignored
  });
});

describe('Concepts practice: variety and rotation invariance', () => {
  it('figures appear in many orientations and the right answer moves around', () => {
    const bins = new Set<number>();
    const positions = new Set<number>();
    for (const q of of('rightAngleChoice')) {
      if (q.response.type !== 'choice') continue;
      const s = sceneOptionById(q, q.solution);
      const v = at(s, s.rays![0].from);
      const d = sub(at(s, s.rays![0].through), v);
      bins.add(Math.floor(((Math.atan2(d.y, d.x) * 180) / Math.PI + 360) % 360 / 30));
      positions.add(q.response.options.findIndex((o) => o.id === q.solution));
    }
    expect(bins.size).toBeGreaterThanOrEqual(10);
    expect(positions.size).toBe(3);
    const lineDirs = new Set<number>();
    for (const q of of('lineRelation')) {
      const [a, b] = linePts(q.scene!, q.scene!.lines![0].id);
      lineDirs.add(Math.floor(((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 360) % 180 / 15));
    }
    expect(lineDirs.size).toBeGreaterThanOrEqual(10);
  });

  it('angle and line kinds do not change when the figure is turned', () => {
    for (const rotation of Array.from({ length: 24 }, (_, i) => i * 15)) {
      let n = 0;
      const random = () => ((n += 1) * 0.6180339887) % 1;
      for (const [degrees, kind] of [[90, 'right'], [40, 'acute'], [130, 'obtuse']] as const) {
        const s = angleFig(random, degrees, { rotation });
        const v = at(s, s.rays![0].from);
        expect(kindOfArms(sub(at(s, s.rays![0].through), v), sub(at(s, s.rays![1].through), v))).toBe(kind);
      }
      for (const relation of ['parallel', 'perpendicular', 'intersecting'] as const) {
        const { scene } = twoLinesFig(random, relation, { direction: rotation + 7 });
        const [a, b] = scene.lines!.map((l) => linePts(scene, l.id));
        expect(areParallel(a[0], a[1], b[0], b[1])).toBe(relation === 'parallel');
        expect(arePerpendicular(a[0], a[1], b[0], b[1])).toBe(relation === 'perpendicular');
      }
    }
    for (const kind of ['equilateral', 'isosceles', 'scalene', 'right', 'acute', 'obtuse'] as const) {
      const fig = triangleFigForTest(kind);
      const base = fig.pts;
      for (let rot = 0; rot < 360; rot += 15) {
        const turned = base.map((p) => rotatePoint(p, rot, { x: 160, y: 160 }));
        const info = classifyTriangle(turned[0], turned[1], turned[2]);
        expect(info.sides).toBe(fig.sides);
        expect(info.angles).toBe(fig.angles);
      }
    }
    expect(unit(90).y).toBeCloseTo(1);
  });
});

// Corner points of a polygon scene in order: the generators draw the sides first, each starting where the last ended.
function orderedCorners(scene: GeoScene): string[] {
  const segs = scene.segments ?? [];
  const order = [segs[0].a];
  let current = segs[0].a;
  for (let i = 0; i < segs.length; i += 1) {
    if (segs[i].a !== current) throw new Error('sides are not in order');
    current = segs[i].b;
    if (current === order[0]) return order;
    order.push(current);
  }
  throw new Error('outline does not close');
}
