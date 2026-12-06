import { describe, expect, it, vi } from 'vitest';
import { GEO4_DIFFICULTIES, decodeIds, encodeGridPoints, type Geo4Difficulty, type Geo4Question } from '../question';
import { classifyTriangle, dist, isPossibleTriangleCombination, rotatePoint, type Pt } from '../math';
import type { GeoScene } from '../scene';
import { FAMILIES, GRID_N, evaluateGridTriangle, generateTrianglesQuestions, gridSolutionsFor, parseMatrix } from '../units/triangles/questions';
import { STATEMENTS, COUNTER_STATEMENTS, statementTruth } from '../units/triangles/statements';
import { ALL_CELLS, POSSIBLE_CELLS, angleDegrees, designTriangle, isInsideStage, labelsAreClear, place, visualMargins } from '../units/triangles/tri';

vi.setConfig({ testTimeout: 120_000 });

const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);
const all: { q: Geo4Question; difficulty: Geo4Difficulty; seed: number }[] = [];
for (const seed of SEEDS) for (const difficulty of GEO4_DIFFICULTIES) for (const entry of generateTrianglesQuestions({ difficulty, count: 20, seed })) all.push({ q: entry.payload!, difficulty, seed });

const byFamily = (family: string) => all.filter((x) => x.q.family === family).map((x) => x.q);

/** Triangles drawn in a scene (as polygons, or as three points joined by segments). */
function trianglesIn(scene: GeoScene): Pt[][] {
  const byId = new Map(scene.points.map((p) => [p.id, p]));
  if (scene.polygons?.length) return scene.polygons.map((poly) => poly.vertices.map((id) => byId.get(id)!));
  const parent = new Map<string, string>();
  const find = (x: string): string => (parent.get(x) === x || !parent.has(x) ? x : find(parent.get(x)!));
  for (const p of scene.points) parent.set(p.id, p.id);
  for (const s of scene.segments ?? []) parent.set(find(s.a), find(s.b));
  const groups = new Map<string, Pt[]>();
  for (const s of scene.segments ?? []) for (const id of [s.a, s.b]) {
    const g = groups.get(find(id)) ?? [];
    if (!g.some((q) => q === byId.get(id))) g.push(byId.get(id)!);
    groups.set(find(id), g);
  }
  return [...groups.values()].filter((g) => g.length === 3);
}

function everyTriangle(q: Geo4Question): Pt[][] {
  const out: Pt[][] = [];
  if (q.scene) out.push(...trianglesIn(q.scene));
  if (q.response.type === 'matrix') for (const item of q.response.items) out.push(...trianglesIn(item.scene));
  if (q.response.type === 'choice') for (const o of q.response.options) if (o.scene) out.push(...trianglesIn(o.scene));
  return out;
}

const VISUAL = ['pickBySides', 'pickByAngles', 'nameSides', 'nameAngles', 'findEqualSides', 'findSpecialAngle', 'selectAll', 'classifyRotated', 'rotatedReference', 'classifyWithTicks', 'classifyWithLengths', 'classifyWithAngleMarks', 'baseAndLegs', 'classifyBoth', 'matchDescription', 'matrixPlace', 'matrixComplete', 'counterexample', 'correctClassification'];

const wrongAnswerFor = (q: Geo4Question): string => {
  const r = q.response;
  if (r.type === 'choice') return r.options.find((o) => !q.evaluate(o.id).correct)!.id;
  if (r.type === 'count') return '99';
  if (r.type === 'grid') return '0,0;0,1;0,2';
  return '';
};

describe('Triangles question generation (150 seeds x 3 levels x 20)', () => {
  it('every question is sound: the solution is accepted, a wrong answer is rejected with an explanation', () => {
    for (const { q } of all) {
      expect(q.evaluate(q.solution).correct, q.id).toBe(true);
      const wrong = q.evaluate(wrongAnswerFor(q));
      expect(wrong.correct, `${q.id} wrong`).toBe(false);
      expect(wrong.messageKey, q.id).toBeTruthy();
    }
  });

  it('every declared family is generated at every level it declares, and only there', () => {
    for (const family of FAMILIES) {
      for (const level of GEO4_DIFFICULTIES) {
        const seen = all.some((x) => x.q.family === family.family && x.difficulty === level);
        expect(seen, `${family.family}@${level}`).toBe(family.difficulties.includes(level));
      }
      expect(family.skill.length).toBeGreaterThan(10);
    }
    expect(new Set(FAMILIES.map((f) => f.family)).size).toBe(FAMILIES.length);
  });

  it('covers every interaction type the spec asks for', () => {
    const types = new Set(all.map((x) => x.q.response.type));
    for (const type of ['choice', 'select', 'grid', 'count', 'matrix']) expect(types.has(type as never), type).toBe(true);
  });

  it('uses seeded randomness only: the same seed gives the same questions', () => {
    const a = generateTrianglesQuestions({ difficulty: 'advanced', count: 20, seed: 77 }).map((x) => JSON.stringify([x.payload!.promptKey, x.payload!.scene, x.payload!.solution]));
    const b = generateTrianglesQuestions({ difficulty: 'advanced', count: 20, seed: 77 }).map((x) => JSON.stringify([x.payload!.promptKey, x.payload!.scene, x.payload!.solution]));
    expect(a).toEqual(b);
  });

  it('visual-identification triangles are valid, unambiguous (no near-90 degree angle, no near-equal sides) and inside the stage', () => {
    let checked = 0;
    for (const { q } of all) {
      if (!VISUAL.includes(q.family)) continue;
      for (const pts of everyTriangle(q)) {
        const info = classifyTriangle(pts[0], pts[1], pts[2]);
        expect(info.valid, q.id).toBe(true);
        const m = visualMargins(pts);
        expect(m.nearRight, `${q.id} near right`).toBeGreaterThanOrEqual(10);
        expect(m.nearEqual, `${q.id} near equal`).toBeGreaterThanOrEqual(0.08);
        expect(m.minAngle, `${q.id} sliver`).toBeGreaterThanOrEqual(23.99);
        expect(isInsideStage(pts, 8), `${q.id} inside stage`).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(3000);
  });

  it('labels never overlap each other or a line, and stay inside the stage', () => {
    for (const { q } of all) {
      if (!q.scene || q.scene.polygons || q.scene.grid) continue;
      expect(labelsAreClear(q.scene), q.id).toBe(true);
    }
  });

  it('equal-side ticks, right-angle markers, degree labels and length labels match the mathematics exactly', () => {
    let ticks = 0;
    let rights = 0;
    let degrees = 0;
    let lengths = 0;
    for (const { q } of all) {
      const scene = q.scene;
      if (!scene) continue;
      const byId = new Map(scene.points.map((p) => [p.id, p]));
      const segs = scene.segments ?? [];
      const len = (s: { a: string; b: string }) => dist(byId.get(s.a)!, byId.get(s.b)!);
      // ticks: within one triangle (segments sharing a prefix), same count <=> same length
      const groups = new Map<string, typeof segs>();
      for (const s of segs) groups.set(s.a.startsWith('L') || s.a.startsWith('R') ? s.a[0] : 'x', [...(groups.get(s.a.startsWith('L') || s.a.startsWith('R') ? s.a[0] : 'x') ?? []), s]);
      for (const group of groups.values()) {
        const marked = group.filter((s) => s.ticks);
        if (marked.length === 3) {
          for (const s of marked) for (const t of marked) {
            ticks += 1;
            expect((s.ticks === t.ticks) === Math.abs(len(s) - len(t)) < 1e-6 * len(s), `${q.id} ticks`).toBe(true);
          }
        }
      }
      for (const a of scene.angles ?? []) {
        const v = byId.get(a.vertex)!;
        const u = byId.get(a.a)!;
        const w = byId.get(a.b)!;
        const cos = ((u.x - v.x) * (w.x - v.x) + (u.y - v.y) * (w.y - v.y)) / (dist(u, v) * dist(w, v));
        if (a.marker === 'right') {
          rights += 1;
          expect(Math.abs(cos), `${q.id} right marker`).toBeLessThan(1e-9);
        } else if (q.family !== 'findSpecialAngle') expect(Math.abs(cos), `${q.id} arc on a right angle`).toBeGreaterThan(1e-6);
      }
      for (const p of scene.points) {
        const m = /^(\d+)°$/.exec(p.label ?? '');
        if (!m) continue;
        degrees += 1;
        const tri = trianglesIn(scene).find((t) => t.includes(p))!;
        const deg = angleDegrees(tri)[tri.indexOf(p)];
        expect(Math.abs(deg - Number(m[1])), `${q.id} degree label`).toBeLessThan(1e-6);
      }
      const labelled = segs.filter((s) => s.label && /^\d+$/.test(s.label));
      if (labelled.length === 3) {
        lengths += 1;
        const ratio = len(labelled[0]) / Number(labelled[0].label);
        for (const s of labelled) expect(len(s) / Number(s.label), `${q.id} length label`).toBeCloseTo(ratio, 6);
      }
    }
    expect(ticks).toBeGreaterThan(100);
    expect(rights).toBeGreaterThan(100);
    expect(degrees).toBeGreaterThan(100);
    expect(lengths).toBeGreaterThan(50);
  });

  it('the stated classification of the drawn triangle is correct (name questions)', () => {
    for (const q of [...byFamily('nameSides'), ...byFamily('classifyWithTicks'), ...byFamily('classifyWithLengths'), ...byFamily('classifyRotated')]) {
      const [pts] = trianglesIn(q.scene!);
      const info = classifyTriangle(pts[0], pts[1], pts[2]);
      if (/(\.angles|nameAngles)$/.test(q.promptKey)) expect(q.solution, q.id).toBe(info.angles);
      else expect(q.solution, q.id).toBe(info.sides);
    }
    for (const q of byFamily('nameAngles')) {
      const [pts] = trianglesIn(q.scene!);
      expect(q.solution).toBe(classifyTriangle(pts[0], pts[1], pts[2]).angles);
    }
    for (const q of byFamily('classifyBoth')) {
      const [pts] = trianglesIn(q.scene!);
      const info = classifyTriangle(pts[0], pts[1], pts[2]);
      expect(q.solution).toBe(`${info.sides}.${info.angles}`);
    }
  });

  it('shows varied orientations: not always the right angle in one corner, not always the same side at the bottom', () => {
    const rightCorner = new Set<string>();
    const octants = new Set<number>();
    const apexDirections = new Set<number>();
    for (const q of [...byFamily('nameAngles'), ...byFamily('findSpecialAngle'), ...byFamily('classifyRotated')]) {
      const [pts] = trianglesIn(q.scene!);
      const info = classifyTriangle(pts[0], pts[1], pts[2]);
      const cx = (pts[0].x + pts[1].x + pts[2].x) / 3;
      const cy = (pts[0].y + pts[1].y + pts[2].y) / 3;
      const deg = angleDegrees(pts);
      if (info.angles === 'right') {
        const v = pts[deg.findIndex((d) => Math.abs(d - 90) < 1e-6)];
        rightCorner.add(`${v.x < cx ? 'L' : 'R'}${v.y < cy ? 'T' : 'B'}`);
      }
    }
    for (const q of byFamily('nameSides')) {
      const [pts] = trianglesIn(q.scene!);
      const info = classifyTriangle(pts[0], pts[1], pts[2]);
      if (info.apex === null) continue;
      const cx = (pts[0].x + pts[1].x + pts[2].x) / 3;
      const cy = (pts[0].y + pts[1].y + pts[2].y) / 3;
      const apex = pts[info.apex];
      apexDirections.add(Math.floor((((Math.atan2(apex.y - cy, apex.x - cx) * 180) / Math.PI + 360) % 360) / 45));
      const longest = [0, 1, 2].reduce((best, i) => (info.lengths[i] > info.lengths[best] ? i : best), 0);
      const a = pts[(longest + 1) % 3];
      const b = pts[(longest + 2) % 3];
      octants.add(Math.floor((((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 720) % 180) / 22.5));
    }
    expect(rightCorner.size).toBe(4);
    expect(octants.size).toBeGreaterThanOrEqual(7);
    expect(apexDirections.size).toBeGreaterThanOrEqual(7);
  });

  it('rotation and reflection never change a triangle\'s classification', () => {
    for (const { q } of all.slice(0, 4000)) {
      for (const pts of everyTriangle(q)) {
        const info = classifyTriangle(pts[0], pts[1], pts[2]);
        for (const turn of [37, 90, 143, 251]) {
          const r = pts.map((p) => rotatePoint(p, turn, { x: 160, y: 160 }));
          const m = classifyTriangle(r[0], r[1], r[2]);
          expect([m.sides, m.angles]).toEqual([info.sides, info.angles]);
          const f = classifyTriangle({ x: -r[0].x, y: r[0].y }, { x: -r[1].x, y: r[1].y }, { x: -r[2].x, y: r[2].y });
          expect([f.sides, f.angles]).toEqual([info.sides, info.angles]);
        }
      }
    }
  });

  it('every cell design is built exactly: the right kind from raw coordinates, and equilateral only acute', () => {
    let n = 0;
    const random = (() => { let s = 5; return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); })();
    for (const cell of POSSIBLE_CELLS) {
      for (let i = 0; i < 40; i += 1) {
        const pts = place(designTriangle(cell, random), { rotation: random() * 360, mirror: random() < 0.5 });
        const info = classifyTriangle(pts[0], pts[1], pts[2]);
        expect([info.sides, info.angles, info.valid]).toEqual([cell.sides, cell.angles, true]);
        n += 1;
      }
    }
    expect(n).toBe(7 * 40);
    expect(() => designTriangle({ sides: 'equilateral', angles: 'right' }, Math.random)).toThrow();
    expect(() => designTriangle({ sides: 'equilateral', angles: 'obtuse' }, Math.random)).toThrow();
  });
});

describe('Convention: equilateral is also isosceles, but exclusive categories say so', () => {
  it('questions that offer equilateral AND isosceles as separate answers carry the exclusive-reading note', () => {
    let checked = 0;
    for (const { q } of all) {
      if (q.response.type !== 'choice') continue;
      const ids = q.response.options.map((o) => o.id);
      if (ids.includes('equilateral') && ids.includes('isosceles')) {
        // the answer labels themselves state the exclusive definitions, and the note says so too
        for (const o of q.response.options.filter((x) => ['equilateral', 'isosceles', 'scalene'].includes(x.id))) expect(o.labelKey, q.id).toMatch(/^geometry4\.triangles\.(name\.sides|fix)\./);
        expect(['geometry4.triangles.notes.sidesExclusive', 'geometry4.triangles.notes.ticksMeaning', 'geometry4.triangles.notes.rotRefSides'], q.id).toContain(q.noteKey);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it('"select all isosceles" accepts the equilateral triangles too, and never marks an inclusive answer wrong', () => {
    let withEquilateral = 0;
    for (const q of byFamily('selectAll').filter((x) => x.promptKey.endsWith('selectAll.isosceles'))) {
      const triangles = trianglesIn(q.scene!);
      const expected = triangles.map((t, i) => ({ id: `t${i + 1}`, info: classifyTriangle(t[0], t[1], t[2]) })).filter((x) => x.info.atLeastTwoEqual).map((x) => x.id);
      expect(decodeIds(q.solution).sort()).toEqual(expected.sort());
      if (triangles.some((t) => classifyTriangle(t[0], t[1], t[2]).sides === 'equilateral')) withEquilateral += 1;
      expect(q.noteKey).toBe('geometry4.triangles.notes.selectAllIsosceles');
    }
    expect(withEquilateral).toBeGreaterThan(5);
  });

  it('"which is isosceles" has exactly one fitting picture even under the inclusive reading', () => {
    for (const q of byFamily('pickBySides').filter((x) => x.promptKey.endsWith('pickSides.isosceles'))) {
      if (q.response.type !== 'choice') continue;
      const fitting = q.response.options.filter((o) => {
        const [t] = trianglesIn(o.scene!);
        return classifyTriangle(t[0], t[1], t[2]).atLeastTwoEqual;
      });
      expect(fitting).toHaveLength(1);
      expect(q.noteKey).toBe('geometry4.triangles.notes.isoscelesInclusive');
    }
  });

  it('statement truth is computed from the 7 possible cells and matches the known answers', () => {
    const known: Record<string, boolean> = {
      everyEquilateralIsosceles: true,
      everyIsoscelesEquilateral: false,
      equilateralCanBeRight: false,
      rightCanBeIsosceles: true,
      rightCanBeScalene: true,
      isoscelesCanBeObtuse: true,
      scaleneCanBeObtuse: true,
      everyAcuteEquilateral: false,
      everyRightScalene: false,
      everyEquilateralAcute: true,
      scaleneCanHaveEqualSides: false,
      obtuseCanBeEquilateral: false,
    };
    for (const s of STATEMENTS) expect(statementTruth(s), s.id).toBe(known[s.id]);
    expect(STATEMENTS.some((s) => statementTruth(s))).toBe(true);
    expect(STATEMENTS.some((s) => !statementTruth(s))).toBe(true);
    for (const s of COUNTER_STATEMENTS) expect(statementTruth(s), s.id).toBe(false);
  });

  it('the statement questions grade by the computed truth', () => {
    const seen = new Set<string>();
    for (const q of byFamily('statement')) {
      const id = q.promptKey.split('.')[3];
      const st = STATEMENTS.find((s) => s.id === id)!;
      expect(q.solution).toBe(statementTruth(st) ? 'true' : 'false');
      seen.add(id);
    }
    expect(seen.size).toBe(STATEMENTS.length);
  });

  it('counterexample questions: every correct triangle really fits the first part and breaks the second (from coordinates)', () => {
    const rule: Record<string, (i: ReturnType<typeof classifyTriangle>) => boolean> = {
      isoscelesAcute: (i) => i.atLeastTwoEqual && i.angles !== 'acute',
      rightScalene: (i) => i.angles === 'right' && i.sides !== 'scalene',
      acuteIsosceles: (i) => i.angles === 'acute' && !i.atLeastTwoEqual,
      scaleneAcute: (i) => i.sides === 'scalene' && i.angles !== 'acute',
      obtuseScalene: (i) => i.angles === 'obtuse' && i.sides !== 'scalene',
      rightIsosceles: (i) => i.angles === 'right' && !i.atLeastTwoEqual,
    };
    for (const q of byFamily('counterexample')) {
      const id = q.promptKey.split('.')[3];
      const triangles = trianglesIn(q.scene!);
      const expected = triangles.map((t, i) => ({ id: `t${i + 1}`, ok: rule[id](classifyTriangle(t[0], t[1], t[2])) })).filter((x) => x.ok).map((x) => x.id);
      expect(decodeIds(q.solution).sort()).toEqual(expected.sort());
      expect(expected.length).toBeGreaterThan(0);
      expect(expected.length).toBeLessThan(triangles.length);
    }
  });
});

describe('Possible and impossible combinations', () => {
  it('combinationPossible agrees with isPossibleTriangleCombination for all nine cells', () => {
    const seen = new Set<string>();
    for (const q of byFamily('combinationPossible')) {
      const [, , , , s, a] = q.promptKey.split('.');
      const key = `${s}.${a}`;
      seen.add(key);
      const [sides, angles] = [s, a] as [never, never];
      expect(q.solution, q.id).toBe(isPossibleTriangleCombination(sides, angles) ? 'yes' : 'no');
    }
    expect(seen.size).toBe(9);
  });

  it('whichImpossible offers exactly one impossible combination', () => {
    for (const q of byFamily('whichImpossible')) {
      if (q.response.type !== 'choice') continue;
      const impossible = q.response.options.filter((o) => { const [s, a] = o.id.split('.'); return !isPossibleTriangleCombination(s as never, a as never); });
      expect(impossible).toHaveLength(1);
      expect(q.solution).toBe(impossible[0].id);
    }
  });

  it('impossible cells are only ever shown by questions that ask about possibility; the matrix tasks never hold one', () => {
    for (const { q } of all) {
      if (q.family === 'matrixPlace' || q.family === 'matrixComplete') {
        for (const [, cell] of parseMatrix(q.solution)) expect(isPossibleTriangleCombination(cell.sides, cell.angles)).toBe(true);
      }
      if (q.response.type === 'choice' && !['combinationPossible', 'whichImpossible'].includes(q.family)) {
        for (const o of q.response.options) expect(['equilateral.right', 'equilateral.obtuse']).not.toContain(o.id);
      }
    }
  });

  it('countPossible answers come from the table', () => {
    const expected: Record<string, number> = { all: 7, equilateral: 1, right: 2, obtuse: 2, acute: 3 };
    const kinds = new Set<string>();
    for (const q of byFamily('countPossible')) {
      const kind = q.promptKey.split('.').pop()!;
      kinds.add(kind);
      expect(q.solution).toBe(String(expected[kind]));
      expect(q.evaluate(String(expected[kind] + 1)).correct).toBe(false);
    }
    expect(kinds.size).toBe(5);
    expect(POSSIBLE_CELLS.length + 2).toBe(ALL_CELLS.length);
  });
});

describe('Matrix tasks', () => {
  it('place every triangle by its true cell; a wrong cell is rejected with a per-item explanation; incomplete is flagged', () => {
    for (const q of [...byFamily('matrixPlace'), ...byFamily('matrixComplete')]) {
      if (q.response.type !== 'matrix') throw new Error('type');
      const pairs = q.solution.split(',');
      expect(pairs).toEqual([...pairs].sort());
      expect(pairs).toHaveLength(q.response.items.length);
      expect(q.evaluate(q.solution).correct).toBe(true);
      for (const item of q.response.items) {
        const [tri] = trianglesIn(item.scene);
        const info = classifyTriangle(tri[0], tri[1], tri[2]);
        expect(q.solution).toContain(`${item.id}:${info.sides}/${info.angles}`);
      }
      expect(q.response.rows).toEqual(['scalene', 'isosceles', 'equilateral']);
      expect(q.response.cols).toEqual(['acute', 'right', 'obtuse']);
      const swapped = pairs.map((p, i) => (i === 0 ? p.replace(/:.*/, ':scalene/acute').replace(/^(\w+):scalene\/acute$/, (_, id) => (p === `${id}:scalene/acute` ? `${id}:isosceles/obtuse` : `${id}:scalene/acute`)) : p)).join(',');
      const bad = q.evaluate(swapped);
      expect(bad.correct).toBe(false);
      expect(Object.values(bad.marks ?? {})).toContain('wrong');
      expect(q.evaluate(pairs.slice(1).join(',')).messageKey).toBe('geometry4.triangles.fb.matrix.incomplete');
    }
  });

  it('matrixComplete has five triangles in at least four different boxes', () => {
    for (const q of byFamily('matrixComplete')) {
      const cells = new Set([...parseMatrix(q.solution).values()].map((c) => `${c.sides}/${c.angles}`));
      expect(cells.size).toBe(5);
    }
  });
});

describe('Construction on a grid accepts every valid answer', () => {
  const targets = [
    { sides: 'isosceles' as const },
    { sides: 'scalene' as const },
    { angles: 'acute' as const },
    { angles: 'right' as const },
    { angles: 'obtuse' as const },
    ...(['isosceles', 'scalene'] as const).flatMap((sides) => (['acute', 'right', 'obtuse'] as const).map((angles) => ({ sides, angles }))),
  ];

  it('every grid triangle is judged by its coordinates: accepted exactly when it fits, in any vertex order', () => {
    for (const target of targets) {
      const solutions = gridSolutionsFor(target);
      expect(solutions.length, JSON.stringify(target)).toBeGreaterThan(20);
      for (const pts of solutions.filter((_, i) => i % 7 === 0)) {
        expect(evaluateGridTriangle(encodeGridPoints(pts), target).correct).toBe(true);
        expect(evaluateGridTriangle(encodeGridPoints([pts[2], pts[0], pts[1]]), target).correct).toBe(true);
        expect(evaluateGridTriangle(encodeGridPoints([pts[1], pts[2], pts[0]]), target).correct).toBe(true);
      }
    }
  });

  it('a triangle that does not fit is rejected and described; equilateral never occurs on the grid', () => {
    for (const target of targets) {
      const fit = new Set(gridSolutionsFor(target).map((p) => encodeGridPoints(p)));
      const sample = gridSolutionsFor({}).filter((_, i) => i % 41 === 0);
      for (const pts of sample) {
        const value = encodeGridPoints(pts);
        const result = evaluateGridTriangle(value, target);
        expect(result.correct, value).toBe(fit.has(value));
        if (!result.correct) expect(result.messageKey).toMatch(/fb\.construct\.your\.(isosceles|scalene)\.(acute|right|obtuse)$/);
        expect(classifyTriangle(pts[0], pts[1], pts[2]).sides).not.toBe('equilateral');
      }
    }
  });

  it('degenerate and malformed answers never throw and are explained', () => {
    const target = { angles: 'right' as const };
    for (const value of ['', ';', '0,0', '0,0;1,1', '0,0;1,1;2,2', '0,0;0,0;1,1', 'a,b;c,d;e,f', '9,9;1,1;2,0', '1.5,1;2,2;3,0', '-1,0;1,1;2,0', '\u0000', 'NaN,NaN;1,1;2,2']) {
      const r = evaluateGridTriangle(value, target);
      expect(r.correct).toBe(false);
      expect(r.messageKey).toBeTruthy();
    }
    expect(evaluateGridTriangle('0,0;1,1;2,2', target).messageKey).toContain('degenerate');
    expect(GRID_N).toBe(6);
  });

  it('every generated construction question has a stored solution that fits, and the grid stage is large enough', () => {
    for (const { q } of all) {
      if (q.response.type !== 'grid') continue;
      expect(q.scene!.grid!.originX + q.scene!.grid!.cols * q.scene!.grid!.spacing).toBeLessThanOrEqual(310);
      expect(q.evaluate(q.solution).correct).toBe(true);
      expect(q.response).toMatchObject({ minPoints: 3, maxPoints: 3, closed: true });
    }
  });
});

describe('Marks and robustness', () => {
  it('marks only name objects that exist in the figure', () => {
    for (const { q } of all) {
      const ids = new Set<string>();
      if (q.scene) {
        for (const p of q.scene.points) ids.add(p.id);
        for (const s of q.scene.segments ?? []) ids.add(s.id);
        for (const p of q.scene.polygons ?? []) ids.add(p.id);
        for (const a of q.scene.angles ?? []) ids.add(a.id);
      }
      if (q.response.type === 'matrix') for (const i of q.response.items) ids.add(i.id);
      for (const value of [q.solution, wrongAnswerFor(q)]) for (const key of Object.keys(q.evaluate(value).marks ?? {})) expect(ids.has(key), `${q.id} mark ${key}`).toBe(true);
    }
  });

  it('evaluate never throws on any string', () => {
    for (const { q } of all.slice(0, 3000)) {
      for (const value of ['', ',', ';', ':', 'x:y/z', '1,2;3', '\u0000', 'NaN', '-5', '1e9', 'a,b,c,d', 'true', '[object Object]']) {
        expect(() => q.evaluate(value)).not.toThrow();
        expect(q.evaluate(value).messageKey).toBeTruthy();
      }
    }
  });

  it('select questions reject empty and partial answers and accept the full set', () => {
    for (const q of byFamily('selectAll')) {
      expect(q.evaluate('').correct).toBe(false);
      const ids = decodeIds(q.solution);
      if (ids.length > 1) expect(q.evaluate(ids[0]).correct).toBe(false);
    }
    for (const q of byFamily('baseAndLegs')) expect(q.evaluate('A-B,B-C,A-C').correct).toBe(false);
  });
});
