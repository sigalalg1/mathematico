import { describe, expect, it, vi } from 'vitest';
import { canonicalAnswer } from '../answers';
import { assertQuestionIsSound, createSeededRandom } from '../generatorKit';
import { findMisconception, gradeAnswer, type SignedQuestion } from '../question';
import { rat } from '../rational';
import { encodePoints, hasEqualScale, pointsSatisfying, pt, type Pt } from '../plane/planeModel';
import { SEGMENT_FAMILIES, segmentUnit } from '../units/coordSegmentsQuestions';
import { PERIM_AREA_FAMILIES, perimAreaUnit } from '../units/coordPerimAreaQuestions';
import { QUADRANT_FAMILIES, quadrantUnit } from '../units/coordQuadrantsQuestions';
import { READING_FAMILIES, readingUnit } from '../units/coordReadingQuestions';
import { lookupCopy } from './copy';

vi.setConfig({ testTimeout: 180_000 });

type Level = 'basic' | 'intermediate' | 'advanced';
const LEVELS: Level[] = ['basic', 'intermediate', 'advanced'];
type Build = (input: { family: string; difficulty: Level; random: () => number; id: string }) => SignedQuestion;
type Generate = (input: { difficulty: Level; count: number; seed?: number }) => { payload?: SignedQuestion; answer: string }[];

interface Unit {
  name: string;
  prefix: string;
  lesson?: string;
  families: Record<Level, string[]>;
  build: Build;
  generate: Generate;
}

const UNITS: Unit[] = [
  { name: 'segments', prefix: 'seg', lesson: 'segments', families: SEGMENT_FAMILIES, build: segmentUnit.build as Build, generate: segmentUnit.generate as unknown as Generate },
  { name: 'perimArea', prefix: 'pa', lesson: 'perimArea', families: PERIM_AREA_FAMILIES, build: perimAreaUnit.build as Build, generate: perimAreaUnit.generate as unknown as Generate },
  { name: 'quadrants', prefix: 'quad', lesson: 'quadrants', families: QUADRANT_FAMILIES, build: quadrantUnit.build as Build, generate: quadrantUnit.generate as unknown as Generate },
  { name: 'reading', prefix: 'read', families: READING_FAMILIES, build: readingUnit.build as Build, generate: readingUnit.generate as unknown as Generate },
];
const byName = (name: string) => UNITS.find((unit) => unit.name === name)!;

const SEEDS = 150;
const make = (unit: Unit, family: string, level: Level, seed: number) =>
  unit.build({ family, difficulty: level, random: createSeededRandom(seed * 7919 + 13), id: `t-${unit.name}-${family}-${seed}` });

function* each(unitName: string, family: string, seeds = SEEDS) {
  const unit = byName(unitName);
  for (const level of LEVELS) {
    if (!unit.families[level].includes(family)) continue;
    for (let seed = 0; seed < seeds; seed += 1) yield { seed, level, q: make(unit, family, level, seed) };
  }
}

// --- reading maths back out of the printed text (independent of the generators) ------------------------------------------------

const num = (text: string): number => {
  const clean = text.replace('−', '-');
  if (clean.includes('/')) {
    const [n, d] = clean.split('/');
    return Number(n) / Number(d);
  }
  return Number(clean);
};
const PAIR = /\(\s*(-?[\d./]+)\s*,\s*(-?[\d./]+)\s*\)/g;
const pairsIn = (text: string): [number, number][] => [...text.replace(/−/g, '-').matchAll(PAIR)].map((m) => [num(m[1]), num(m[2])]);
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
const isolateless = (text: string): string => text.replace(/[⁦⁩]/g, '');

const shoelace = (v: [number, number][]): number => Math.abs(v.reduce((sum, [x, y], i) => sum + x * v[(i + 1) % v.length][1] - v[(i + 1) % v.length][0] * y, 0)) / 2;
const perimeterOf = (v: [number, number][]): number => v.reduce((sum, [x, y], i) => sum + Math.abs(x - v[(i + 1) % v.length][0]) + Math.abs(y - v[(i + 1) % v.length][1]), 0);

const textOf = (q: SignedQuestion): string => Object.values(q.promptValues ?? {}).map(String).join(' ');

// --- the general contract -------------------------------------------------------------------------------------------------------------

describe.each(UNITS)('$name unit', (unit) => {
  it('has families for every tier', () => {
    for (const level of LEVELS) expect(unit.families[level].length).toBeGreaterThanOrEqual(5);
  });

  for (const level of LEVELS) {
    it(`${level}: every family is deterministic, sound, canonically gradable and its traps are wrong with the right message`, () => {
      for (const family of unit.families[level]) {
        for (let seed = 0; seed < SEEDS; seed += 1) {
          const q = make(unit, family, level, seed);
          const again = make(unit, family, level, seed);
          expect(JSON.stringify(again), `${family}#${seed} determinism`).toBe(JSON.stringify(q));
          assertQuestionIsSound(q);
          expect(q.family).toBe(family);
          expect(q.difficulty).toBe(level);
          expect(gradeAnswer(q, canonicalAnswer(q)), `${family}#${seed} canonical`).toBe(true);
          const seen = new Set<string>();
          for (const trap of q.traps ?? []) {
            expect(gradeAnswer(q, trap.answer), `${family}#${seed} trap ${trap.answer}`).toBe(false);
            expect(findMisconception(q, trap.answer)?.key, `${family}#${seed} trap ${trap.answer}`).toBe(trap.messageKey);
            seen.add(trap.answer);
          }
          expect(seen.size).toBe((q.traps ?? []).length);
        }
      }
    });

    it(`${level}: every question has Hebrew and English copy with all its placeholders`, () => {
      const problems = new Set<string>();
      const check = (key: string | undefined, values: Record<string, unknown> | undefined) => {
        if (!key) return;
        for (const language of ['en', 'he'] as const) {
          const text = lookupCopy(language, key);
          if (!text) problems.add(`${language}:${key}`);
          else for (const [, name] of text.matchAll(/\{\{(\w+)\}\}/g)) if (!values || !(name in values)) problems.add(`${language}:${key}:{{${name}}}`);
        }
      };
      for (const family of unit.families[level]) {
        for (let seed = 0; seed < 60; seed += 1) {
          const q = make(unit, family, level, seed);
          check(q.promptKey, { ...q.promptValues, ...Object.fromEntries(Object.keys(q.promptRefs ?? {}).map((name) => [name, true])) });
          for (const ref of Object.values(q.promptRefs ?? {})) check(ref.key, ref.values);
          check(q.explanationKey, q.explanationValues);
          for (const trap of q.traps ?? []) check(trap.messageKey, trap.values);
          if (q.response.type === 'choice' || q.response.type === 'multi') for (const option of q.response.options) check(option.labelKey, option.labelValues);
          if (q.plane) {
            check(`coordUnit.plane.summary.${q.plane.summary}`, {});
            for (const title of [q.plane.x.title, q.plane.y.title]) if (title) check(title, {});
          }
          // The generic feedback every points question can show.
          if (q.response.type === 'points') for (const key of ['coordUnit.fb.swapped', 'coordUnit.fb.unreadable', 'coordUnit.fb.points.count', 'coordUnit.fb.points.rule', 'coordUnit.fb.points.missing', 'coordUnit.fb.points.extra', 'coordUnit.fb.points.wrongSet', 'coordUnit.fb.points.notRectangle', 'coordUnit.fb.points.wrongArea', 'coordUnit.fb.points.wrongPerimeter', 'coordUnit.fb.points.notSquare', 'coordUnit.fb.points.missingVertex', 'coordUnit.fb.points.wrongPolygon', 'coordUnit.fb.points.selfIntersecting', 'coordUnit.fb.points.degenerate', 'coordUnit.fb.points.diagonal', 'coordUnit.fb.points.duplicate', 'coordUnit.fb.points.tooFew']) check(key, {});
        }
      }
      expect([...problems]).toEqual([]);
    });

    it(`${level}: a session has the requested length, is repeatable and uses several families`, () => {
      for (const count of [5, 10, 20]) {
        const a = unit.generate({ difficulty: level, count, seed: 11 });
        const b = unit.generate({ difficulty: level, count, seed: 11 });
        expect(a).toHaveLength(count);
        expect(a.map((entry) => entry.answer)).toEqual(b.map((entry) => entry.answer));
        expect(new Set(a.map((entry) => entry.payload!.family)).size).toBeGreaterThanOrEqual(Math.min(count, 3));
      }
    });
  }

  it('the activity copy exists in both languages', () => {
    for (const language of ['en', 'he'] as const) {
      for (const key of ['gameName', 'gameDescription', 'intro', 'difficulty.basic', 'difficulty.intermediate', 'difficulty.advanced']) {
        expect(lookupCopy(language, `coordUnit.${unit.prefix}.${key}`), `${language}:${key}`).toBeTruthy();
      }
      if (unit.lesson) for (const key of ['gameName', 'gameDescription', 'idea']) expect(lookupCopy(language, `coordUnit.lesson.${unit.lesson}.${key}`), `${language}:lesson.${key}`).toBeTruthy();
    }
  });

  it('shape diagrams use one scale on both axes; every figure fits its points', () => {
    for (const level of LEVELS) {
      for (const family of unit.families[level]) {
        for (let seed = 0; seed < 40; seed += 1) {
          const q = make(unit, family, level, seed);
          if (!q.plane) continue;
          const polygons = [...(q.plane.polygons ?? []), ...(q.plane.reveal?.polygons ?? [])];
          const independentScalesAreTheLesson = ['scaleRead', 'contextGraph', 'validAxes', 'missingTick'].includes(family);
          if (polygons.length > 0 && !independentScalesAreTheLesson) expect(hasEqualScale(q.plane), `${family}#${seed}`).toBe(true);
        }
      }
    }
  });
});

// --- segment lengths ---------------------------------------------------------------------------------------------------------------------

describe('segment lengths (independent recomputation)', () => {
  it.each(['lengthCoords', 'lengthReversed', 'lengthSignsZero', 'lengthFraction'])('%s: the answer is the absolute difference of the coordinate that changes', (family) => {
    for (const { q, seed } of each('segments', family)) {
      const [a, b] = pairsIn(textOf(q));
      const horizontal = near(a[1], b[1]);
      const vertical = near(a[0], b[0]);
      expect(horizontal !== vertical, `${family}#${seed}: axis-parallel`).toBe(true);
      const length = Math.round((horizontal ? Math.abs(a[0] - b[0]) : Math.abs(a[1] - b[1])) * 1e6) / 1e6;
      expect(length).toBeGreaterThan(0);
      expect(gradeAnswer(q, String(length)), `${family}#${seed} ${textOf(q)}`).toBe(true);
      expect(gradeAnswer(q, String(-length)), `${family}#${seed} negative length`).toBe(false);
    }
  });

  it('lengthSignsZero covers opposite signs, zero and both negative; lengthFraction uses non-integers', () => {
    const seen = { opposite: 0, zero: 0, negative: 0 };
    for (const { q } of each('segments', 'lengthSignsZero')) {
      const [a, b] = pairsIn(textOf(q));
      const [u, v] = near(a[1], b[1]) ? [a[0], b[0]] : [a[1], b[1]];
      if (u === 0 || v === 0) seen.zero += 1;
      else if (u * v < 0) seen.opposite += 1;
      else seen.negative += 1;
    }
    expect(seen.opposite).toBeGreaterThan(10);
    expect(seen.zero).toBeGreaterThan(5);
    expect(seen.negative).toBeGreaterThan(5);
    let fractional = 0;
    for (const { q } of each('segments', 'lengthFraction')) if (pairsIn(textOf(q)).some((p) => p.some((v) => !Number.isInteger(v)))) fractional += 1;
    expect(fractional).toBeGreaterThan(SEEDS * 0.9);
  });

  it('countGrid and lengthScaled: the drawn segment is axis-parallel and the answer counts value, not squares or ticks', () => {
    for (const family of ['countGrid', 'lengthScaled']) {
      for (const { q, seed } of each('segments', family)) {
        const [pa, pb] = q.plane!.points!.map((p) => p.at);
        const dx = Math.abs(pa.x.n / pa.x.d - pb.x.n / pb.x.d);
        const dy = Math.abs(pa.y.n / pa.y.d - pb.y.n / pb.y.d);
        expect(dx === 0 || dy === 0, `${family}#${seed}`).toBe(true);
        expect(gradeAnswer(q, String(dx || dy))).toBe(true);
        if (family === 'lengthScaled') {
          const step = q.plane!.x.step.n;
          expect(step).toBeGreaterThan(1);
          expect(gradeAnswer(q, String((dx || dy) / step))).toBe(false);
        }
      }
    }
  });

  it('segKind: the verdict matches the coordinates', () => {
    const seen = new Set<string>();
    for (const { q } of each('segments', 'segKind')) {
      const [a, b] = q.plane!.points!.map((p) => p.at);
      const sameY = a.y.n * b.y.d === b.y.n * a.y.d;
      const sameX = a.x.n * b.x.d === b.x.n * a.x.d;
      const kind = sameY ? 'horizontal' : sameX ? 'vertical' : 'neither';
      seen.add(kind);
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([kind]);
    }
    expect([...seen].sort()).toEqual(['horizontal', 'neither', 'vertical']);
  });

  it('endpointFromLength: exactly one point of a brute-force search meets the rule and it is the example', () => {
    for (const { q, seed } of each('segments', 'endpointFromLength', 60)) {
      if (q.response.type !== 'points' || !q.response.rule) throw new Error('shape');
      const found = pointsSatisfying(q.response.rule, { min: -14, max: 14 });
      expect(found, `#${seed}`).toHaveLength(1);
      expect(encodePoints(found)).toBe(encodePoints(q.response.example));
    }
  });

  it('allEndpoints: the set is complete (brute force over a wide box) and nothing extra is accepted', () => {
    for (const { q, seed } of each('segments', 'allEndpoints', 80)) {
      if (q.response.type !== 'points' || !q.response.solutions) throw new Error('shape');
      const text = textOf(q);
      const [p] = pairsIn(text);
      const len = Number(q.promptValues!.len);
      const kind = q.promptKey.endsWith('.h') ? 'horizontal' : q.promptKey.endsWith('.v') ? 'vertical' : 'any';
      const found = pointsSatisfying({ kind: 'axisParallel', from: pt(p[0], p[1]), length: rat(len), direction: kind }, { min: -14, max: 14 });
      expect(found.length, `#${seed}`).toBe(q.response.solutions.length);
      expect(gradeAnswer(q, encodePoints(found))).toBe(true);
      // One short, or one extra, is wrong, with its own message.
      const missing = encodePoints(found.slice(1));
      expect(gradeAnswer(q, missing)).toBe(false);
      expect(findMisconception(q, missing)?.key).toBe('coordUnit.fb.points.missing');
      const extra = encodePoints([...found, pt(p[0] + len + 1, p[1] + 1)]);
      expect(gradeAnswer(q, extra)).toBe(false);
      expect(findMisconception(q, extra)?.key).toBe('coordUnit.fb.points.extra');
    }
  });

  it('missingCoordAll and missingCoordOne: values satisfy the length condition; the all-set is complete', () => {
    for (const { q, seed } of each('segments', 'missingCoordAll', 100)) {
      if (q.response.type !== 'set') throw new Error('shape');
      const [a] = pairsIn(String(q.promptValues!.A));
      const len = Number(q.promptValues!.len);
      const start = q.promptValues!.axis === 'x' ? a[0] : a[1];
      const brute = Array.from({ length: 61 }, (_, i) => i - 30).filter((v) => Math.abs(v - start) === len);
      expect(brute.map(Number).sort((x, y) => x - y), `#${seed}`).toEqual(q.response.solutions.map((s) => s.n / s.d).sort((x, y) => x - y));
    }
    for (const { q } of each('segments', 'missingCoordOne', 100)) {
      const [a] = pairsIn(String(q.promptValues!.A));
      const len = Number(q.promptValues!.len);
      const start = q.promptValues!.axis === 'x' ? a[0] : a[1];
      const sgn = q.promptKey.endsWith('right') || q.promptKey.endsWith('up') ? 1 : -1;
      expect(gradeAnswer(q, String(start + sgn * len))).toBe(true);
      expect(gradeAnswer(q, String(start - sgn * len))).toBe(false);
    }
  });

  it('impossibleCount: counts by brute force, including questions whose answer is 0', () => {
    let zeros = 0;
    for (const { q, seed } of each('segments', 'impossibleCount', 200)) {
      const p = pairsIn(String(q.promptValues!.P))[0];
      const len = Number(q.promptValues!.len);
      const x = Number(q.promptValues!.x);
      const candidates = Array.from({ length: 81 }, (_, i) => i - 40).filter((v) => Math.abs(v - p[0]) === len);
      const cond = q.promptKey.endsWith('equals') ? (v: number) => v === x : q.promptKey.endsWith('greater') ? (v: number) => v > x : (v: number) => v < x;
      const count = candidates.filter(cond).length;
      if (count === 0) zeros += 1;
      expect(gradeAnswer(q, String(count)), `#${seed}`).toBe(true);
    }
    expect(zeros).toBeGreaterThan(10);
  });

  it('compareNoCalc and displacement: independent verdicts', () => {
    for (const { q } of each('segments', 'compareNoCalc')) {
      const [a, b, c, d] = pairsIn(textOf(q));
      const l = (p: [number, number], r: [number, number]) => Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]);
      const verdict = l(a, b) > l(c, d) ? 'AB' : l(a, b) < l(c, d) ? 'CD' : 'equal';
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([verdict]);
    }
    for (const { q } of each('segments', 'displacement')) {
      const [a, b] = pairsIn(textOf(q));
      const change = q.promptKey.endsWith('.x') ? b[0] - a[0] : b[1] - a[1];
      expect(gradeAnswer(q, String(change))).toBe(true);
      if (change < 0) expect(gradeAnswer(q, String(-change))).toBe(false);
    }
  });

  it('equalLengths: the chosen set is exactly the segments with the same length as AB', () => {
    for (const { q, seed } of each('segments', 'equalLengths', 100)) {
      if (q.response.type !== 'multi') throw new Error('shape');
      const [a, b] = pairsIn(textOf(q));
      const target = Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
      const right = q.response.options
        .filter((o) => {
          const [p, r] = pairsIn(o.label!);
          expect(p[0] === r[0] || p[1] === r[1], `#${seed} axis-parallel`).toBe(true);
          return near(Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]), target);
        })
        .map((o) => o.id);
      expect([...right].sort()).toEqual([...q.response.correctIds].sort());
      expect(right.length).toBeGreaterThanOrEqual(1);
      expect(right.length).toBeLessThan(q.response.options.length);
    }
  });
});

// --- perimeter and area -------------------------------------------------------------------------------------------------------------

describe('perimeter and area (independent recomputation)', () => {
  it.each([
    ['rectPerimeter', 'perimeter'],
    ['rectArea', 'area'],
    ['sidesFromVertices', 'side'],
  ])('%s matches a shoelace or side computation done with plain numbers', (family, what) => {
    for (const { q, seed } of each('perimArea', family)) {
      const v = pairsIn(String(q.promptValues!.list));
      expect(v).toHaveLength(4);
      const answer = what === 'perimeter' ? perimeterOf(v) : what === 'area' ? shoelace(v) : String(q.promptValues!.side) === 'AB' ? Math.abs(v[1][0] - v[0][0]) : Math.abs(v[2][1] - v[1][1]);
      expect(gradeAnswer(q, String(answer)), `${family}#${seed}`).toBe(true);
    }
  });

  it('squareBoth: perimeter and area of a square', () => {
    for (const { q } of each('perimArea', 'squareBoth')) {
      const v = pairsIn(String(q.promptValues!.list));
      const area = q.promptKey.endsWith('squareArea') ? shoelace(v) : perimeterOf(v);
      expect(gradeAnswer(q, String(area))).toBe(true);
    }
  });

  it('lShape perimeter and area: the L is a simple rectilinear polygon; the perimeter equals the bounding box, the area is box minus notch', () => {
    for (const family of ['rectilinearPerimeter', 'lShapeArea']) {
      for (const { q, seed } of each('perimArea', family)) {
        const v = pairsIn(String(q.promptValues!.list));
        expect(v).toHaveLength(6);
        const xs = v.map((p) => p[0]);
        const ys = v.map((p) => p[1]);
        const box = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
        const answer = family === 'lShapeArea' ? shoelace(v) : perimeterOf(v);
        expect(gradeAnswer(q, String(answer)), `${family}#${seed}`).toBe(true);
        expect(shoelace(v)).toBeLessThan(box);
        expect(perimeterOf(v)).toBe(2 * (Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys)));
      }
    }
  });

  it('fourthVertex and completeAcross: the point completes a rectangle with all four sides axis-parallel', () => {
    for (const [unit, family] of [['perimArea', 'fourthVertex'], ['quadrants', 'completeAcross'], ['reading', 'completeRectSparse'], ['quadrants', 'multiConstraint']] as const) {
      for (const { q, seed } of each(unit, family, 80)) {
        const [a, b, c] = pairsIn(textOf(q));
        const d: [number, number] = [a[0] + c[0] - b[0], a[1] + c[1] - b[1]];
        expect(a[0] === b[0] || a[1] === b[1], `${family}#${seed} AB axis-parallel`).toBe(true);
        expect(b[0] === c[0] || b[1] === c[1], `${family}#${seed} BC axis-parallel`).toBe(true);
        if (q.response.type === 'points') {
          expect(gradeAnswer(q, encodePoints([pt(d[0], d[1])])), `${family}#${seed}`).toBe(true);
          // x and y swapped is a recognised mistake (unless the point is on the diagonal).
          if (d[0] !== d[1]) {
            const swapped = encodePoints([pt(d[1], d[0])]);
            expect(gradeAnswer(q, swapped)).toBe(false);
          }
        }
      }
    }
  });

  it('moveVertex: the moved rectangle really has the answered measure', () => {
    for (const { q } of each('perimArea', 'moveVertex')) {
      const v = pairsIn(String(q.promptValues!.list));
      const k = Number(q.promptValues!.k);
      const w = v[1][0] - v[0][0];
      const h = v[2][1] - v[1][1] + k;
      const answer = q.promptKey.endsWith('moveArea') ? w * h : 2 * (w + h);
      expect(gradeAnswer(q, String(answer))).toBe(true);
    }
  });

  it('compareShapes: verdict agrees with the measures; both "equal area, different perimeter" and the reverse occur', () => {
    let equalAreaDiffPerimeter = 0;
    let equalPerimeterDiffArea = 0;
    for (const { q } of each('perimArea', 'compareShapes', 300)) {
      const [r1, r2, s1, s2] = pairsIn(String(q.promptValues!.R) + ' ' + String(q.promptValues!.S));
      const dims = (p: [number, number], r: [number, number]) => [Math.abs(r[0] - p[0]), Math.abs(r[1] - p[1])];
      const [w1, h1] = dims(r1, r2);
      const [w2, h2] = dims(s1, s2);
      const area = (w: number, h: number) => w * h;
      const per = (w: number, h: number) => 2 * (w + h);
      const metric = q.promptKey.endsWith('compareArea') ? area : per;
      const verdict = metric(w1, h1) > metric(w2, h2) ? 'first' : metric(w1, h1) < metric(w2, h2) ? 'second' : 'equal';
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([verdict]);
      if (area(w1, h1) === area(w2, h2) && per(w1, h1) !== per(w2, h2)) equalAreaDiffPerimeter += 1;
      if (per(w1, h1) === per(w2, h2) && area(w1, h1) !== area(w2, h2)) equalPerimeterDiffArea += 1;
    }
    expect(equalAreaDiffPerimeter).toBeGreaterThan(5);
    expect(equalPerimeterDiffArea).toBeGreaterThan(5);
  });

  it('equalAreaDiffPerim: exactly one option fits, found independently from the printed corners', () => {
    for (const { q, seed } of each('perimArea', 'equalAreaDiffPerim', 120)) {
      if (q.response.type !== 'choice') throw new Error('shape');
      const [r1, r2] = pairsIn(String(q.promptValues!.R));
      const base = [Math.abs(r2[0] - r1[0]), Math.abs(r2[1] - r1[1])];
      const wantArea = q.promptKey.endsWith('sameAreaDiffPerimeter');
      const fits = q.response.options.filter((o) => {
        const [p1, p2] = pairsIn(o.label!);
        const w = Math.abs(p2[0] - p1[0]);
        const h = Math.abs(p2[1] - p1[1]);
        const sameArea = w * h === base[0] * base[1];
        const samePerimeter = w + h === base[0] + base[1];
        return wantArea ? sameArea && !samePerimeter : samePerimeter && !sameArea;
      });
      expect(fits.map((o) => o.id), `#${seed}`).toEqual(q.response.correctIds);
      expect(q.response.options).toHaveLength(4);
    }
  });

  it('missingFromArea: the two positions are the only ones (brute force) and each gives the stated area', () => {
    for (const { q, seed } of each('perimArea', 'missingFromArea', 80)) {
      if (q.response.type !== 'points' || !q.response.solutions) throw new Error('shape');
      const [a, b] = pairsIn(textOf(q));
      const area = Number(q.promptValues!.area);
      const w = Math.abs(b[0] - a[0]);
      const found: Pt[] = [];
      for (let x = -15; x <= 15; x += 1) for (let y = -15; y <= 15; y += 1) if (x === b[0] && Math.abs(y - b[1]) * w === area) found.push(pt(x, y));
      expect(found, `#${seed}`).toHaveLength(2);
      expect(gradeAnswer(q, encodePoints(found))).toBe(true);
      expect(gradeAnswer(q, encodePoints(found.slice(0, 1)))).toBe(false);
    }
  });

  it('constructRectangle and constructSquare: any valid rectangle is accepted, degenerate, bow-tie and wrong ones are not', () => {
    for (const family of ['constructRectangle', 'constructSquare']) {
      for (const { q, seed } of each('perimArea', family, 80)) {
        if (q.response.type !== 'points') throw new Error('shape');
        const [a, b, c, d] = q.response.example.map((p) => [p.x.n / p.x.d, p.y.n / p.y.d] as [number, number]);
        const enc = (list: [number, number][]) => encodePoints(list.map(([x, y]) => pt(x, y)));
        expect(gradeAnswer(q, enc([a, b, c, d])), `${family}#${seed}`).toBe(true);
        // The same rectangle starting at another vertex and going the other way is still that rectangle.
        expect(gradeAnswer(q, enc([c, b, a, d])), 'reversed and rotated').toBe(true);
        // A bow-tie (vertices in the wrong order) is not a rectangle.
        expect(gradeAnswer(q, enc([a, c, b, d])), 'bow-tie').toBe(false);
        // A rectangle one unit taller has the wrong area.
        expect(gradeAnswer(q, enc([a, b, [c[0], c[1] + 1], [d[0], d[1] + 1]])), 'wrong area').toBe(false);
        // Three points are not a rectangle.
        expect(gradeAnswer(q, enc([a, b, c])), 'three points').toBe(false);
        // Duplicated vertices are degenerate.
        expect(gradeAnswer(q, enc([a, a, a, a])), 'degenerate').toBe(false);
        expect(findMisconception(q, enc([a, b, [c[0], c[1] + 1], [d[0], d[1] + 1]]))?.key).toBe(family === 'constructSquare' ? 'coordUnit.fb.points.notSquare' : 'coordUnit.fb.points.wrongArea');
        // The wide-versus-tall rectangle with the same measures (swap w and h) is valid.
        if (family === 'constructRectangle') {
          const w = b[0] - a[0];
          const h = d[1] - a[1];
          const turned: [number, number][] = [a, [a[0] + h, a[1]], [a[0] + h, a[1] + w], [a[0], a[1] + w]];
          const include = q.response.shape?.kind === 'rectangle' ? q.response.shape.include : undefined;
          if (!include) expect(gradeAnswer(q, enc(turned)), 'turned rectangle').toBe(true);
        }
      }
    }
  });

  it('multiStep, contextGarden and unitsOf are consistent with independent arithmetic', () => {
    for (const { q } of each('perimArea', 'multiStep')) {
      const [a, b] = pairsIn(textOf(q));
      const w = Math.abs(b[0] - a[0]);
      const given = Number(q.promptValues!.given);
      const perimeterGiven = q.promptKey.endsWith('PerimeterGiven');
      const h = perimeterGiven ? given / 2 - w : given / w;
      expect(Number.isInteger(h) && h > 0 && h !== w).toBe(true);
      expect(gradeAnswer(q, String(perimeterGiven ? w * h : 2 * (w + h)))).toBe(true);
    }
    for (const { q } of each('perimArea', 'contextGarden')) {
      const v = pairsIn(String(q.promptValues!.list));
      const price = Number(q.promptValues!.price);
      const measure = q.promptKey.endsWith('gardenFence') ? perimeterOf(v) : shoelace(v);
      expect(gradeAnswer(q, String(measure * price))).toBe(true);
    }
  });
});

// --- quadrants ---------------------------------------------------------------------------------------------------------------------------

const quadrant = (x: number, y: number): number => (x === 0 || y === 0 ? 0 : x > 0 ? (y > 0 ? 1 : 4) : y > 0 ? 2 : 3);

describe('quadrants (independent recomputation)', () => {
  it('quadrantFromSigns: matches the signs, including axis points and the origin (no quadrant)', () => {
    let axis = 0;
    for (const { q } of each('quadrants', 'quadrantFromSigns')) {
      const [p] = pairsIn(String(q.promptValues!.P));
      const expected = quadrant(p[0], p[1]) === 0 ? 'none' : `q${quadrant(p[0], p[1])}`;
      if (expected === 'none') axis += 1;
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([expected]);
    }
    expect(axis).toBeGreaterThan(20);
  });

  it('quadrantFromPlot, signsFromQuadrant and quadrantOfSignChange', () => {
    for (const { q } of each('quadrants', 'quadrantFromPlot')) {
      const p = q.plane!.points![0].at;
      const expected = quadrant(p.x.n / p.x.d, p.y.n / p.y.d);
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([expected === 0 ? 'none' : `q${expected}`]);
    }
    for (const { q } of each('quadrants', 'quadrantOfSignChange')) {
      const from = ['', 'I', 'II', 'III', 'IV'].indexOf(String(q.promptValues!.q));
      const sx = from === 1 || from === 4 ? 1 : -1;
      const sy = from === 1 || from === 2 ? 1 : -1;
      const change = q.promptKey.split('.').pop();
      const nx = change === 'negateY' ? sx : -sx;
      const ny = change === 'negateX' ? sy : -sy;
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([`q${quadrant(nx, ny)}`]);
    }
  });

  it('classifyPoints: the chosen set is exactly the points in the named quadrant', () => {
    for (const { q } of each('quadrants', 'classifyPoints', 100)) {
      if (q.response.type !== 'multi') throw new Error('shape');
      const target = ['', 'I', 'II', 'III', 'IV'].indexOf(String(q.promptValues!.q));
      const right = q.response.options.filter((o) => {
        const [p] = pairsIn(o.label!);
        return quadrant(p[0], p[1]) === target;
      });
      expect(right.map((o) => o.id).sort()).toEqual([...q.response.correctIds].sort());
    }
  });

  it('lengthNegative, lengthCross and spanPerimArea agree with plain arithmetic', () => {
    for (const { q } of each('quadrants', 'lengthNegative')) {
      if (q.promptValues!.A) {
        const [a, b] = pairsIn(textOf(q));
        expect(gradeAnswer(q, String(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1])))).toBe(true);
      } else {
        const [p] = pairsIn(String(q.promptValues!.P));
        expect(gradeAnswer(q, String(Math.abs(q.promptKey.endsWith('YAxis') ? p[0] : p[1])))).toBe(true);
      }
    }
    let crossings = 0;
    for (const { q } of each('quadrants', 'lengthCross')) {
      const [a, b] = pairsIn(textOf(q));
      const horizontal = a[1] === b[1];
      const [u, v] = horizontal ? [a[0], b[0]] : [a[1], b[1]];
      expect(u * v).toBeLessThan(0);
      crossings += 1;
      const total = Math.abs(u - v);
      if (q.promptKey.includes('crossTotal')) expect(gradeAnswer(q, String(total))).toBe(true);
      else {
        const side = q.promptKey.split('.').pop();
        const want = side === 'left' || side === 'below' ? Math.abs(Math.min(u, v)) : Math.max(u, v);
        expect(gradeAnswer(q, String(want))).toBe(true);
      }
    }
    expect(crossings).toBeGreaterThan(50);
    for (const { q } of each('quadrants', 'spanPerimArea')) {
      const v = pairsIn(String(q.promptValues!.list));
      expect(gradeAnswer(q, String(q.promptKey.endsWith('spanArea') ? shoelace(v) : perimeterOf(v)))).toBe(true);
    }
  });

  it('the spec example: A(-3,3) B(4,3) C(4,-2) D(-3,-2) has perimeter 24 and area 35', () => {
    const v: [number, number][] = [[-3, 3], [4, 3], [4, -2], [-3, -2]];
    expect(perimeterOf(v)).toBe(24);
    expect(shoelace(v)).toBe(35);
  });

  it('reverseDistance: the four points at stated distances from the axes (brute force), and one per quadrant', () => {
    for (const { q } of each('quadrants', 'reverseDistance', 100)) {
      const px = Number(q.promptValues!.px);
      const py = Number(q.promptValues!.py);
      const found: Pt[] = [];
      for (let x = -12; x <= 12; x += 1) for (let y = -12; y <= 12; y += 1) if (Math.abs(x) === px && Math.abs(y) === py) found.push(pt(x, y));
      expect(found).toHaveLength(4);
      if (q.promptKey.endsWith('distancesAll')) expect(gradeAnswer(q, encodePoints(found))).toBe(true);
      else {
        const target = ['', 'I', 'II', 'III', 'IV'].indexOf(String(q.promptValues!.q));
        const one = found.filter((p) => quadrant(p.x.n, p.y.n) === target);
        expect(one).toHaveLength(1);
        expect(gradeAnswer(q, encodePoints(one))).toBe(true);
        expect(gradeAnswer(q, encodePoints(found.filter((p) => quadrant(p.x.n, p.y.n) !== target).slice(0, 1)))).toBe(false);
      }
    }
  });

  it('shapeQuadrants: the occupied quadrants are found by sampling the inside on a fine grid', () => {
    const kinds = new Set<string>();
    for (const { q, seed } of each('quadrants', 'shapeQuadrants', 200)) {
      if (q.response.type !== 'multi') throw new Error('shape');
      const v = pairsIn(String(q.promptValues!.list));
      const xs = v.map((p) => p[0]);
      const ys = v.map((p) => p[1]);
      const occupied = new Set<number>();
      for (let x = Math.min(...xs) + 0.25; x < Math.max(...xs); x += 0.5) {
        for (let y = Math.min(...ys) + 0.25; y < Math.max(...ys); y += 0.5) occupied.add(quadrant(x, y));
      }
      const expected = [...occupied].filter((n) => n > 0).map((n) => `q${n}`).sort();
      expect([...q.response.correctIds].sort(), `#${seed}`).toEqual(expected);
      kinds.add(String(expected.length));
      if (v.some((p) => p[0] === 0 || p[1] === 0)) kinds.add('vertexOnAxis');
    }
    expect([...kinds].sort()).toEqual(['1', '2', '4', 'vertexOnAxis']);
  });

  it('multiConstraint: each statement text is checked against a recomputation of the rectangle', () => {
    for (const { q, seed } of each('quadrants', 'multiConstraint', 100)) {
      if (q.response.type !== 'multi') throw new Error('shape');
      const [a, b, c] = pairsIn(textOf(q));
      const d: [number, number] = [a[0] + c[0] - b[0], a[1] + c[1] - b[1]];
      const v: [number, number][] = [a, b, c, d];
      const xs = v.map((p) => p[0]);
      const ys = v.map((p) => p[1]);
      const area = shoelace(v);
      const perimeter = perimeterOf(v);
      for (const option of q.response.options) {
        const key = option.labelKey!.split('.').pop();
        const values = option.labelValues ?? {};
        let truth: boolean;
        if (key === 'dIs') {
          const [p] = pairsIn(String(values.D));
          truth = p[0] === d[0] && p[1] === d[1];
        } else if (key === 'perimeterIs') truth = Number(values.n) === perimeter;
        else if (key === 'areaIs') truth = Number(values.n) === area;
        else if (key === 'originInside') truth = Math.min(...xs) < 0 && Math.max(...xs) > 0 && Math.min(...ys) < 0 && Math.max(...ys) > 0;
        else if (key === 'occupiesAll') truth = Math.min(...xs) < 0 && Math.max(...xs) > 0 && Math.min(...ys) < 0 && Math.max(...ys) > 0;
        else if (key === 'dInQuadrant') truth = quadrant(d[0], d[1]) === ['', 'I', 'II', 'III', 'IV'].indexOf(String(values.q));
        else if (key === 'abHorizontal') truth = a[1] === b[1];
        else throw new Error(`unknown statement ${key}`);
        expect(q.response.correctIds.includes(option.id), `#${seed} ${key}`).toBe(truth);
      }
    }
  });

  it('reverseCross: the segment really crosses an axis', () => {
    for (const { q } of each('quadrants', 'reverseCross', 100)) {
      if (q.response.type !== 'points' || q.response.rule?.kind !== 'axisParallel') throw new Error('shape');
      const [p] = pairsIn(String(q.promptValues!.P));
      const target = q.response.example[0];
      const horizontal = q.response.rule.direction === 'left' || q.response.rule.direction === 'right';
      const u = horizontal ? p[0] : p[1];
      const w = horizontal ? target.x.n : target.y.n;
      expect(u * w).toBeLessThan(0);
    }
  });
});

// --- reading ---------------------------------------------------------------------------------------------------------------------------

describe('reading and building (independent recomputation)', () => {
  it('validAxes: every drawn axis is judged by whether equal gaps carry equal amounts', () => {
    const seen = new Set<string>();
    for (const { q } of each('reading', 'validAxes', 200)) {
      const spacing = (axisLabels: Record<number, string | null> | undefined, min: number, step: number): boolean => {
        const values = Array.from({ length: 11 }, (_, i) => {
          const label = axisLabels?.[i];
          return label === undefined || label === null ? min + i * step : Number(label.replace('−', '-'));
        });
        return values.every((v, i) => i === 0 || near(v - values[i - 1], step));
      };
      const fig = q.plane!;
      const okX = spacing(fig.x.labels, fig.x.min.n / fig.x.min.d, fig.x.step.n / fig.x.step.d);
      const okY = spacing(fig.y.labels, fig.y.min.n / fig.y.min.d, fig.y.step.n / fig.y.step.d);
      const valid = okX && okY;
      seen.add(valid ? 'valid' : 'invalid');
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([valid ? 'valid' : 'invalid']);
    }
    expect([...seen].sort()).toEqual(['invalid', 'valid']);
  });

  it('validAxes: two axes with different scales are valid and sometimes drawn', () => {
    let different = 0;
    for (const { q } of each('reading', 'validAxes', 200)) if (q.plane!.x.step.n !== q.plane!.y.step.n && q.response.type === 'choice' && q.response.correctIds[0] === 'valid') different += 1;
    expect(different).toBeGreaterThan(5);
  });

  it('missingTick: the unknown tick is determined by two labelled ticks, and the answer is its value', () => {
    for (const { q, seed } of each('reading', 'missingTick', 200)) {
      const labels = q.plane!.x.labels!;
      const labelled = Object.entries(labels).filter(([, v]) => v !== null && v !== '?').map(([i, v]) => [Number(i), Number(String(v).replace('−', '-'))] as const);
      expect(labelled.length, `#${seed}`).toBeGreaterThanOrEqual(2);
      const [[i1, v1], [i2, v2]] = labelled;
      const step = (v2 - v1) / (i2 - i1);
      const asked = Number(Object.entries(labels).find(([, v]) => v === '?')![0]);
      expect(gradeAnswer(q, String(v1 + (asked - i1) * step))).toBe(true);
    }
  });

  it('pointsOnAxes and commonCoord: exactly one answer, computed from coordinates', () => {
    for (const { q } of each('reading', 'pointsOnAxes')) {
      if (q.response.type !== 'choice') throw new Error('shape');
      const onX = q.promptKey.endsWith('onXAxis');
      const hit = q.plane!.points!.filter((p) => (onX ? p.at.y.n === 0 : p.at.x.n === 0));
      expect(hit.map((p) => p.id)).toEqual(q.response.correctIds);
    }
    for (const { q } of each('reading', 'commonCoord', 100)) {
      if (q.response.type !== 'choice') throw new Error('shape');
      const pts = pairsIn(String(q.promptValues!.list));
      const horizontal = q.promptKey.endsWith('sameY');
      const fits = q.response.options.filter((o) => {
        const [i, j] = o.id.split('').map((c) => 'ABCD'.indexOf(c));
        return horizontal ? pts[i][1] === pts[j][1] : pts[i][0] === pts[j][0];
      });
      expect(fits.map((o) => o.id)).toEqual(q.response.correctIds);
    }
  });

  it('missingCoordinate and compareCoords: independent verdicts', () => {
    for (const { q } of each('reading', 'missingCoordinate')) {
      const [qq] = pairsIn(String(q.promptValues!.Q));
      const kind = q.promptKey.split('.').pop();
      const expected = kind === 'sameHorizontal' ? qq[1] : kind === 'sameVertical' ? qq[0] : 0;
      expect(gradeAnswer(q, String(expected))).toBe(true);
    }
    for (const { q } of each('reading', 'compareCoords', 100)) {
      const list = pairsIn(String(q.promptValues!.list));
      const ask = q.promptKey.split('.').pop();
      const key = ask === 'right' || ask === 'left' ? 0 : 1;
      const best = ask === 'right' || ask === 'highest' ? Math.max(...list.map((p) => p[key])) : Math.min(...list.map((p) => p[key]));
      const winners = list.map((p, i) => (p[key] === best ? 'ABCD'[i] : '')).filter(Boolean);
      expect(winners).toHaveLength(1);
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual(winners);
    }
  });

  it('insideOutside: all three verdicts occur and match direct comparisons', () => {
    const seen = new Set<string>();
    for (const { q } of each('reading', 'insideOutside', 200)) {
      const v = pairsIn(String(q.promptValues!.list));
      const [p] = pairsIn(String(q.promptValues!.P));
      const x1 = Math.min(...v.map((c) => c[0]));
      const x2 = Math.max(...v.map((c) => c[0]));
      const y1 = Math.min(...v.map((c) => c[1]));
      const y2 = Math.max(...v.map((c) => c[1]));
      const inside = p[0] > x1 && p[0] < x2 && p[1] > y1 && p[1] < y2;
      const outside = p[0] < x1 || p[0] > x2 || p[1] < y1 || p[1] > y2;
      const verdict = inside ? 'interior' : outside ? 'exterior' : 'boundary';
      seen.add(verdict);
      expect(q.response.type === 'choice' && q.response.correctIds).toEqual([verdict]);
    }
    expect([...seen].sort()).toEqual(['boundary', 'exterior', 'interior']);
  });

  it('polygonVertices: rotations and the other direction are accepted, a scrambled order is not', () => {
    for (const { q, seed } of each('reading', 'polygonVertices', 100)) {
      if (q.response.type !== 'points') throw new Error('shape');
      const ex = q.response.example;
      const n = ex.length;
      expect(gradeAnswer(q, encodePoints([...ex.slice(2), ...ex.slice(0, 2)])), `#${seed} rotated`).toBe(true);
      expect(gradeAnswer(q, encodePoints([...ex].reverse())), `#${seed} reversed`).toBe(true);
      const scrambled = [ex[1], ex[0], ...ex.slice(2)];
      expect(gradeAnswer(q, encodePoints(scrambled)), `#${seed} scrambled`).toBe(false);
      expect(gradeAnswer(q, encodePoints(ex.slice(0, n - 1))), `#${seed} one short`).toBe(false);
    }
  });

  it('completeTriangle and contextGraph: the point is unique and the context reading is recomputed', () => {
    for (const { q } of each('reading', 'completeTriangle', 80)) {
      if (q.response.type !== 'points' || !q.response.rule) throw new Error('shape');
      expect(pointsSatisfying(q.response.rule, { min: -14, max: 14 })).toHaveLength(1);
    }
    for (const { q, seed } of each('reading', 'contextGraph', 150)) {
      const ptsList = q.plane!.points!.map((p) => [p.at.x.n / p.at.x.d, p.at.y.n / p.at.y.d] as const);
      expect(q.plane!.segments ?? []).toHaveLength(0);
      const variant = q.promptKey.split('.').pop();
      let expected: number;
      if (variant === 'read') expected = ptsList.find((p) => p[0] === Number(q.promptValues!.x))![1];
      else if (variant === 'greatest') {
        const best = Math.max(...ptsList.map((p) => p[1]));
        expected = ptsList.find((p) => p[1] === best)![0];
        expect(ptsList.filter((p) => p[1] === best), `#${seed}`).toHaveLength(1);
      } else expected = ptsList.find((p) => p[0] === Number(q.promptValues!.x2))![1] - ptsList.find((p) => p[0] === Number(q.promptValues!.x1))![1];
      expect(gradeAnswer(q, String(expected))).toBe(true);
    }
  });

  it('matchDescription, xVsY and tableToPoints: one right answer each', () => {
    for (const { q } of each('reading', 'matchDescription')) {
      if (q.response.type !== 'choice') throw new Error('shape');
      const h = Number(q.promptValues!.h);
      const v = Number(q.promptValues!.v);
      const dir = q.promptKey.split('.').pop()!;
      const sx = dir.startsWith('right') ? 1 : -1;
      const sy = dir.endsWith('Up') ? 1 : -1;
      const fits = q.plane!.points!.filter((p) => p.at.x.n === sx * h && p.at.y.n === sy * v);
      expect(fits.map((p) => p.id)).toEqual(q.response.correctIds);
    }
    for (const { q } of each('reading', 'xVsY')) {
      if (q.response.type !== 'choice') throw new Error('shape');
      const [p] = pairsIn(String(q.promptValues!.P));
      const fits = q.response.options.filter((o) => {
        const dir = o.labelKey!.split('.').pop()!;
        const { h, v } = o.labelValues as { h: number; v: number };
        return (dir.startsWith('right') ? h : -h) === p[0] && (dir.endsWith('Up') ? v : -v) === p[1];
      });
      expect(fits.map((o) => o.id)).toEqual(q.response.correctIds);
    }
    for (const { q } of each('reading', 'tableToPoints')) {
      if (q.response.type !== 'choice') throw new Error('shape');
      const name = String(q.promptValues!.name);
      const p = q.plane!.points!.find((pp) => pp.id === name)!.at;
      expect(q.response.correctIds).toEqual([`${p.x.n < 0 ? '−' : ''}${Math.abs(p.x.n)} | ${p.y.n < 0 ? '−' : ''}${Math.abs(p.y.n)}`]);
    }
  });

  it('readFraction uses fractional coordinates, scaleRead uses unequal steps and keeps the unit scale honest', () => {
    for (const { q } of each('reading', 'readFraction', 80)) {
      const p = q.plane!.points![0].at;
      expect(p.x.d !== 1 || p.y.d !== 1).toBe(true);
    }
    for (const { q } of each('reading', 'scaleRead', 80)) expect(q.plane!.x.step.n * q.plane!.y.step.d).not.toBe(q.plane!.y.step.n * q.plane!.x.step.d);
  });
});

// --- the feedback for typed points -----------------------------------------------------------------------------------------------

describe('points feedback', () => {
  it('names swapped x and y, and a point that breaks the rule', () => {
    for (const { q, seed } of each('perimArea', 'fourthVertex', 80)) {
      if (q.response.type !== 'points') throw new Error('shape');
      const [d] = q.response.example;
      if (d.x.n === d.y.n && d.x.d === d.y.d) continue;
      expect(findMisconception(q, encodePoints([pt(d.y, d.x)]))?.key, `#${seed}`).toBe('coordUnit.fb.swapped');
      expect(findMisconception(q, encodePoints([pt(d.x.n + 100, d.y)]))?.key).toBe('coordUnit.fb.points.rule');
      expect(findMisconception(q, 'not json')?.key).toBe('coordUnit.fb.unreadable');
    }
  });

  it('a multi-select with a missing or an extra choice has its own message', () => {
    for (const { q } of each('segments', 'equalLengths', 40)) {
      if (q.response.type !== 'multi') throw new Error('shape');
      const right = q.response.correctIds;
      if (right.length > 1) expect(findMisconception(q, right.slice(1).join(','))?.key).toBe('coordUnit.fb.multiMissing');
      const wrong = q.response.options.find((o) => !right.includes(o.id))!;
      expect(findMisconception(q, [...right, wrong.id].join(','))?.key).toBe('coordUnit.fb.multiExtra');
    }
  });
});

describe('copy hygiene', () => {
  it('no coordinate prompt contains an isolate mark or an unfilled placeholder', () => {
    for (const unit of UNITS) {
      for (const level of LEVELS) {
        for (const family of unit.families[level]) {
          const q = make(unit, family, level, 3);
          for (const value of Object.values(q.promptValues ?? {})) expect(isolateless(String(value))).toBe(String(value));
        }
      }
    }
  });
});
